import { NextResponse } from "next/server";
import connectDB, { isValidObjectId, withTransaction } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Invoice } from "@/models/Invoice";
import { Customer } from "@/models/Customer";
import { Product } from "@/models/Product";
import { Payment } from "@/models/Payment";
import { StockMovement } from "@/models/StockMovement";
import { Quotation } from "@/models/Quotation";
import { createInvoiceSchema } from "@/lib/validations";
import { calculateDocumentTotals, derivePaymentStatus } from "@/lib/calculations";
import { generateInvoiceNumber, getBusinessSettings } from "@/lib/counters";
import { escapeRegex, getErrorMessage } from "@/lib/utils";
import { startOfDay, endOfDay } from "date-fns";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const paymentStatus = (searchParams.get("paymentStatus") || "").trim();
    const from = (searchParams.get("from") || "").trim();
    const to = (searchParams.get("to") || "").trim();
    const includeCancelled = searchParams.get("includeCancelled") === "true";

    const filter: Record<string, unknown> = {};
    if (!includeCancelled) {
      filter.status = "Active";
    }
    if (paymentStatus && paymentStatus !== "All") {
      filter.paymentStatus = paymentStatus;
    }
    if (from || to) {
      const dateFilter: Record<string, Date> = {};
      if (from) dateFilter.$gte = startOfDay(new Date(from));
      if (to) dateFilter.$lte = endOfDay(new Date(to));
      filter.invoiceDate = dateFilter;
    }
    if (search) {
      filter.$or = [
        { invoiceNumber: { $regex: escapeRegex(search), $options: "i" } },
        { "customerSnapshot.name": { $regex: escapeRegex(search), $options: "i" } },
        { "customerSnapshot.mobile": { $regex: escapeRegex(search), $options: "i" } },
      ];
    }

    const invoices = await Invoice.find(filter)
      .sort({ invoiceDate: -1, createdAt: -1 })
      .lean();

    const summary = invoices.reduce(
      (acc, inv) => {
        if (inv.status === "Active") {
          acc.totalAmount += inv.grandTotal;
          acc.paidAmount += inv.paidAmount;
          acc.balanceAmount += inv.balanceAmount;
        }
        return acc;
      },
      { totalAmount: 0, paidAmount: 0, balanceAmount: 0 }
    );

    return NextResponse.json({ invoices, summary });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to fetch invoices") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const parsed = createInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid invoice payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (!isValidObjectId(data.customerId)) {
      return NextResponse.json({ error: "Invalid customer selected" }, { status: 400 });
    }

    // Track stock changes for safe rollback if running on standalone MongoDB
    const deductedLog: { productId: string; qty: number }[] = [];

    const { result, usedTransaction } = await withTransaction(async (session) => {
      const customer = await Customer.findById(data.customerId).session(session);
      if (!customer) {
        throw new Error("NOT_FOUND:Selected customer does not exist");
      }

      const settings = await getBusinessSettings(session);

      // Recompute exact totals on server — never trust client math
      const calc = calculateDocumentTotals(
        data.items.map((item) => ({
          itemType: item.itemType,
          refId: item.refId || undefined,
          name: item.name,
          category: item.category,
          hsnSac: item.hsnSac,
          description: item.description,
          quantity: item.quantity,
          rate: item.rate,
          discountType: item.discountType,
          discountValue: item.discountValue,
          gstPercentage: item.gstPercentage,
        })),
        {
          taxType: data.taxType,
          billDiscountType: data.billDiscountType,
          billDiscountValue: data.billDiscountValue,
          enableRoundOff: data.enableRoundOff,
        }
      );

      // Check & atomically deduct stock for product items
      // Aggregate quantities by product refId in case same product appears on multiple rows
      const productQtyMap = new Map<string, { qty: number; name: string }>();
      for (const item of calc.items) {
        if (item.itemType === "product" && item.refId && isValidObjectId(item.refId)) {
          const existing = productQtyMap.get(item.refId);
          productQtyMap.set(item.refId, {
            qty: (existing?.qty ?? 0) + item.quantity,
            name: item.name,
          });
        }
      }

      const invoiceNumber =
        data.invoiceNumber && data.invoiceNumber.trim()
          ? data.invoiceNumber.trim().toUpperCase()
          : await generateInvoiceNumber(session);

      const dupInvoice = await Invoice.findOne({ invoiceNumber }).session(session);
      if (dupInvoice) {
        throw new Error(`CONFLICT:Invoice number "${invoiceNumber}" already exists`);
      }

      const { paymentStatus, balanceAmount, normalizedPaid } = derivePaymentStatus(
        calc.grandTotal,
        data.paidAmount
      );

      const stockMovementsToInsert: Record<string, unknown>[] = [];

      try {
        for (const [productId, { qty, name }] of productQtyMap.entries()) {
          const current = await Product.findById(productId).session(session);
          if (!current || !current.isActive) {
            throw new Error(`NOT_FOUND:Product "${name}" is no longer available`);
          }
          if (current.stockQuantity < qty) {
            throw new Error(
              `STOCK:Insufficient stock for "${current.name}". Available: ${current.stockQuantity}, Requested: ${qty}`
            );
          }

          const updated = await Product.findOneAndUpdate(
            { _id: productId, stockQuantity: { $gte: qty } },
            { $inc: { stockQuantity: -qty } },
            { new: true, session: session || undefined }
          );
          if (!updated) {
            throw new Error(
              `STOCK:Insufficient stock for "${current.name}". Please refresh and try again.`
            );
          }

          deductedLog.push({ productId, qty });
          stockMovementsToInsert.push({
            product: updated._id,
            productName: updated.name,
            sku: updated.sku,
            type: "INVOICE",
            quantity: qty,
            previousStock: updated.stockQuantity + qty,
            newStock: updated.stockQuantity,
            referenceType: "Invoice",
            referenceNumber: invoiceNumber,
            reason: `Sold via Invoice ${invoiceNumber}`,
            performedBy: auth.session.userId,
          });
        }

        const [invoice] = await Invoice.create(
          [
            {
              invoiceNumber,
              invoiceDate: data.invoiceDate ? new Date(data.invoiceDate) : new Date(),
              customer: customer._id,
              customerSnapshot: {
                customerId: customer.customerId,
                name: customer.name,
                mobile: customer.mobile,
                email: customer.email || "",
                address: customer.address,
                gstNumber: customer.gstNumber || "",
                state: customer.state || "Tamil Nadu",
              },
              taxType: data.taxType,
              items: calc.items.map((item) => ({
                ...item,
                refId: item.refId && isValidObjectId(item.refId) ? item.refId : undefined,
              })),
              subtotal: calc.subtotal,
              itemDiscountTotal: calc.itemDiscountTotal,
              billDiscountType: calc.billDiscountType,
              billDiscountValue: calc.billDiscountValue,
              billDiscountAmount: calc.billDiscountAmount,
              totalDiscount: calc.totalDiscount,
              taxableAmount: calc.taxableAmount,
              cgstTotal: calc.cgstTotal,
              sgstTotal: calc.sgstTotal,
              igstTotal: calc.igstTotal,
              gstTotal: calc.gstTotal,
              roundOff: calc.roundOff,
              grandTotal: calc.grandTotal,
              paidAmount: normalizedPaid,
              balanceAmount,
              paymentStatus,
              notes: data.notes || "",
              terms: data.terms || settings.termsAndConditions,
              sourceQuotation:
                data.sourceQuotationId && isValidObjectId(data.sourceQuotationId)
                  ? data.sourceQuotationId
                  : undefined,
              status: "Active",
              createdBy: auth.session.userId,
            },
          ],
          { session: session || undefined }
        );

        if (stockMovementsToInsert.length > 0) {
          await StockMovement.insertMany(
            stockMovementsToInsert.map((m) => ({ ...m, referenceId: invoice._id })),
            { session: session || undefined }
          );
        }

        if (normalizedPaid > 0) {
          await Payment.create(
            [
              {
                invoice: invoice._id,
                invoiceNumber: invoice.invoiceNumber,
                customer: customer._id,
                amount: normalizedPaid,
                method: data.paymentMethod,
                paymentDate: data.invoiceDate ? new Date(data.invoiceDate) : new Date(),
                referenceNo: data.paymentReference || "",
                notes: "Initial payment at invoice creation",
                recordedBy: auth.session.userId,
              },
            ],
            { session: session || undefined }
          );
        }

        if (data.sourceQuotationId && isValidObjectId(data.sourceQuotationId)) {
          await Quotation.findByIdAndUpdate(
            data.sourceQuotationId,
            {
              $set: {
                status: "Converted",
                convertedInvoice: invoice._id,
                convertedInvoiceNumber: invoice.invoiceNumber,
              },
            },
            { session: session || undefined }
          );
        }

        return invoice;
      } catch (err) {
        // Manual compensating rollback when running on standalone MongoDB without session
        if (!session && deductedLog.length > 0) {
          for (const entry of deductedLog) {
            await Product.findByIdAndUpdate(entry.productId, {
              $inc: { stockQuantity: entry.qty },
            }).catch(() => {});
          }
        }
        throw err;
      }
    });

    return NextResponse.json(
      { invoice: result, usedTransaction },
      { status: 201 }
    );
  } catch (error) {
    const msg = getErrorMessage(error, "Failed to create invoice");
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: msg.slice(10) }, { status: 404 });
    }
    if (msg.startsWith("CONFLICT:")) {
      return NextResponse.json({ error: msg.slice(9) }, { status: 409 });
    }
    if (msg.startsWith("STOCK:")) {
      return NextResponse.json({ error: msg.slice(6) }, { status: 400 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

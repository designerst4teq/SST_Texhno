import { NextResponse } from "next/server";
import { isValidObjectId, withTransaction } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Quotation } from "@/models/Quotation";
import { Invoice } from "@/models/Invoice";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";
import { generateInvoiceNumber } from "@/lib/counters";
import { getErrorMessage } from "@/lib/utils";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid quotation ID" }, { status: 400 });
    }

    const deductedLog: { productId: string; qty: number }[] = [];

    const { result } = await withTransaction(async (session) => {
      const quotation = await Quotation.findById(id).session(session);
      if (!quotation) {
        throw new Error("NOT_FOUND:Quotation not found");
      }
      if (quotation.status === "Converted" && quotation.convertedInvoice) {
        throw new Error("BAD_REQUEST:This quotation has already been converted to an invoice");
      }
      if (quotation.status === "Rejected") {
        throw new Error("BAD_REQUEST:Rejected quotation cannot be converted to an invoice");
      }

      const invoiceNumber = await generateInvoiceNumber(session);

      // Aggregate stock deductions
      const prodQtyMap = new Map<string, { qty: number; name: string }>();
      for (const item of quotation.items) {
        if (item.itemType === "product" && item.refId) {
          const k = String(item.refId);
          const prev = prodQtyMap.get(k);
          prodQtyMap.set(k, { qty: (prev?.qty ?? 0) + item.quantity, name: item.name });
        }
      }

      const movements: Record<string, unknown>[] = [];
      try {
        for (const [productId, { qty, name }] of prodQtyMap.entries()) {
          const current = await Product.findById(productId).session(session);
          if (!current || !current.isActive) {
            throw new Error(`STOCK:Product "${name}" is no longer active`);
          }
          if (current.stockQuantity < qty) {
            throw new Error(
              `STOCK:Insufficient stock for "${current.name}". Available: ${current.stockQuantity}, Required: ${qty}`
            );
          }
          const updated = await Product.findOneAndUpdate(
            { _id: productId, stockQuantity: { $gte: qty } },
            { $inc: { stockQuantity: -qty } },
            { new: true, session: session || undefined }
          );
          if (!updated) {
            throw new Error(`STOCK:Insufficient stock for "${current.name}"`);
          }
          deductedLog.push({ productId, qty });
          movements.push({
            product: updated._id,
            productName: updated.name,
            sku: updated.sku,
            type: "INVOICE",
            quantity: qty,
            previousStock: updated.stockQuantity + qty,
            newStock: updated.stockQuantity,
            referenceType: "Invoice (from Quotation)",
            referenceNumber: invoiceNumber,
            reason: `Converted from Quotation ${quotation.quotationNumber}`,
            performedBy: auth.session.userId,
          });
        }

        const [invoice] = await Invoice.create(
          [
            {
              invoiceNumber,
              invoiceDate: new Date(),
              customer: quotation.customer,
              customerSnapshot: quotation.customerSnapshot,
              taxType: quotation.taxType,
              items: quotation.items,
              subtotal: quotation.subtotal,
              itemDiscountTotal: quotation.itemDiscountTotal,
              billDiscountType: quotation.billDiscountType,
              billDiscountValue: quotation.billDiscountValue,
              billDiscountAmount: quotation.billDiscountAmount,
              totalDiscount: quotation.totalDiscount,
              taxableAmount: quotation.taxableAmount,
              cgstTotal: quotation.cgstTotal,
              sgstTotal: quotation.sgstTotal,
              igstTotal: quotation.igstTotal,
              gstTotal: quotation.gstTotal,
              roundOff: quotation.roundOff,
              grandTotal: quotation.grandTotal,
              paidAmount: 0,
              balanceAmount: quotation.grandTotal,
              paymentStatus: "Pending",
              notes: quotation.notes || `Converted from quotation ${quotation.quotationNumber}`,
              terms: quotation.terms,
              sourceQuotation: quotation._id,
              status: "Active",
              createdBy: auth.session.userId,
            },
          ],
          { session: session || undefined }
        );

        if (movements.length > 0) {
          await StockMovement.insertMany(
            movements.map((m) => ({ ...m, referenceId: invoice._id })),
            { session: session || undefined }
          );
        }

        quotation.status = "Converted";
        quotation.convertedInvoice = invoice._id;
        quotation.convertedInvoiceNumber = invoice.invoiceNumber;
        await quotation.save({ session: session || undefined });

        return invoice;
      } catch (err) {
        if (!session && deductedLog.length > 0) {
          for (const d of deductedLog) {
            await Product.findByIdAndUpdate(d.productId, {
              $inc: { stockQuantity: d.qty },
            }).catch(() => {});
          }
        }
        throw err;
      }
    });

    return NextResponse.json({ invoice: result }, { status: 201 });
  } catch (error) {
    const msg = getErrorMessage(error, "Failed to convert quotation");
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: msg.slice(10) }, { status: 404 });
    }
    if (msg.startsWith("BAD_REQUEST:") || msg.startsWith("STOCK:")) {
      return NextResponse.json({ error: msg.split(":").slice(1).join(":") }, { status: 400 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import connectDB, { isValidObjectId, withTransaction } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Invoice } from "@/models/Invoice";
import { Payment } from "@/models/Payment";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";
import { updateInvoiceSchema } from "@/lib/validations";
import { calculateDocumentTotals, derivePaymentStatus } from "@/lib/calculations";
import { getErrorMessage } from "@/lib/utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid invoice ID" }, { status: 400 });
    }

    await connectDB();
    const invoice = await Invoice.findById(id).populate("customer").lean();
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const payments = await Payment.find({ invoice: id })
      .sort({ paymentDate: -1, createdAt: -1 })
      .lean();

    return NextResponse.json({ invoice, payments });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to load invoice") },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid invoice ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = updateInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid invoice update" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const { result } = await withTransaction(async (session) => {
      const invoice = await Invoice.findById(id).session(session);
      if (!invoice) {
        throw new Error("NOT_FOUND:Invoice not found");
      }

      // Cancelling an active invoice restores product stock atomically
      if (data.status === "Cancelled" && invoice.status === "Active") {
        for (const item of invoice.items) {
          if (item.itemType === "product" && item.refId) {
            const updated = await Product.findByIdAndUpdate(
              item.refId,
              { $inc: { stockQuantity: item.quantity } },
              { new: true, session: session || undefined }
            );
            if (updated) {
              await StockMovement.create(
                [
                  {
                    product: updated._id,
                    productName: updated.name,
                    sku: updated.sku,
                    type: "CANCEL_INVOICE",
                    quantity: item.quantity,
                    previousStock: updated.stockQuantity - item.quantity,
                    newStock: updated.stockQuantity,
                    referenceType: "Invoice Cancelled",
                    referenceId: invoice._id,
                    referenceNumber: invoice.invoiceNumber,
                    reason: `Stock restored from cancelled invoice ${invoice.invoiceNumber}`,
                    performedBy: auth.session.userId,
                  },
                ],
                { session: session || undefined }
              );
            }
          }
        }
        invoice.status = "Cancelled";
        await invoice.save({ session: session || undefined });
        return invoice;
      }

      if (invoice.status === "Cancelled") {
        throw new Error("BAD_REQUEST:Cancelled invoices cannot be edited");
      }

      if (data.invoiceDate) invoice.invoiceDate = new Date(data.invoiceDate);
      if (data.notes !== undefined) invoice.notes = data.notes;
      if (data.terms !== undefined) invoice.terms = data.terms;

      // Only allow recalculating line items if provided; sync stock deltas safely
      if (data.items && data.items.length > 0) {
        const oldQtyByProd = new Map<string, number>();
        for (const oldItem of invoice.items) {
          if (oldItem.itemType === "product" && oldItem.refId) {
            const k = String(oldItem.refId);
            oldQtyByProd.set(k, (oldQtyByProd.get(k) ?? 0) + oldItem.quantity);
          }
        }
        const newQtyByProd = new Map<string, { qty: number; name: string }>();
        for (const newItem of data.items) {
          if (newItem.itemType === "product" && newItem.refId && isValidObjectId(newItem.refId)) {
            const existing = newQtyByProd.get(newItem.refId);
            newQtyByProd.set(newItem.refId, {
              qty: (existing?.qty ?? 0) + newItem.quantity,
              name: newItem.name,
            });
          }
        }

        // Apply delta for all touched products
        const allProductIds = new Set([...oldQtyByProd.keys(), ...newQtyByProd.keys()]);
        for (const pid of allProductIds) {
          const oldQ = oldQtyByProd.get(pid) ?? 0;
          const newQ = newQtyByProd.get(pid)?.qty ?? 0;
          const delta = newQ - oldQ; // positive means deduct more, negative means restore
          if (delta > 0) {
            const updated = await Product.findOneAndUpdate(
              { _id: pid, stockQuantity: { $gte: delta } },
              { $inc: { stockQuantity: -delta } },
              { new: true, session: session || undefined }
            );
            if (!updated) {
              throw new Error(
                `STOCK:Insufficient stock to increase quantity for "${newQtyByProd.get(pid)?.name || "product"}"`
              );
            }
            await StockMovement.create(
              [
                {
                  product: updated._id,
                  productName: updated.name,
                  sku: updated.sku,
                  type: "INVOICE",
                  quantity: delta,
                  previousStock: updated.stockQuantity + delta,
                  newStock: updated.stockQuantity,
                  referenceType: "Invoice Edit",
                  referenceId: invoice._id,
                  referenceNumber: invoice.invoiceNumber,
                  reason: `Invoice ${invoice.invoiceNumber} edited (+${delta} qty)`,
                  performedBy: auth.session.userId,
                },
              ],
              { session: session || undefined }
            );
          } else if (delta < 0) {
            const restoreQty = Math.abs(delta);
            const updated = await Product.findByIdAndUpdate(
              pid,
              { $inc: { stockQuantity: restoreQty } },
              { new: true, session: session || undefined }
            );
            if (updated) {
              await StockMovement.create(
                [
                  {
                    product: updated._id,
                    productName: updated.name,
                    sku: updated.sku,
                    type: "RETURN",
                    quantity: restoreQty,
                    previousStock: updated.stockQuantity - restoreQty,
                    newStock: updated.stockQuantity,
                    referenceType: "Invoice Edit",
                    referenceId: invoice._id,
                    referenceNumber: invoice.invoiceNumber,
                    reason: `Invoice ${invoice.invoiceNumber} edited (-${restoreQty} qty returned)`,
                    performedBy: auth.session.userId,
                  },
                ],
                { session: session || undefined }
              );
            }
          }
        }

        const calc = calculateDocumentTotals(
          data.items.map((item) => ({
            ...item,
            refId: item.refId || undefined,
          })),
          {
            taxType: data.taxType || invoice.taxType,
            billDiscountType: data.billDiscountType ?? invoice.billDiscountType,
            billDiscountValue: data.billDiscountValue ?? invoice.billDiscountValue,
            enableRoundOff: data.enableRoundOff ?? true,
          }
        );

        const { paymentStatus, balanceAmount, normalizedPaid } = derivePaymentStatus(
          calc.grandTotal,
          invoice.paidAmount
        );

        invoice.taxType = data.taxType || invoice.taxType;
        invoice.items = calc.items.map((item) => ({
          ...item,
          refId: item.refId && isValidObjectId(item.refId) ? item.refId : undefined,
        })) as typeof invoice.items;
        invoice.subtotal = calc.subtotal;
        invoice.itemDiscountTotal = calc.itemDiscountTotal;
        invoice.billDiscountType = calc.billDiscountType;
        invoice.billDiscountValue = calc.billDiscountValue;
        invoice.billDiscountAmount = calc.billDiscountAmount;
        invoice.totalDiscount = calc.totalDiscount;
        invoice.taxableAmount = calc.taxableAmount;
        invoice.cgstTotal = calc.cgstTotal;
        invoice.sgstTotal = calc.sgstTotal;
        invoice.igstTotal = calc.igstTotal;
        invoice.gstTotal = calc.gstTotal;
        invoice.roundOff = calc.roundOff;
        invoice.grandTotal = calc.grandTotal;
        invoice.paidAmount = normalizedPaid;
        invoice.balanceAmount = balanceAmount;
        invoice.paymentStatus = paymentStatus;
      }

      await invoice.save({ session: session || undefined });
      return invoice;
    });

    return NextResponse.json({ invoice: result });
  } catch (error) {
    const msg = getErrorMessage(error, "Failed to update invoice");
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: msg.slice(10) }, { status: 404 });
    }
    if (msg.startsWith("BAD_REQUEST:")) {
      return NextResponse.json({ error: msg.slice(12) }, { status: 400 });
    }
    if (msg.startsWith("STOCK:")) {
      return NextResponse.json({ error: msg.slice(6) }, { status: 400 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

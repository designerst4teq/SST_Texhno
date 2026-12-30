import { NextResponse } from "next/server";
import { isValidObjectId, withTransaction } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Invoice } from "@/models/Invoice";
import { Payment } from "@/models/Payment";
import { recordPaymentSchema } from "@/lib/validations";
import { derivePaymentStatus, round2 } from "@/lib/calculations";
import { getErrorMessage } from "@/lib/utils";

export async function POST(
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
    const parsed = recordPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment data" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const { result } = await withTransaction(async (session) => {
      const invoice = await Invoice.findById(id).session(session);
      if (!invoice) {
        throw new Error("NOT_FOUND:Invoice not found");
      }
      if (invoice.status === "Cancelled") {
        throw new Error("BAD_REQUEST:Cannot record payment on a cancelled invoice");
      }
      if (invoice.balanceAmount <= 0.01) {
        throw new Error("BAD_REQUEST:Invoice is already fully paid");
      }
      if (data.amount > invoice.balanceAmount + 0.01) {
        throw new Error(
          `BAD_REQUEST:Payment amount (${data.amount}) exceeds pending balance (${invoice.balanceAmount})`
        );
      }

      const newPaid = round2(invoice.paidAmount + data.amount);
      const { paymentStatus, balanceAmount, normalizedPaid } = derivePaymentStatus(
        invoice.grandTotal,
        newPaid
      );

      invoice.paidAmount = normalizedPaid;
      invoice.balanceAmount = balanceAmount;
      invoice.paymentStatus = paymentStatus;
      await invoice.save({ session: session || undefined });

      const [payment] = await Payment.create(
        [
          {
            invoice: invoice._id,
            invoiceNumber: invoice.invoiceNumber,
            customer: invoice.customer,
            amount: round2(data.amount),
            method: data.method,
            paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
            referenceNo: data.referenceNo || "",
            notes: data.notes || "",
            recordedBy: auth.session.userId,
          },
        ],
        { session: session || undefined }
      );

      return { invoice, payment };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    const msg = getErrorMessage(error, "Failed to record payment");
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: msg.slice(10) }, { status: 404 });
    }
    if (msg.startsWith("BAD_REQUEST:")) {
      return NextResponse.json({ error: msg.slice(12) }, { status: 400 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import connectDB, { isValidObjectId } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Quotation } from "@/models/Quotation";
import { Customer } from "@/models/Customer";
import { quotationSchema } from "@/lib/validations";
import { calculateDocumentTotals } from "@/lib/calculations";
import { getErrorMessage } from "@/lib/utils";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid quotation ID" }, { status: 400 });
    }

    const body = await request.json();
    await connectDB();

    const quotation = await Quotation.findById(id);
    if (!quotation) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }

    // Allow lightweight status-only update
    if (Object.keys(body).length === 1 && body.status) {
      if (quotation.status === "Converted") {
        return NextResponse.json(
          { error: "Converted quotation status cannot be changed" },
          { status: 400 }
        );
      }
      quotation.status = body.status;
      await quotation.save();
      return NextResponse.json({ quotation });
    }

    const parsed = quotationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid quotation data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const customer = await Customer.findById(data.customerId).lean();
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const calc = calculateDocumentTotals(
      data.items.map((item) => ({ ...item, refId: item.refId || undefined })),
      {
        taxType: data.taxType,
        billDiscountType: data.billDiscountType,
        billDiscountValue: data.billDiscountValue,
        enableRoundOff: data.enableRoundOff,
      }
    );

    quotation.customer = customer._id;
    quotation.customerSnapshot = {
      customerId: customer.customerId,
      name: customer.name,
      mobile: customer.mobile,
      email: customer.email || "",
      address: customer.address,
      gstNumber: customer.gstNumber || "",
      state: customer.state || "Tamil Nadu",
    };
    quotation.quotationDate = data.quotationDate
      ? new Date(data.quotationDate)
      : quotation.quotationDate;
    quotation.validUntil = data.validUntil ? new Date(data.validUntil) : undefined;
    quotation.taxType = data.taxType;
    quotation.items = calc.items.map((item) => ({
      ...item,
      refId: item.refId && isValidObjectId(item.refId) ? item.refId : undefined,
    })) as typeof quotation.items;
    quotation.subtotal = calc.subtotal;
    quotation.itemDiscountTotal = calc.itemDiscountTotal;
    quotation.billDiscountType = calc.billDiscountType;
    quotation.billDiscountValue = calc.billDiscountValue;
    quotation.billDiscountAmount = calc.billDiscountAmount;
    quotation.totalDiscount = calc.totalDiscount;
    quotation.taxableAmount = calc.taxableAmount;
    quotation.cgstTotal = calc.cgstTotal;
    quotation.sgstTotal = calc.sgstTotal;
    quotation.igstTotal = calc.igstTotal;
    quotation.gstTotal = calc.gstTotal;
    quotation.roundOff = calc.roundOff;
    quotation.grandTotal = calc.grandTotal;
    quotation.status = data.status;
    quotation.notes = data.notes || "";
    if (data.terms) quotation.terms = data.terms;

    await quotation.save();
    return NextResponse.json({ quotation });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to update quotation") },
      { status: 500 }
    );
  }
}

export async function DELETE(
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

    await connectDB();
    const quotation = await Quotation.findById(id);
    if (!quotation) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }
    if (quotation.status === "Converted") {
      return NextResponse.json(
        { error: "Cannot delete a quotation that was already converted into an invoice" },
        { status: 400 }
      );
    }
    await quotation.deleteOne();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to delete quotation") },
      { status: 500 }
    );
  }
}

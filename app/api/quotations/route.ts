import { NextResponse } from "next/server";
import connectDB, { isValidObjectId } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Quotation } from "@/models/Quotation";
import { Customer } from "@/models/Customer";
import { quotationSchema } from "@/lib/validations";
import { calculateDocumentTotals } from "@/lib/calculations";
import { generateQuotationNumber, getBusinessSettings } from "@/lib/counters";
import { escapeRegex, getErrorMessage } from "@/lib/utils";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const status = (searchParams.get("status") || "").trim();

    const filter: Record<string, unknown> = {};
    if (status && status !== "All") filter.status = status;
    if (search) {
      filter.$or = [
        { quotationNumber: { $regex: escapeRegex(search), $options: "i" } },
        { "customerSnapshot.name": { $regex: escapeRegex(search), $options: "i" } },
        { "customerSnapshot.mobile": { $regex: escapeRegex(search), $options: "i" } },
      ];
    }

    const quotations = await Quotation.find(filter)
      .sort({ quotationDate: -1, createdAt: -1 })
      .lean();

    return NextResponse.json({ quotations });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to fetch quotations") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const parsed = quotationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid quotation data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (!isValidObjectId(data.customerId)) {
      return NextResponse.json({ error: "Invalid customer" }, { status: 400 });
    }

    await connectDB();
    const customer = await Customer.findById(data.customerId).lean();
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const settings = await getBusinessSettings();
    const quotationNumber = await generateQuotationNumber();

    const calc = calculateDocumentTotals(
      data.items.map((item) => ({ ...item, refId: item.refId || undefined })),
      {
        taxType: data.taxType,
        billDiscountType: data.billDiscountType,
        billDiscountValue: data.billDiscountValue,
        enableRoundOff: data.enableRoundOff,
      }
    );

    const quotation = await Quotation.create({
      quotationNumber,
      quotationDate: data.quotationDate ? new Date(data.quotationDate) : new Date(),
      validUntil: data.validUntil ? new Date(data.validUntil) : undefined,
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
      status: data.status,
      notes: data.notes || "",
      terms: data.terms || settings.termsAndConditions,
      createdBy: auth.session.userId,
    });

    return NextResponse.json({ quotation }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to create quotation") },
      { status: 500 }
    );
  }
}

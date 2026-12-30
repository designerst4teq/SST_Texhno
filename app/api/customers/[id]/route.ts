import { NextResponse } from "next/server";
import connectDB, { isValidObjectId } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Customer } from "@/models/Customer";
import { Invoice } from "@/models/Invoice";
import { Quotation } from "@/models/Quotation";
import { ServiceHistory } from "@/models/ServiceHistory";
import { customerSchema } from "@/lib/validations";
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
      return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
    }

    await connectDB();
    const customer = await Customer.findById(id).lean();
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const [invoices, quotations, services] = await Promise.all([
      Invoice.find({ customer: id }).sort({ invoiceDate: -1 }).lean(),
      Quotation.find({ customer: id }).sort({ quotationDate: -1 }).lean(),
      ServiceHistory.find({ customer: id }).sort({ installationDate: -1 }).lean(),
    ]);

    return NextResponse.json({ customer, invoices, quotations, services });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to load customer details") },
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
      return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = customerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid customer data" },
        { status: 400 }
      );
    }

    await connectDB();
    const customer = await Customer.findByIdAndUpdate(
      id,
      {
        $set: {
          name: parsed.data.name,
          mobile: parsed.data.mobile,
          email: parsed.data.email || "",
          address: parsed.data.address,
          gstNumber: (parsed.data.gstNumber || "").toUpperCase(),
          state: parsed.data.state || "Tamil Nadu",
          notes: parsed.data.notes || "",
        },
      },
      { new: true, runValidators: true }
    ).lean();

    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    return NextResponse.json({ customer });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to update customer") },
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
      return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
    }

    await connectDB();
    const linkedInvoices = await Invoice.countDocuments({ customer: id });
    if (linkedInvoices > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete customer with ${linkedInvoices} existing invoice(s). Historical billing records must be preserved.`,
        },
        { status: 409 }
      );
    }

    const deleted = await Customer.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to delete customer") },
      { status: 500 }
    );
  }
}

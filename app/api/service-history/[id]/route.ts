import { NextResponse } from "next/server";
import connectDB, { isValidObjectId } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { ServiceHistory } from "@/models/ServiceHistory";
import { Customer } from "@/models/Customer";
import { serviceHistorySchema } from "@/lib/validations";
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
      return NextResponse.json({ error: "Invalid record ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = serviceHistorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid service record" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    await connectDB();
    const customer = await Customer.findById(data.customerId).lean();
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const record = await ServiceHistory.findByIdAndUpdate(
      id,
      {
        $set: {
          customer: customer._id,
          customerName: customer.name,
          service:
            data.serviceId && isValidObjectId(data.serviceId) ? data.serviceId : undefined,
          serviceType: data.serviceType,
          installationDate: new Date(data.installationDate),
          description: data.description,
          nextMaintenanceDate: data.nextMaintenanceDate
            ? new Date(data.nextMaintenanceDate)
            : undefined,
          status: data.status,
          technician: data.technician || "",
          charge: data.charge || 0,
          notes: data.notes || "",
        },
      },
      { new: true }
    ).lean();

    if (!record) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }
    return NextResponse.json({ record });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to update service record") },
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
      return NextResponse.json({ error: "Invalid record ID" }, { status: 400 });
    }
    await connectDB();
    const deleted = await ServiceHistory.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to delete service record") },
      { status: 500 }
    );
  }
}

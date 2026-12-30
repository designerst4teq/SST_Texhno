import { NextResponse } from "next/server";
import connectDB, { isValidObjectId } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { ServiceHistory } from "@/models/ServiceHistory";
import { Customer } from "@/models/Customer";
import { serviceHistorySchema } from "@/lib/validations";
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
        { customerName: { $regex: escapeRegex(search), $options: "i" } },
        { serviceType: { $regex: escapeRegex(search), $options: "i" } },
        { description: { $regex: escapeRegex(search), $options: "i" } },
      ];
    }

    const records = await ServiceHistory.find(filter)
      .sort({ installationDate: -1, createdAt: -1 })
      .populate("customer", "name mobile customerId")
      .lean();

    return NextResponse.json({ records });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to fetch service history") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const parsed = serviceHistorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid service record" },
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

    const record = await ServiceHistory.create({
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
      createdBy: auth.session.userId,
    });

    return NextResponse.json({ record }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to create service record") },
      { status: 500 }
    );
  }
}

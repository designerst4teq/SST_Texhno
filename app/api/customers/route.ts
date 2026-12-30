import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Customer } from "@/models/Customer";
import { Invoice } from "@/models/Invoice";
import { customerSchema } from "@/lib/validations";
import { generateCustomerId } from "@/lib/counters";
import { escapeRegex, getErrorMessage } from "@/lib/utils";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();

    const filter = search
      ? {
          $or: [
            { name: { $regex: escapeRegex(search), $options: "i" } },
            { mobile: { $regex: escapeRegex(search), $options: "i" } },
            { customerId: { $regex: escapeRegex(search), $options: "i" } },
            { address: { $regex: escapeRegex(search), $options: "i" } },
          ],
        }
      : {};

    const customers = await Customer.find(filter).sort({ createdAt: -1 }).lean();

    // Attach invoice counts & outstanding balances via aggregation
    const invoiceStats = await Invoice.aggregate([
      { $match: { status: "Active" } },
      {
        $group: {
          _id: "$customer",
          billCount: { $sum: 1 },
          totalSpent: { $sum: "$grandTotal" },
          pendingBalance: { $sum: "$balanceAmount" },
        },
      },
    ]);
    const statsMap = new Map(invoiceStats.map((s) => [String(s._id), s]));

    const data = customers.map((c) => {
      const s = statsMap.get(String(c._id));
      return {
        ...c,
        billCount: s?.billCount ?? 0,
        totalSpent: s?.totalSpent ?? 0,
        pendingBalance: s?.pendingBalance ?? 0,
      };
    });

    return NextResponse.json({ customers: data });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to fetch customers") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const parsed = customerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid customer data" },
        { status: 400 }
      );
    }

    await connectDB();
    const customerId = await generateCustomerId();

    const customer = await Customer.create({
      customerId,
      name: parsed.data.name,
      mobile: parsed.data.mobile,
      email: parsed.data.email || "",
      address: parsed.data.address,
      gstNumber: (parsed.data.gstNumber || "").toUpperCase(),
      state: parsed.data.state || "Tamil Nadu",
      notes: parsed.data.notes || "",
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to create customer") },
      { status: 500 }
    );
  }
}

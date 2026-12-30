import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Payment } from "@/models/Payment";
import { getErrorMessage } from "@/lib/utils";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const limit = Math.min(200, Math.max(10, Number(searchParams.get("limit") || 50)));

    const payments = await Payment.find({})
      .sort({ paymentDate: -1, createdAt: -1 })
      .limit(limit)
      .populate("customer", "name mobile customerId")
      .lean();

    return NextResponse.json({ payments });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to load payments") },
      { status: 500 }
    );
  }
}

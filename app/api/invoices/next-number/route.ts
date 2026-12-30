import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Counter } from "@/models/Counter";
import { getBusinessSettings } from "@/lib/counters";
import { getErrorMessage } from "@/lib/utils";

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await connectDB();
    const settings = await getBusinessSettings();
    const year = new Date().getFullYear();
    const prefix = (settings.invoicePrefix || "SST-INV").toUpperCase().trim();
    const counter = await Counter.findOne({ key: `invoice_${year}` }).lean();
    const nextSeq = (counter?.seq ?? 0) + 1;
    return NextResponse.json({
      nextInvoiceNumber: `${prefix}-${year}-${String(nextSeq).padStart(4, "0")}`,
    });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to preview invoice number") },
      { status: 500 }
    );
  }
}

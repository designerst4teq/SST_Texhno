import { NextResponse } from "next/server";
import connectDB, { isValidObjectId } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { StockMovement } from "@/models/StockMovement";
import { getErrorMessage } from "@/lib/utils";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const productId = (searchParams.get("productId") || "").trim();
    const type = (searchParams.get("type") || "").trim();

    const filter: Record<string, unknown> = {};
    if (productId && isValidObjectId(productId)) filter.product = productId;
    if (type && type !== "All") filter.type = type;

    const movements = await StockMovement.find(filter)
      .sort({ createdAt: -1 })
      .limit(150)
      .lean();

    return NextResponse.json({ movements });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to fetch stock movements") },
      { status: 500 }
    );
  }
}

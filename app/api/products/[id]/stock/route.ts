import { NextResponse } from "next/server";
import { isValidObjectId, withTransaction } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";
import { stockAdjustmentSchema } from "@/lib/validations";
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
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = stockAdjustmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid adjustment" },
        { status: 400 }
      );
    }

    const { type, quantity, reason, referenceNumber } = parsed.data;

    const { result } = await withTransaction(async (session) => {
      const product = await Product.findById(id).session(session);
      if (!product || !product.isActive) {
        throw new Error("NOT_FOUND:Product not found");
      }

      const previousStock = product.stockQuantity;
      let newStock = previousStock;

      if (type === "IN" || type === "RETURN") {
        newStock = previousStock + quantity;
      } else if (type === "OUT") {
        if (quantity > previousStock) {
          throw new Error(
            `INSUFFICIENT:Cannot deduct ${quantity}. Only ${previousStock} available.`
          );
        }
        newStock = previousStock - quantity;
      } else {
        // ADJUSTMENT sets stock directly to provided quantity
        newStock = quantity;
      }

      product.stockQuantity = newStock;
      await product.save({ session: session || undefined });

      const [movement] = await StockMovement.create(
        [
          {
            product: product._id,
            productName: product.name,
            sku: product.sku,
            type,
            quantity: type === "ADJUSTMENT" ? Math.abs(newStock - previousStock) : quantity,
            previousStock,
            newStock,
            referenceType: "Manual Stock Update",
            referenceNumber: referenceNumber || "",
            reason,
            performedBy: auth.session.userId,
          },
        ],
        { session: session || undefined }
      );

      return { product, movement };
    });

    return NextResponse.json(result);
  } catch (error) {
    const msg = getErrorMessage(error, "Stock adjustment failed");
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: msg.slice(10) }, { status: 404 });
    }
    if (msg.startsWith("INSUFFICIENT:")) {
      return NextResponse.json({ error: msg.slice(13) }, { status: 400 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import connectDB, { isValidObjectId } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";
import { productSchema } from "@/lib/validations";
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
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product data" },
        { status: 400 }
      );
    }

    await connectDB();
    const existing = await Product.findById(id);
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const sku = parsed.data.sku.toUpperCase().trim();
    if (sku !== existing.sku) {
      const dup = await Product.findOne({ sku, _id: { $ne: id } });
      if (dup) {
        return NextResponse.json(
          { error: `SKU "${sku}" is already in use by another product` },
          { status: 409 }
        );
      }
    }

    const prevStock = existing.stockQuantity;
    existing.name = parsed.data.name;
    existing.category = parsed.data.category;
    existing.sku = sku;
    existing.hsnCode = parsed.data.hsnCode || "";
    existing.purchasePrice = parsed.data.purchasePrice;
    existing.sellingPrice = parsed.data.sellingPrice;
    existing.stockQuantity = parsed.data.stockQuantity;
    existing.lowStockThreshold = parsed.data.lowStockThreshold;
    existing.unit = parsed.data.unit;
    existing.gstPercentage = parsed.data.gstPercentage;
    existing.description = parsed.data.description || "";
    await existing.save();

    if (prevStock !== existing.stockQuantity) {
      const diff = existing.stockQuantity - prevStock;
      await StockMovement.create({
        product: existing._id,
        productName: existing.name,
        sku: existing.sku,
        type: "ADJUSTMENT",
        quantity: Math.abs(diff),
        previousStock: prevStock,
        newStock: existing.stockQuantity,
        referenceType: "Product Edit",
        reason: `Stock updated via product edit (${prevStock} → ${existing.stockQuantity})`,
        performedBy: auth.session.userId,
      });
    }

    return NextResponse.json({ product: existing });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to update product") },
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
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    await connectDB();
    // Soft-delete to keep inventory & stock movement logs intact
    const product = await Product.findByIdAndUpdate(
      id,
      { $set: { isActive: false } },
      { new: true }
    );
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to delete product") },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";
import { productSchema } from "@/lib/validations";
import { escapeRegex, getErrorMessage } from "@/lib/utils";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const category = (searchParams.get("category") || "").trim();
    const lowStockOnly = searchParams.get("lowStock") === "true";

    const filter: Record<string, unknown> = { isActive: true };
    if (search) {
      filter.$or = [
        { name: { $regex: escapeRegex(search), $options: "i" } },
        { sku: { $regex: escapeRegex(search), $options: "i" } },
        { hsnCode: { $regex: escapeRegex(search), $options: "i" } },
      ];
    }
    if (category && category !== "All") {
      filter.category = category;
    }
    if (lowStockOnly) {
      filter.$expr = { $lte: ["$stockQuantity", "$lowStockThreshold"] };
    }

    const products = await Product.find(filter).sort({ createdAt: -1 }).lean();
    return NextResponse.json({ products });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to fetch products") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product data" },
        { status: 400 }
      );
    }

    await connectDB();
    const sku = parsed.data.sku.toUpperCase().trim();
    const existing = await Product.findOne({ sku });
    if (existing) {
      return NextResponse.json(
        { error: `A product with SKU "${sku}" already exists` },
        { status: 409 }
      );
    }

    const product = await Product.create({
      ...parsed.data,
      sku,
      hsnCode: parsed.data.hsnCode || "",
      description: parsed.data.description || "",
      isActive: true,
    });

    if (product.stockQuantity > 0) {
      await StockMovement.create({
        product: product._id,
        productName: product.name,
        sku: product.sku,
        type: "IN",
        quantity: product.stockQuantity,
        previousStock: 0,
        newStock: product.stockQuantity,
        referenceType: "Opening Stock",
        reason: "Initial product opening stock",
        performedBy: auth.session.userId,
      });
    }

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to create product") },
      { status: 500 }
    );
  }
}

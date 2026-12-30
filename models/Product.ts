import mongoose, { Schema, type Document, type Model } from "mongoose";
import { PRODUCT_CATEGORIES, type ProductCategory } from "@/lib/constants";

export interface IProduct extends Document {
  name: string;
  category: ProductCategory;
  sku: string;
  hsnCode?: string;
  purchasePrice: number;
  sellingPrice: number;
  stockQuantity: number;
  lowStockThreshold: number;
  unit: string;
  gstPercentage: number;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ProductSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true, index: true },
    category: { type: String, required: true, enum: PRODUCT_CATEGORIES, index: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    hsnCode: { type: String, trim: true, default: "" },
    purchasePrice: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    stockQuantity: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, required: true, min: 0, default: 5 },
    unit: { type: String, trim: true, default: "Nos" },
    gstPercentage: { type: Number, required: true, min: 0, max: 100, default: 18 },
    description: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

ProductSchema.index({ name: "text", sku: "text", category: "text" });

export const Product: Model<IProduct> =
  mongoose.models.Product || mongoose.model<IProduct>("Product", ProductSchema);

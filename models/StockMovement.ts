import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IStockMovement extends Document {
  product: Types.ObjectId;
  productName: string;
  sku: string;
  type: "IN" | "OUT" | "ADJUSTMENT" | "RETURN" | "INVOICE" | "CANCEL_INVOICE";
  quantity: number;
  previousStock: number;
  newStock: number;
  referenceType?: string;
  referenceId?: Types.ObjectId;
  referenceNumber?: string;
  reason: string;
  performedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StockMovementSchema = new Schema<IStockMovement>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    productName: { type: String, required: true, trim: true },
    sku: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["IN", "OUT", "ADJUSTMENT", "RETURN", "INVOICE", "CANCEL_INVOICE"],
      required: true,
      index: true,
    },
    quantity: { type: Number, required: true },
    previousStock: { type: Number, required: true, min: 0 },
    newStock: { type: Number, required: true, min: 0 },
    referenceType: { type: String, trim: true, default: "Manual" },
    referenceId: { type: Schema.Types.ObjectId },
    referenceNumber: { type: String, trim: true, default: "" },
    reason: { type: String, required: true, trim: true },
    performedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

StockMovementSchema.index({ createdAt: -1 });

export const StockMovement: Model<IStockMovement> =
  mongoose.models.StockMovement ||
  mongoose.model<IStockMovement>("StockMovement", StockMovementSchema);

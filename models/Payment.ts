import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/constants";

export interface IPayment extends Document {
  invoice: Types.ObjectId;
  invoiceNumber: string;
  customer: Types.ObjectId;
  amount: number;
  method: PaymentMethod;
  paymentDate: Date;
  referenceNo?: string;
  notes?: string;
  recordedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    invoice: { type: Schema.Types.ObjectId, ref: "Invoice", required: true, index: true },
    invoiceNumber: { type: String, required: true, trim: true },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    paymentDate: { type: Date, required: true, default: Date.now, index: true },
    referenceNo: { type: String, trim: true, default: "" },
    notes: { type: String, trim: true, default: "" },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const Payment: Model<IPayment> =
  mongoose.models.Payment || mongoose.model<IPayment>("Payment", PaymentSchema);

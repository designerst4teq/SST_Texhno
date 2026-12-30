import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ICustomer extends Document {
  customerId: string;
  name: string;
  mobile: string;
  email?: string;
  address: string;
  gstNumber?: string;
  state: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerSchema = new Schema<ICustomer>(
  {
    customerId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true, index: true },
    mobile: { type: String, required: true, trim: true, index: true },
    email: { type: String, trim: true, lowercase: true, default: "" },
    address: { type: String, required: true, trim: true },
    gstNumber: { type: String, trim: true, uppercase: true, default: "" },
    state: { type: String, trim: true, default: "Tamil Nadu" },
    notes: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

CustomerSchema.index({ name: "text", mobile: "text", customerId: "text" });

export const Customer: Model<ICustomer> =
  mongoose.models.Customer || mongoose.model<ICustomer>("Customer", CustomerSchema);

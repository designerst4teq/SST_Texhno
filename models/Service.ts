import mongoose, { Schema, type Document, type Model } from "mongoose";
import { SERVICE_CATEGORIES, type ServiceCategory } from "@/lib/constants";

export interface IService extends Document {
  name: string;
  category: ServiceCategory;
  sacCode?: string;
  rate: number;
  gstPercentage: number;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ServiceSchema = new Schema<IService>(
  {
    name: { type: String, required: true, trim: true, index: true },
    category: { type: String, required: true, enum: SERVICE_CATEGORIES, index: true },
    sacCode: { type: String, trim: true, default: "" },
    rate: { type: Number, required: true, min: 0 },
    gstPercentage: { type: Number, required: true, min: 0, max: 100, default: 18 },
    description: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Service: Model<IService> =
  mongoose.models.Service || mongoose.model<IService>("Service", ServiceSchema);

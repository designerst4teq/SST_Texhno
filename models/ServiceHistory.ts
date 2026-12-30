import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import { SERVICE_HISTORY_STATUSES, type ServiceHistoryStatus } from "@/lib/constants";

export interface IServiceHistory extends Document {
  customer: Types.ObjectId;
  customerName: string;
  service?: Types.ObjectId;
  serviceType: string;
  installationDate: Date;
  description: string;
  nextMaintenanceDate?: Date;
  status: ServiceHistoryStatus;
  technician?: string;
  charge: number;
  invoice?: Types.ObjectId;
  notes?: string;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ServiceHistorySchema = new Schema<IServiceHistory>(
  {
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    customerName: { type: String, required: true, trim: true },
    service: { type: Schema.Types.ObjectId, ref: "Service" },
    serviceType: { type: String, required: true, trim: true, index: true },
    installationDate: { type: Date, required: true, index: true },
    description: { type: String, required: true, trim: true },
    nextMaintenanceDate: { type: Date, index: true },
    status: {
      type: String,
      enum: SERVICE_HISTORY_STATUSES,
      default: "Scheduled",
      index: true,
    },
    technician: { type: String, trim: true, default: "" },
    charge: { type: Number, default: 0, min: 0 },
    invoice: { type: Schema.Types.ObjectId, ref: "Invoice" },
    notes: { type: String, trim: true, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const ServiceHistory: Model<IServiceHistory> =
  mongoose.models.ServiceHistory ||
  mongoose.model<IServiceHistory>("ServiceHistory", ServiceHistorySchema);

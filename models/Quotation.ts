import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import { QUOTATION_STATUSES, type DiscountType, type QuotationStatus, type TaxType } from "@/lib/constants";
import {
  CustomerSnapshotSchema,
  DocumentItemSchema,
  type ICustomerSnapshot,
  type IDocumentItem,
} from "./Invoice";

export interface IQuotation extends Document {
  quotationNumber: string;
  quotationDate: Date;
  validUntil?: Date;
  customer: Types.ObjectId;
  customerSnapshot: ICustomerSnapshot;
  taxType: TaxType;
  items: IDocumentItem[];
  subtotal: number;
  itemDiscountTotal: number;
  billDiscountType: DiscountType;
  billDiscountValue: number;
  billDiscountAmount: number;
  totalDiscount: number;
  taxableAmount: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  gstTotal: number;
  roundOff: number;
  grandTotal: number;
  status: QuotationStatus;
  convertedInvoice?: Types.ObjectId;
  convertedInvoiceNumber?: string;
  notes?: string;
  terms?: string;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const QuotationSchema = new Schema<IQuotation>(
  {
    quotationNumber: { type: String, required: true, unique: true, trim: true },
    quotationDate: { type: Date, required: true, default: Date.now, index: true },
    validUntil: { type: Date },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    customerSnapshot: { type: CustomerSnapshotSchema, required: true },
    taxType: {
      type: String,
      enum: ["INTRA_STATE", "INTER_STATE"],
      required: true,
      default: "INTRA_STATE",
    },
    items: { type: [DocumentItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    itemDiscountTotal: { type: Number, default: 0, min: 0 },
    billDiscountType: { type: String, enum: ["AMOUNT", "PERCENT"], default: "AMOUNT" },
    billDiscountValue: { type: Number, default: 0, min: 0 },
    billDiscountAmount: { type: Number, default: 0, min: 0 },
    totalDiscount: { type: Number, default: 0, min: 0 },
    taxableAmount: { type: Number, required: true, min: 0 },
    cgstTotal: { type: Number, default: 0, min: 0 },
    sgstTotal: { type: Number, default: 0, min: 0 },
    igstTotal: { type: Number, default: 0, min: 0 },
    gstTotal: { type: Number, default: 0, min: 0 },
    roundOff: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    status: { type: String, enum: QUOTATION_STATUSES, default: "Draft", index: true },
    convertedInvoice: { type: Schema.Types.ObjectId, ref: "Invoice" },
    convertedInvoiceNumber: { type: String, trim: true },
    notes: { type: String, trim: true, default: "" },
    terms: { type: String, trim: true, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const Quotation: Model<IQuotation> =
  mongoose.models.Quotation || mongoose.model<IQuotation>("Quotation", QuotationSchema);

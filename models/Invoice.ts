import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { DiscountType, PaymentStatus, TaxType } from "@/lib/constants";

export interface IDocumentItem {
  itemType: "product" | "service";
  refId?: Types.ObjectId | string;
  name: string;
  category?: string;
  hsnSac?: string;
  description?: string;
  quantity: number;
  rate: number;
  discountType: DiscountType;
  discountValue: number;
  grossAmount: number;
  discountAmount: number;
  taxableAmount: number;
  gstPercentage: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  gstAmount: number;
  lineTotal: number;
}

export interface ICustomerSnapshot {
  customerId: string;
  name: string;
  mobile: string;
  email?: string;
  address: string;
  gstNumber?: string;
  state: string;
}

export const DocumentItemSchema = new Schema<IDocumentItem>(
  {
    itemType: { type: String, enum: ["product", "service"], required: true },
    refId: { type: Schema.Types.ObjectId },
    name: { type: String, required: true, trim: true },
    category: { type: String, trim: true, default: "" },
    hsnSac: { type: String, trim: true, default: "" },
    description: { type: String, trim: true, default: "" },
    quantity: { type: Number, required: true, min: 0.01 },
    rate: { type: Number, required: true, min: 0 },
    discountType: { type: String, enum: ["AMOUNT", "PERCENT"], default: "AMOUNT" },
    discountValue: { type: Number, min: 0, default: 0 },
    grossAmount: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, min: 0, default: 0 },
    taxableAmount: { type: Number, required: true, min: 0 },
    gstPercentage: { type: Number, required: true, min: 0, max: 100 },
    cgstRate: { type: Number, min: 0, default: 0 },
    sgstRate: { type: Number, min: 0, default: 0 },
    igstRate: { type: Number, min: 0, default: 0 },
    cgstAmount: { type: Number, min: 0, default: 0 },
    sgstAmount: { type: Number, min: 0, default: 0 },
    igstAmount: { type: Number, min: 0, default: 0 },
    gstAmount: { type: Number, min: 0, default: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

export const CustomerSnapshotSchema = new Schema<ICustomerSnapshot>(
  {
    customerId: { type: String, required: true },
    name: { type: String, required: true },
    mobile: { type: String, required: true },
    email: { type: String, default: "" },
    address: { type: String, required: true },
    gstNumber: { type: String, default: "" },
    state: { type: String, default: "Tamil Nadu" },
  },
  { _id: false }
);

export interface IInvoice extends Document {
  invoiceNumber: string;
  invoiceDate: Date;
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
  paidAmount: number;
  balanceAmount: number;
  paymentStatus: PaymentStatus;
  notes?: string;
  terms?: string;
  sourceQuotation?: Types.ObjectId;
  status: "Active" | "Cancelled";
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const InvoiceSchema = new Schema<IInvoice>(
  {
    invoiceNumber: { type: String, required: true, unique: true, trim: true },
    invoiceDate: { type: Date, required: true, default: Date.now, index: true },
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
    paidAmount: { type: Number, default: 0, min: 0 },
    balanceAmount: { type: Number, default: 0, min: 0 },
    paymentStatus: {
      type: String,
      enum: ["Paid", "Partially Paid", "Pending"],
      default: "Pending",
      index: true,
    },
    notes: { type: String, trim: true, default: "" },
    terms: { type: String, trim: true, default: "" },
    sourceQuotation: { type: Schema.Types.ObjectId, ref: "Quotation" },
    status: { type: String, enum: ["Active", "Cancelled"], default: "Active", index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

InvoiceSchema.index({ invoiceDate: -1, status: 1 });
InvoiceSchema.index({ "customerSnapshot.name": 1, "customerSnapshot.mobile": 1 });

export const Invoice: Model<IInvoice> =
  mongoose.models.Invoice || mongoose.model<IInvoice>("Invoice", InvoiceSchema);

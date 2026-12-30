import mongoose, { Schema, type Document, type Model } from "mongoose";
import { BUSINESS_DEFAULTS } from "@/lib/constants";

export interface IBusinessSettings extends Document {
  key: string;
  businessName: string;
  proprietor: string;
  phonePrimary: string;
  phoneSecondary: string;
  email: string;
  address: string;
  state: string;
  stateCode: string;
  tagline: string;
  gstNumber: string;
  invoicePrefix: string;
  quotationPrefix: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  ifscCode: string;
  branch: string;
  upiId: string;
  lowStockDefaultThreshold: number;
  termsAndConditions: string;
  createdAt: Date;
  updatedAt: Date;
}

const BusinessSettingsSchema = new Schema<IBusinessSettings>(
  {
    key: { type: String, default: "default", unique: true },
    businessName: { type: String, default: BUSINESS_DEFAULTS.businessName, trim: true },
    proprietor: { type: String, default: BUSINESS_DEFAULTS.proprietor, trim: true },
    phonePrimary: { type: String, default: BUSINESS_DEFAULTS.phonePrimary, trim: true },
    phoneSecondary: { type: String, default: BUSINESS_DEFAULTS.phoneSecondary, trim: true },
    email: { type: String, default: BUSINESS_DEFAULTS.email, trim: true },
    address: { type: String, default: BUSINESS_DEFAULTS.address, trim: true },
    state: { type: String, default: BUSINESS_DEFAULTS.state, trim: true },
    stateCode: { type: String, default: BUSINESS_DEFAULTS.stateCode, trim: true },
    tagline: { type: String, default: BUSINESS_DEFAULTS.tagline, trim: true },
    gstNumber: { type: String, default: BUSINESS_DEFAULTS.gstNumber, trim: true },
    invoicePrefix: { type: String, default: BUSINESS_DEFAULTS.invoicePrefix, trim: true },
    quotationPrefix: { type: String, default: BUSINESS_DEFAULTS.quotationPrefix, trim: true },
    bankName: { type: String, default: BUSINESS_DEFAULTS.bankName, trim: true },
    accountHolder: { type: String, default: BUSINESS_DEFAULTS.accountHolder, trim: true },
    accountNumber: { type: String, default: BUSINESS_DEFAULTS.accountNumber, trim: true },
    ifscCode: { type: String, default: BUSINESS_DEFAULTS.ifscCode, trim: true },
    branch: { type: String, default: BUSINESS_DEFAULTS.branch, trim: true },
    upiId: { type: String, default: BUSINESS_DEFAULTS.upiId, trim: true },
    lowStockDefaultThreshold: { type: Number, default: BUSINESS_DEFAULTS.lowStockDefaultThreshold },
    termsAndConditions: { type: String, default: BUSINESS_DEFAULTS.termsAndConditions },
  },
  { timestamps: true }
);

export const BusinessSettings: Model<IBusinessSettings> =
  mongoose.models.BusinessSettings ||
  mongoose.model<IBusinessSettings>("BusinessSettings", BusinessSettingsSchema);

import { z } from "zod";
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  PRODUCT_CATEGORIES,
  QUOTATION_STATUSES,
  SERVICE_CATEGORIES,
  SERVICE_HISTORY_STATUSES,
} from "./constants";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const customerSchema = z.object({
  name: z.string().trim().min(2, "Customer name is required").max(120),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,15}$/, "Enter a valid mobile number"),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  address: z.string().trim().min(3, "Address is required").max(400),
  gstNumber: z.string().trim().max(20).optional().or(z.literal("")),
  state: z.string().trim().max(60).optional().default("Tamil Nadu"),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(150),
  category: z.enum(PRODUCT_CATEGORIES),
  sku: z.string().trim().min(2, "SKU is required").max(60),
  hsnCode: z.string().trim().max(20).optional().or(z.literal("")),
  purchasePrice: z.coerce.number().min(0, "Purchase price cannot be negative"),
  sellingPrice: z.coerce.number().min(0, "Selling price cannot be negative"),
  stockQuantity: z.coerce.number().int().min(0, "Stock cannot be negative"),
  lowStockThreshold: z.coerce.number().int().min(0).default(5),
  unit: z.string().trim().min(1).max(20).default("Nos"),
  gstPercentage: z.coerce.number().min(0).max(100),
  description: z.string().trim().max(600).optional().or(z.literal("")),
});

export const stockAdjustmentSchema = z.object({
  type: z.enum(["IN", "OUT", "ADJUSTMENT", "RETURN"]),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  reason: z.string().trim().min(2, "Reason is required").max(250),
  referenceNumber: z.string().trim().max(60).optional().or(z.literal("")),
});

export const serviceSchema = z.object({
  name: z.string().trim().min(2, "Service name is required").max(150),
  category: z.enum(SERVICE_CATEGORIES),
  sacCode: z.string().trim().max(20).optional().or(z.literal("")),
  rate: z.coerce.number().min(0, "Rate cannot be negative"),
  gstPercentage: z.coerce.number().min(0).max(100),
  description: z.string().trim().max(600).optional().or(z.literal("")),
});

export const lineItemSchema = z.object({
  itemType: z.enum(["product", "service"]),
  refId: z.string().optional().or(z.literal("")),
  name: z.string().trim().min(1, "Item name is required").max(200),
  category: z.string().trim().max(100).optional().default(""),
  hsnSac: z.string().trim().max(20).optional().default(""),
  description: z.string().trim().max(400).optional().default(""),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
  rate: z.coerce.number().min(0, "Rate cannot be negative"),
  discountType: z.enum(["AMOUNT", "PERCENT"]).default("AMOUNT"),
  discountValue: z.coerce.number().min(0).default(0),
  gstPercentage: z.coerce.number().min(0).max(100),
});

export const createInvoiceSchema = z.object({
  customerId: z.string().min(1, "Please select a customer"),
  invoiceDate: z.string().optional(),
  invoiceNumber: z.string().trim().max(50).optional().or(z.literal("")),
  taxType: z.enum(["INTRA_STATE", "INTER_STATE"]).default("INTRA_STATE"),
  items: z.array(lineItemSchema).min(1, "Add at least one product or service"),
  billDiscountType: z.enum(["AMOUNT", "PERCENT"]).default("AMOUNT"),
  billDiscountValue: z.coerce.number().min(0).default(0),
  enableRoundOff: z.boolean().default(true),
  paidAmount: z.coerce.number().min(0).default(0),
  paymentMethod: z.enum(PAYMENT_METHODS).default("Cash"),
  paymentReference: z.string().trim().max(80).optional().or(z.literal("")),
  notes: z.string().trim().max(600).optional().or(z.literal("")),
  terms: z.string().trim().max(2000).optional().or(z.literal("")),
  sourceQuotationId: z.string().optional(),
});

export const updateInvoiceSchema = z.object({
  invoiceDate: z.string().optional(),
  taxType: z.enum(["INTRA_STATE", "INTER_STATE"]).optional(),
  items: z.array(lineItemSchema).min(1).optional(),
  billDiscountType: z.enum(["AMOUNT", "PERCENT"]).optional(),
  billDiscountValue: z.coerce.number().min(0).optional(),
  enableRoundOff: z.boolean().optional(),
  notes: z.string().trim().max(600).optional(),
  terms: z.string().trim().max(2000).optional(),
  status: z.enum(["Active", "Cancelled"]).optional(),
});

export const recordPaymentSchema = z.object({
  amount: z.coerce.number().positive("Payment amount must be greater than 0"),
  method: z.enum(PAYMENT_METHODS),
  paymentDate: z.string().optional(),
  referenceNo: z.string().trim().max(80).optional().or(z.literal("")),
  notes: z.string().trim().max(300).optional().or(z.literal("")),
});

export const quotationSchema = z.object({
  customerId: z.string().min(1, "Please select a customer"),
  quotationDate: z.string().optional(),
  validUntil: z.string().optional().or(z.literal("")),
  taxType: z.enum(["INTRA_STATE", "INTER_STATE"]).default("INTRA_STATE"),
  items: z.array(lineItemSchema).min(1, "Add at least one item"),
  billDiscountType: z.enum(["AMOUNT", "PERCENT"]).default("AMOUNT"),
  billDiscountValue: z.coerce.number().min(0).default(0),
  enableRoundOff: z.boolean().default(true),
  status: z.enum(QUOTATION_STATUSES).default("Draft"),
  notes: z.string().trim().max(600).optional().or(z.literal("")),
  terms: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const serviceHistorySchema = z.object({
  customerId: z.string().min(1, "Please select a customer"),
  serviceId: z.string().optional().or(z.literal("")),
  serviceType: z.string().trim().min(2, "Service type is required").max(120),
  installationDate: z.string().min(1, "Installation date is required"),
  description: z.string().trim().min(2, "Service description is required").max(800),
  nextMaintenanceDate: z.string().optional().or(z.literal("")),
  status: z.enum(SERVICE_HISTORY_STATUSES).default("Scheduled"),
  technician: z.string().trim().max(100).optional().or(z.literal("")),
  charge: z.coerce.number().min(0).default(0),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const expenseSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES),
  description: z.string().trim().min(2, "Description is required").max(400),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  expenseDate: z.string().min(1, "Expense date is required"),
  paymentMethod: z.enum(PAYMENT_METHODS),
  referenceNo: z.string().trim().max(80).optional().or(z.literal("")),
  notes: z.string().trim().max(400).optional().or(z.literal("")),
});

export const businessSettingsSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  proprietor: z.string().trim().min(2).max(100),
  phonePrimary: z.string().trim().min(7).max(20),
  phoneSecondary: z.string().trim().max(20).optional().or(z.literal("")),
  email: z.string().trim().email(),
  address: z.string().trim().min(5).max(400),
  state: z.string().trim().min(2).max(60),
  stateCode: z.string().trim().max(10).optional().or(z.literal("")),
  tagline: z.string().trim().max(120),
  gstNumber: z.string().trim().max(25).optional().or(z.literal("")),
  invoicePrefix: z.string().trim().min(2).max(20),
  quotationPrefix: z.string().trim().min(2).max(20),
  bankName: z.string().trim().max(100).optional().or(z.literal("")),
  accountHolder: z.string().trim().max(120).optional().or(z.literal("")),
  accountNumber: z.string().trim().max(40).optional().or(z.literal("")),
  ifscCode: z.string().trim().max(20).optional().or(z.literal("")),
  branch: z.string().trim().max(100).optional().or(z.literal("")),
  upiId: z.string().trim().max(100).optional().or(z.literal("")),
  lowStockDefaultThreshold: z.coerce.number().int().min(0).default(5),
  termsAndConditions: z.string().trim().max(3000),
});

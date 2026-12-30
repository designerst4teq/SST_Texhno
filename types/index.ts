import type {
  DiscountType,
  ExpenseCategory,
  PaymentMethod,
  PaymentStatus,
  ProductCategory,
  QuotationStatus,
  ServiceCategory,
  ServiceHistoryStatus,
  TaxType,
} from "@/lib/constants";

export interface AuthUser {
  userId: string;
  name: string;
  email: string;
  role: string;
}

export interface CustomerDTO {
  _id: string;
  customerId: string;
  name: string;
  mobile: string;
  email?: string;
  address: string;
  gstNumber?: string;
  state: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductDTO {
  _id: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface ServiceDTO {
  _id: string;
  name: string;
  category: ServiceCategory;
  sacCode?: string;
  rate: number;
  gstPercentage: number;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentItemDTO {
  itemType: "product" | "service";
  refId?: string;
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

export interface CustomerSnapshotDTO {
  customerId: string;
  name: string;
  mobile: string;
  email?: string;
  address: string;
  gstNumber?: string;
  state: string;
}

export interface InvoiceDTO {
  _id: string;
  invoiceNumber: string;
  invoiceDate: string;
  customer: string | CustomerDTO;
  customerSnapshot: CustomerSnapshotDTO;
  taxType: TaxType;
  items: DocumentItemDTO[];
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
  sourceQuotation?: string;
  status: "Active" | "Cancelled";
  createdAt: string;
  updatedAt: string;
}

export interface PaymentDTO {
  _id: string;
  invoice: string | { _id: string; invoiceNumber: string; customerSnapshot?: CustomerSnapshotDTO };
  invoiceNumber: string;
  customer: string | { _id: string; name: string; mobile: string };
  amount: number;
  method: PaymentMethod;
  paymentDate: string;
  referenceNo?: string;
  notes?: string;
  createdAt: string;
}

export interface QuotationDTO {
  _id: string;
  quotationNumber: string;
  quotationDate: string;
  validUntil?: string;
  customer: string | CustomerDTO;
  customerSnapshot: CustomerSnapshotDTO;
  taxType: TaxType;
  items: DocumentItemDTO[];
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
  convertedInvoice?: string;
  convertedInvoiceNumber?: string;
  notes?: string;
  terms?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovementDTO {
  _id: string;
  product: string | { _id: string; name: string; sku: string; category: string };
  productName: string;
  sku: string;
  type: "IN" | "OUT" | "ADJUSTMENT" | "RETURN" | "INVOICE" | "CANCEL_INVOICE";
  quantity: number;
  previousStock: number;
  newStock: number;
  referenceType?: string;
  referenceNumber?: string;
  reason: string;
  createdAt: string;
}

export interface ExpenseDTO {
  _id: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  expenseDate: string;
  paymentMethod: PaymentMethod;
  referenceNo?: string;
  notes?: string;
  createdAt: string;
}

export interface ServiceHistoryDTO {
  _id: string;
  customer: string | CustomerDTO;
  customerName: string;
  service?: string | ServiceDTO;
  serviceType: string;
  installationDate: string;
  description: string;
  nextMaintenanceDate?: string;
  status: ServiceHistoryStatus;
  technician?: string;
  charge: number;
  notes?: string;
  createdAt: string;
}

export interface BusinessSettingsDTO {
  _id?: string;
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
}

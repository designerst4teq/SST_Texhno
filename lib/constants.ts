export const BUSINESS_DEFAULTS = {
  businessName: "SST Techno-Creatives",
  proprietor: "Syed Shahid. A",
  phonePrimary: "9751516191",
  phoneSecondary: "7448312466",
  email: "connecttosst@gmail.com",
  address: "5/318 - C, Thanthai Periyar Salai, Dheeran Nagar, Trichy - 620009.",
  state: "Tamil Nadu",
  stateCode: "33",
  tagline: "SAFE - SECURE - TRUSTWORTHY",
  gstNumber: "",
  invoicePrefix: "SST-INV",
  quotationPrefix: "SST-QT",
  bankName: "",
  accountHolder: "SST Techno-Creatives",
  accountNumber: "",
  ifscCode: "",
  branch: "Trichy",
  upiId: "",
  lowStockDefaultThreshold: 5,
  termsAndConditions: [
    "Goods once sold will not be taken back or exchanged except under warranty terms.",
    "Manufacturer warranty applies to CCTV cameras, biometric devices, sensors, and drones as per brand policy.",
    "Payment is due as per agreed terms. Delayed payments may attract service suspension.",
    "Installation & maintenance schedules are subject to site readiness and material availability.",
    "All disputes are subject to Tiruchirappalli (Trichy) jurisdiction only.",
  ].join("\n"),
} as const;

export const PRODUCT_CATEGORIES = [
  "CCTV Camera",
  "Biometric Device",
  "Sensors",
  "Drones",
] as const;

export const SERVICE_CATEGORIES = [
  "CCTV Installation",
  "Maintenance",
  "Home Automation",
  "Interior Works",
  "Home Theatre & Sound Systems",
  "Wallpaper & Panels",
  "Epoxy Resin & Flooring",
  "Wood Works",
] as const;

export const EXPENSE_CATEGORIES = [
  "Stock Purchase",
  "Rent & Utilities",
  "Salaries & Wages",
  "Travel & Fuel",
  "Tools & Equipment",
  "Marketing & Ads",
  "Office Supplies",
  "Subcontracting",
  "Maintenance & Repairs",
  "Miscellaneous",
] as const;

export const PAYMENT_METHODS = [
  "Cash",
  "UPI",
  "Bank Transfer",
  "Card",
] as const;

export const PAYMENT_STATUSES = [
  "Paid",
  "Partially Paid",
  "Pending",
] as const;

export const QUOTATION_STATUSES = [
  "Draft",
  "Sent",
  "Approved",
  "Rejected",
  "Converted",
] as const;

export const SERVICE_HISTORY_STATUSES = [
  "Scheduled",
  "In Progress",
  "Completed",
  "Maintenance Due",
] as const;

export const GST_RATES = [0, 5, 12, 18, 28] as const;

export const INDIAN_STATES = [
  "Tamil Nadu",
  "Andhra Pradesh",
  "Karnataka",
  "Kerala",
  "Maharashtra",
  "Puducherry",
  "Telangana",
  "Delhi",
  "Gujarat",
  "Rajasthan",
  "Uttar Pradesh",
  "West Bengal",
  "Madhya Pradesh",
  "Haryana",
  "Punjab",
  "Odisha",
  "Bihar",
  "Assam",
  "Goa",
  "Other",
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];
export type ServiceHistoryStatus = (typeof SERVICE_HISTORY_STATUSES)[number];
export type TaxType = "INTRA_STATE" | "INTER_STATE";
export type DiscountType = "AMOUNT" | "PERCENT";

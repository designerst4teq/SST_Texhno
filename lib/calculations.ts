import type { DiscountType, PaymentStatus, TaxType } from "./constants";

export interface LineItemInput {
  itemType: "product" | "service";
  refId?: string;
  name: string;
  category?: string;
  hsnSac?: string;
  description?: string;
  quantity: number;
  rate: number;
  discountType?: DiscountType;
  discountValue?: number;
  gstPercentage: number;
}

export interface CalculatedLineItem extends LineItemInput {
  discountType: DiscountType;
  discountValue: number;
  grossAmount: number;
  discountAmount: number;
  taxableAmount: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  gstAmount: number;
  lineTotal: number;
}

export interface DocumentCalculationResult {
  items: CalculatedLineItem[];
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
  rawGrandTotal: number;
  grandTotal: number;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateDocumentTotals(
  rawItems: LineItemInput[],
  options: {
    taxType: TaxType;
    billDiscountType?: DiscountType;
    billDiscountValue?: number;
    enableRoundOff?: boolean;
  }
): DocumentCalculationResult {
  const taxType = options.taxType;
  const billDiscountType: DiscountType = options.billDiscountType ?? "AMOUNT";
  const billDiscountValue = Math.max(0, Number(options.billDiscountValue ?? 0));
  const enableRoundOff = options.enableRoundOff ?? true;

  // Step 1: Calculate gross & item-level discounts
  const interimItems = rawItems.map((item) => {
    const quantity = Math.max(0, Number(item.quantity || 0));
    const rate = Math.max(0, Number(item.rate || 0));
    const gstPercentage = Math.max(0, Math.min(100, Number(item.gstPercentage || 0)));
    const discountType: DiscountType = item.discountType ?? "AMOUNT";
    const discountValue = Math.max(0, Number(item.discountValue ?? 0));

    const grossAmount = round2(quantity * rate);
    const rawItemDiscount =
      discountType === "PERCENT"
        ? (grossAmount * Math.min(100, discountValue)) / 100
        : discountValue;
    const discountAmount = round2(Math.min(grossAmount, rawItemDiscount));
    const netAfterItemDiscount = round2(grossAmount - discountAmount);

    return {
      ...item,
      quantity,
      rate,
      gstPercentage,
      discountType,
      discountValue,
      grossAmount,
      discountAmount,
      netAfterItemDiscount,
    };
  });

  const subtotal = round2(interimItems.reduce((sum, i) => sum + i.grossAmount, 0));
  const itemDiscountTotal = round2(interimItems.reduce((sum, i) => sum + i.discountAmount, 0));
  const netBeforeBillDiscount = round2(subtotal - itemDiscountTotal);

  // Step 2: Bill-level discount
  const rawBillDiscount =
    billDiscountType === "PERCENT"
      ? (netBeforeBillDiscount * Math.min(100, billDiscountValue)) / 100
      : billDiscountValue;
  const billDiscountAmount = round2(Math.min(netBeforeBillDiscount, rawBillDiscount));
  const totalDiscount = round2(itemDiscountTotal + billDiscountAmount);

  // Step 3: Proportionally allocate bill-level discount across items so multi-rate GST is exact
  let allocatedBillDiscountSoFar = 0;
  const items: CalculatedLineItem[] = interimItems.map((item, idx) => {
    let itemBillDiscountShare = 0;
    if (billDiscountAmount > 0 && netBeforeBillDiscount > 0) {
      if (idx === interimItems.length - 1) {
        itemBillDiscountShare = round2(billDiscountAmount - allocatedBillDiscountSoFar);
      } else {
        itemBillDiscountShare = round2(
          (item.netAfterItemDiscount / netBeforeBillDiscount) * billDiscountAmount
        );
        allocatedBillDiscountSoFar = round2(allocatedBillDiscountSoFar + itemBillDiscountShare);
      }
    }

    const taxableAmount = round2(Math.max(0, item.netAfterItemDiscount - itemBillDiscountShare));
    const gstAmount = round2((taxableAmount * item.gstPercentage) / 100);

    let cgstRate = 0;
    let sgstRate = 0;
    let igstRate = 0;
    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (taxType === "INTRA_STATE") {
      cgstRate = round2(item.gstPercentage / 2);
      sgstRate = round2(item.gstPercentage / 2);
      cgstAmount = round2(gstAmount / 2);
      sgstAmount = round2(gstAmount - cgstAmount);
    } else {
      igstRate = item.gstPercentage;
      igstAmount = gstAmount;
    }

    const lineTotal = round2(taxableAmount + gstAmount);

    return {
      itemType: item.itemType,
      refId: item.refId,
      name: item.name,
      category: item.category,
      hsnSac: item.hsnSac,
      description: item.description,
      quantity: item.quantity,
      rate: item.rate,
      discountType: item.discountType,
      discountValue: item.discountValue,
      grossAmount: item.grossAmount,
      discountAmount: item.discountAmount,
      taxableAmount,
      gstPercentage: item.gstPercentage,
      cgstRate,
      sgstRate,
      igstRate,
      cgstAmount,
      sgstAmount,
      igstAmount,
      gstAmount,
      lineTotal,
    };
  });

  const taxableAmount = round2(items.reduce((sum, i) => sum + i.taxableAmount, 0));
  const cgstTotal = round2(items.reduce((sum, i) => sum + i.cgstAmount, 0));
  const sgstTotal = round2(items.reduce((sum, i) => sum + i.sgstAmount, 0));
  const igstTotal = round2(items.reduce((sum, i) => sum + i.igstAmount, 0));
  const gstTotal = round2(cgstTotal + sgstTotal + igstTotal);
  const rawGrandTotal = round2(taxableAmount + gstTotal);
  const grandTotal = enableRoundOff ? Math.round(rawGrandTotal) : rawGrandTotal;
  const roundOff = round2(grandTotal - rawGrandTotal);

  return {
    items,
    subtotal,
    itemDiscountTotal,
    billDiscountType,
    billDiscountValue,
    billDiscountAmount,
    totalDiscount,
    taxableAmount,
    cgstTotal,
    sgstTotal,
    igstTotal,
    gstTotal,
    roundOff,
    rawGrandTotal,
    grandTotal,
  };
}

export function derivePaymentStatus(grandTotal: number, paidAmount: number): {
  paymentStatus: PaymentStatus;
  balanceAmount: number;
  normalizedPaid: number;
} {
  const safeTotal = round2(Math.max(0, grandTotal));
  const normalizedPaid = round2(Math.max(0, Math.min(safeTotal, paidAmount)));
  const balanceAmount = round2(Math.max(0, safeTotal - normalizedPaid));

  if (safeTotal === 0 || balanceAmount <= 0.01) {
    return {
      paymentStatus: "Paid",
      balanceAmount: 0,
      normalizedPaid: safeTotal,
    };
  }
  if (normalizedPaid > 0) {
    return {
      paymentStatus: "Partially Paid",
      balanceAmount,
      normalizedPaid,
    };
  }
  return {
    paymentStatus: "Pending",
    balanceAmount: safeTotal,
    normalizedPaid: 0,
  };
}

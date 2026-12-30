"use client";

import React, { useEffect, useState, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Plus,
  Trash2,
  UserPlus,
  Package,
  Wrench,
  Save,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, LoadingSpinner, Modal, PageHeader } from "@/components/ui";
import {
  GST_RATES,
  INDIAN_STATES,
  PAYMENT_METHODS,
  type DiscountType,
  type PaymentMethod,
  type TaxType,
} from "@/lib/constants";
import { calculateDocumentTotals, derivePaymentStatus } from "@/lib/calculations";
import { formatDateInput, formatINR } from "@/lib/format";
import type { CustomerDTO, ProductDTO, ServiceDTO } from "@/types";

interface DraftItem {
  localId: string;
  itemType: "product" | "service";
  refId: string;
  name: string;
  category: string;
  hsnSac: string;
  quantity: number;
  rate: number;
  discountType: DiscountType;
  discountValue: number;
  gstPercentage: number;
  maxStock?: number;
}

function CreateBillContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedCustomerId = searchParams.get("customerId") || "";

  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<CustomerDTO[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [services, setServices] = useState<ServiceDTO[]>([]);
  const [nextInvoiceNumber, setNextInvoiceNumber] = useState("");

  const [customerId, setCustomerId] = useState(preselectedCustomerId);
  const [invoiceDate, setInvoiceDate] = useState(formatDateInput(new Date()));
  const [taxType, setTaxType] = useState<TaxType>("INTRA_STATE");
  const [items, setItems] = useState<DraftItem[]>([]);
  const [billDiscountType, setBillDiscountType] = useState<DiscountType>("AMOUNT");
  const [billDiscountValue, setBillDiscountValue] = useState(0);
  const [enableRoundOff, setEnableRoundOff] = useState(true);
  const [paidAmount, setPaidAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [paymentReference, setPaymentReference] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const [pickerTab, setPickerTab] = useState<"product" | "service">("product");
  const [pickerSearch, setPickerSearch] = useState("");

  // Quick Add Customer Modal
  const [custModal, setCustModal] = useState(false);
  const [newCust, setNewCust] = useState({
    name: "",
    mobile: "",
    address: "",
    state: "Tamil Nadu",
    gstNumber: "",
  });
  const [addingCust, setAddingCust] = useState(false);

  useEffect(() => {
    async function init() {
      try {
        const [cRes, pRes, sRes, nRes] = await Promise.all([
          fetch("/api/customers"),
          fetch("/api/products"),
          fetch("/api/services"),
          fetch("/api/invoices/next-number"),
        ]);
        const [cJson, pJson, sJson, nJson] = await Promise.all([
          cRes.json(),
          pRes.json(),
          sRes.json(),
          nRes.json(),
        ]);
        setCustomers(cJson.customers || []);
        setProducts(pJson.products || []);
        setServices(sJson.services || []);
        setNextInvoiceNumber(nJson.nextInvoiceNumber || "AUTO");
      } catch {
        toast.error("Failed to load billing catalog");
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  // Auto-select tax mode based on customer state
  const selectedCustomer = customers.find((c) => c._id === customerId);
  useEffect(() => {
    if (selectedCustomer?.state && selectedCustomer.state !== "Tamil Nadu") {
      setTaxType("INTER_STATE");
    } else if (selectedCustomer) {
      setTaxType("INTRA_STATE");
    }
  }, [selectedCustomer]);

  const calc = useMemo(() => {
    return calculateDocumentTotals(items, {
      taxType,
      billDiscountType,
      billDiscountValue,
      enableRoundOff,
    });
  }, [items, taxType, billDiscountType, billDiscountValue, enableRoundOff]);

  const paidNum = Number(paidAmount || 0);
  const paymentSummary = derivePaymentStatus(calc.grandTotal, paidNum);

  function addProduct(p: ProductDTO) {
    if (p.stockQuantity <= 0) {
      toast.error(`"${p.name}" is out of stock!`);
      return;
    }
    setItems((prev) => {
      const existing = prev.find((i) => i.itemType === "product" && i.refId === p._id);
      if (existing) {
        if (existing.quantity + 1 > p.stockQuantity) {
          toast.error(`Cannot exceed available stock (${p.stockQuantity} ${p.unit})`);
          return prev;
        }
        return prev.map((i) =>
          i.localId === existing.localId ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          localId: crypto.randomUUID(),
          itemType: "product",
          refId: p._id,
          name: p.name,
          category: p.category,
          hsnSac: p.hsnCode || "",
          quantity: 1,
          rate: p.sellingPrice,
          discountType: "AMOUNT",
          discountValue: 0,
          gstPercentage: p.gstPercentage,
          maxStock: p.stockQuantity,
        },
      ];
    });
  }

  function addService(s: ServiceDTO) {
    setItems((prev) => [
      ...prev,
      {
        localId: crypto.randomUUID(),
        itemType: "service",
        refId: s._id,
        name: s.name,
        category: s.category,
        hsnSac: s.sacCode || "",
        quantity: 1,
        rate: s.rate,
        discountType: "AMOUNT",
        discountValue: 0,
        gstPercentage: s.gstPercentage,
      },
    ]);
  }

  function updateItem(localId: string, patch: Partial<DraftItem>) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.localId !== localId) return item;
        const next = { ...item, ...patch };
        if (
          next.itemType === "product" &&
          next.maxStock !== undefined &&
          next.quantity > next.maxStock
        ) {
          toast.error(`Available stock for "${next.name}" is only ${next.maxStock}`);
          next.quantity = next.maxStock;
        }
        return next;
      })
    );
  }

  function removeItem(localId: string) {
    setItems((prev) => prev.filter((i) => i.localId !== localId));
  }

  async function handleQuickAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    setAddingCust(true);
    try {
      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newCust),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setCustomers((prev) => [json.customer, ...prev]);
      setCustomerId(json.customer._id);
      setCustModal(false);
      setNewCust({ name: "", mobile: "", address: "", state: "Tamil Nadu", gstNumber: "" });
      toast.success("Customer added & selected!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add customer");
    } finally {
      setAddingCust(false);
    }
  }

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId) {
      toast.error("Please select or add a customer first.");
      return;
    }
    if (items.length === 0) {
      toast.error("Add at least one product or service to the bill.");
      return;
    }
    if (paidNum > calc.grandTotal + 0.01) {
      toast.error("Paid amount cannot exceed Grand Total.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          invoiceDate,
          taxType,
          items: items.map((i) => ({
            itemType: i.itemType,
            refId: i.refId,
            name: i.name,
            category: i.category,
            hsnSac: i.hsnSac,
            quantity: Number(i.quantity),
            rate: Number(i.rate),
            discountType: i.discountType,
            discountValue: Number(i.discountValue || 0),
            gstPercentage: Number(i.gstPercentage),
          })),
          billDiscountType,
          billDiscountValue: Number(billDiscountValue || 0),
          enableRoundOff,
          paidAmount: Math.max(0, Number(paidAmount || 0)),
          paymentMethod,
          paymentReference,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate invoice");

      toast.success(`Invoice ${json.invoice.invoiceNumber} created!`);
      router.push(`/invoices/${json.invoice._id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save invoice");
    } finally {
      setSaving(false);
    }
  }

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(pickerSearch.toLowerCase()) ||
      p.sku.toLowerCase().includes(pickerSearch.toLowerCase()) ||
      p.category.toLowerCase().includes(pickerSearch.toLowerCase())
  );
  const filteredServices = services.filter(
    (s) =>
      s.name.toLowerCase().includes(pickerSearch.toLowerCase()) ||
      s.category.toLowerCase().includes(pickerSearch.toLowerCase())
  );

  if (loading) return <LoadingSpinner label="Preparing billing interface..." />;

  return (
    <form onSubmit={handleCreateInvoice} className="space-y-5">
      <PageHeader
        title="Create GST Bill"
        subtitle="Select customer, add products & services, apply discounts & multi-rate GST."
        actions={
          <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-brand-800">
            Next Invoice: <span className="font-mono">{nextInvoiceNumber}</span>
          </div>
        }
      />

      {/* Customer & Invoice Meta */}
      <div className="card grid grid-cols-1 gap-4 p-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <label className="label-text">Customer *</label>
          <div className="flex gap-2">
            <select
              required
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="input-field"
            >
              <option value="">-- Select Customer --</option>
              {customers.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.mobile}) — {c.customerId}
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              onClick={() => setCustModal(true)}
              title="Add New Customer"
            >
              <UserPlus className="h-4 w-4" />
            </Button>
          </div>
          {selectedCustomer && (
            <p className="mt-1 text-[11px] text-slate-500">
              {selectedCustomer.address} • {selectedCustomer.state}
              {selectedCustomer.gstNumber ? ` • GST: ${selectedCustomer.gstNumber}` : ""}
            </p>
          )}
        </div>

        <div className="lg:col-span-3">
          <label className="label-text">Invoice Date *</label>
          <input
            type="date"
            required
            value={invoiceDate}
            onChange={(e) => setInvoiceDate(e.target.value)}
            className="input-field"
          />
        </div>

        <div className="lg:col-span-4">
          <label className="label-text">GST Transaction Type</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTaxType("INTRA_STATE")}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                taxType === "INTRA_STATE"
                  ? "border-brand-600 bg-brand-50 text-brand-700"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              Intra-State (CGST+SGST)
            </button>
            <button
              type="button"
              onClick={() => setTaxType("INTER_STATE")}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                taxType === "INTER_STATE"
                  ? "border-brand-600 bg-brand-50 text-brand-700"
                  : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              Inter-State (IGST)
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Item Picker + Bill Items Table */}
        <div className="space-y-5 xl:col-span-8">
          {/* Quick Catalog Picker */}
          <div className="card p-4">
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setPickerTab("product")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    pickerTab === "product"
                      ? "bg-white text-navy-900 shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  <Package className="h-3.5 w-3.5" />
                  Products ({products.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPickerTab("service")}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    pickerTab === "service"
                      ? "bg-white text-navy-900 shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  <Wrench className="h-3.5 w-3.5" />
                  Services ({services.length})
                </button>
              </div>
              <input
                type="text"
                placeholder={`Filter ${pickerTab}s...`}
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                className="input-field sm:w-60"
              />
            </div>

            <div className="grid max-h-52 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 scrollbar-thin">
              {pickerTab === "product"
                ? filteredProducts.map((p) => (
                    <button
                      type="button"
                      key={p._id}
                      onClick={() => addProduct(p)}
                      disabled={p.stockQuantity <= 0}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left transition hover:border-brand-400 hover:bg-blue-50/50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-navy-900">
                          {p.name}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {p.category} • GST {p.gstPercentage}% • Stock:{" "}
                          <span
                            className={
                              p.stockQuantity <= p.lowStockThreshold
                                ? "font-bold text-rose-600"
                                : "font-semibold text-emerald-600"
                            }
                          >
                            {p.stockQuantity}
                          </span>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-xs font-bold text-brand-700 tabular-nums">
                          {formatINR(p.sellingPrice)}
                        </div>
                        <div className="inline-flex items-center gap-0.5 text-[10px] text-brand-600">
                          <Plus className="h-3 w-3" /> Add
                        </div>
                      </div>
                    </button>
                  ))
                : filteredServices.map((s) => (
                    <button
                      type="button"
                      key={s._id}
                      onClick={() => addService(s)}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left transition hover:border-brand-400 hover:bg-blue-50/50"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-navy-900">
                          {s.name}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {s.category} • GST {s.gstPercentage}%
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-xs font-bold text-brand-700 tabular-nums">
                          {formatINR(s.rate)}
                        </div>
                        <div className="inline-flex items-center gap-0.5 text-[10px] text-brand-600">
                          <Plus className="h-3 w-3" /> Add
                        </div>
                      </div>
                    </button>
                  ))}
            </div>
          </div>

          {/* Selected Line Items */}
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3">
              <h2 className="text-sm font-bold text-navy-900">
                Bill Items ({items.length})
              </h2>
            </div>

            {items.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Click any product or service above to add it to this bill.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] text-xs">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="table-header-cell">Item</th>
                      <th className="table-header-cell w-20 text-center">Qty</th>
                      <th className="table-header-cell w-28 text-right">Rate (₹)</th>
                      <th className="table-header-cell w-36 text-right">Discount</th>
                      <th className="table-header-cell w-24 text-center">GST %</th>
                      <th className="table-header-cell w-28 text-right">Line Total</th>
                      <th className="table-header-cell w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item, idx) => {
                      const calcItem = calc.items[idx];
                      return (
                        <tr key={item.localId}>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-navy-900">{item.name}</div>
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                              <Badge
                                tone={item.itemType === "product" ? "blue" : "indigo"}
                                className="px-1.5 py-0 text-[9px]"
                              >
                                {item.itemType}
                              </Badge>
                              {item.hsnSac && <span>{item.hsnSac}</span>}
                              {item.maxStock !== undefined && (
                                <span className="text-slate-500">Max: {item.maxStock}</span>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-2.5">
                            <input
                              type="number"
                              min="1"
                              max={item.maxStock}
                              value={item.quantity}
                              onChange={(e) =>
                                updateItem(item.localId, {
                                  quantity: Math.max(1, Number(e.target.value || 1)),
                                })
                              }
                              className="input-field px-2 py-1 text-center text-xs tabular-nums"
                            />
                          </td>
                          <td className="px-2 py-2.5">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.rate}
                              onChange={(e) =>
                                updateItem(item.localId, {
                                  rate: Math.max(0, Number(e.target.value || 0)),
                                })
                              }
                              className="input-field px-2 py-1 text-right text-xs tabular-nums"
                            />
                          </td>
                          <td className="px-2 py-2.5">
                            <div className="flex gap-1">
                              <select
                                value={item.discountType}
                                onChange={(e) =>
                                  updateItem(item.localId, {
                                    discountType: e.target.value as DiscountType,
                                  })
                                }
                                className="rounded-lg border border-slate-300 bg-white px-1 text-[11px]"
                              >
                                <option value="AMOUNT">₹</option>
                                <option value="PERCENT">%</option>
                              </select>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.discountValue}
                                onChange={(e) =>
                                  updateItem(item.localId, {
                                    discountValue: Math.max(0, Number(e.target.value || 0)),
                                  })
                                }
                                className="input-field px-2 py-1 text-right text-xs tabular-nums"
                              />
                            </div>
                          </td>
                          <td className="px-2 py-2.5">
                            <select
                              value={item.gstPercentage}
                              onChange={(e) =>
                                updateItem(item.localId, {
                                  gstPercentage: Number(e.target.value),
                                })
                              }
                              className="input-field px-1.5 py-1 text-center text-xs"
                            >
                              {GST_RATES.map((r) => (
                                <option key={r} value={r}>
                                  {r}%
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-navy-900 tabular-nums">
                            <div>{formatINR(calcItem?.lineTotal ?? 0)}</div>
                            <div className="text-[10px] font-normal text-slate-400">
                              GST: {formatINR(calcItem?.gstAmount ?? 0)}
                            </div>
                          </td>
                          <td className="px-2 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => removeItem(item.localId)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card p-4">
            <label className="label-text">Invoice Notes (Optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-field"
              placeholder="Warranty info, installation site remarks, delivery note..."
            />
          </div>
        </div>

        {/* Right: Calculation Summary & Payment */}
        <div className="space-y-4 xl:col-span-4">
          <div className="card sticky top-20 p-5 space-y-4">
            <h2 className="text-base font-bold text-navy-900">Invoice Summary</h2>

            {/* Bill-level Discount */}
            <div className="rounded-lg bg-slate-50 p-3">
              <label className="label-text">Additional Bill-Level Discount</label>
              <div className="flex gap-2">
                <select
                  value={billDiscountType}
                  onChange={(e) => setBillDiscountType(e.target.value as DiscountType)}
                  className="input-field w-24"
                >
                  <option value="AMOUNT">₹ Flat</option>
                  <option value="PERCENT">% Off</option>
                </select>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={billDiscountValue}
                  onChange={(e) => setBillDiscountValue(Math.max(0, Number(e.target.value || 0)))}
                  className="input-field tabular-nums"
                  placeholder="0"
                />
              </div>
            </div>

            {/* Breakdown */}
            <div className="space-y-2 border-y border-slate-100 py-3 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-semibold tabular-nums">{formatINR(calc.subtotal)}</span>
              </div>
              {calc.itemDiscountTotal > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Item Discounts</span>
                  <span className="tabular-nums">− {formatINR(calc.itemDiscountTotal)}</span>
                </div>
              )}
              {calc.billDiscountAmount > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Bill Discount</span>
                  <span className="tabular-nums">− {formatINR(calc.billDiscountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-medium">
                <span className="text-slate-600">Taxable Amount</span>
                <span className="tabular-nums">{formatINR(calc.taxableAmount)}</span>
              </div>
              {taxType === "INTRA_STATE" ? (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>CGST Total</span>
                    <span className="tabular-nums">{formatINR(calc.cgstTotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>SGST Total</span>
                    <span className="tabular-nums">{formatINR(calc.sgstTotal)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-slate-600">
                  <span>IGST Total</span>
                  <span className="tabular-nums">{formatINR(calc.igstTotal)}</span>
                </div>
              )}
              <label className="flex cursor-pointer items-center justify-between text-slate-500">
                <span className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={enableRoundOff}
                    onChange={(e) => setEnableRoundOff(e.target.checked)}
                    className="rounded border-slate-300 text-brand-600"
                  />
                  Round Off
                </span>
                <span className="tabular-nums">
                  {calc.roundOff > 0 ? "+" : ""}
                  {formatINR(calc.roundOff)}
                </span>
              </label>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-navy-900 px-4 py-3 text-white">
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                Grand Total
              </span>
              <span className="text-xl font-extrabold tabular-nums">
                {formatINR(calc.grandTotal)}
              </span>
            </div>

            {/* Payment Input */}
            <div className="space-y-3 rounded-lg border border-slate-200 p-3.5">
              <div className="flex items-center justify-between">
                <label className="label-text mb-0">Paid Amount (₹)</label>
                <button
                  type="button"
                  onClick={() => setPaidAmount(String(calc.grandTotal))}
                  className="text-[11px] font-semibold text-brand-600 hover:underline"
                >
                  Mark Full Paid
                </button>
              </div>
              <input
                type="number"
                min="0"
                step="0.01"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="input-field font-bold tabular-nums"
                placeholder="0.00"
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label-text">Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="input-field"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label-text">Ref No.</label>
                  <input
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    className="input-field"
                    placeholder="UTR / Slip"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                <span className="flex items-center gap-1.5 font-medium text-slate-600">
                  {paymentSummary.balanceAmount === 0 ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-amber-500" />
                  )}
                  Balance Due
                </span>
                <span
                  className={`font-bold tabular-nums ${
                    paymentSummary.balanceAmount > 0 ? "text-rose-600" : "text-emerald-600"
                  }`}
                >
                  {formatINR(paymentSummary.balanceAmount)}
                </span>
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              loading={saving}
              disabled={items.length === 0 || !customerId}
              className="w-full"
            >
              <Save className="h-4 w-4" />
              Save &amp; Generate A4 Invoice
            </Button>
          </div>
        </div>
      </div>

      {/* Quick Add Customer Modal */}
      <Modal
        open={custModal}
        onClose={() => setCustModal(false)}
        title="Quick Add Customer"
        size="sm"
      >
        <form onSubmit={handleQuickAddCustomer} className="space-y-3">
          <div>
            <label className="label-text">Customer Name *</label>
            <input
              required
              value={newCust.name}
              onChange={(e) => setNewCust({ ...newCust, name: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Mobile Number *</label>
            <input
              required
              value={newCust.mobile}
              onChange={(e) => setNewCust({ ...newCust, mobile: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Address *</label>
            <textarea
              required
              rows={2}
              value={newCust.address}
              onChange={(e) => setNewCust({ ...newCust, address: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label-text">State</label>
              <select
                value={newCust.state}
                onChange={(e) => setNewCust({ ...newCust, state: e.target.value })}
                className="input-field"
              >
                {INDIAN_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">GSTIN</label>
              <input
                value={newCust.gstNumber}
                onChange={(e) => setNewCust({ ...newCust, gstNumber: e.target.value })}
                className="input-field uppercase"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCustModal(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={addingCust}>
              Add &amp; Select
            </Button>
          </div>
        </form>
      </Modal>
    </form>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<LoadingSpinner label="Loading billing..." />}>
      <CreateBillContent />
    </Suspense>
  );
}

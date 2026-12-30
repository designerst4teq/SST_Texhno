"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Download,
  ArrowRightCircle,
  Trash2,
  CheckCircle2,
  FileSpreadsheet,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  LoadingSpinner,
  Modal,
  PageHeader,
  getQuotationBadgeTone,
} from "@/components/ui";
import {
  GST_RATES,
  QUOTATION_STATUSES,
  type DiscountType,
  type QuotationStatus,
  type TaxType,
} from "@/lib/constants";
import { calculateDocumentTotals } from "@/lib/calculations";
import { generateQuotationPDF } from "@/lib/pdf-generator";
import { formatDate, formatDateInput, formatINR } from "@/lib/format";
import type {
  BusinessSettingsDTO,
  CustomerDTO,
  ProductDTO,
  QuotationDTO,
  ServiceDTO,
} from "@/types";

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
}

export default function QuotationsPage() {
  const router = useRouter();
  const [quotations, setQuotations] = useState<QuotationDTO[]>([]);
  const [customers, setCustomers] = useState<CustomerDTO[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [services, setServices] = useState<ServiceDTO[]>([]);
  const [settings, setSettings] = useState<BusinessSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [createOpen, setCreateOpen] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [quotationDate, setQuotationDate] = useState(formatDateInput(new Date()));
  const [validUntil, setValidUntil] = useState("");
  const [taxType, setTaxType] = useState<TaxType>("INTRA_STATE");
  const [billDiscountType, setBillDiscountType] = useState<DiscountType>("AMOUNT");
  const [billDiscountValue, setBillDiscountValue] = useState(0);
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<DraftItem[]>([]);
  const [saving, setSaving] = useState(false);

  const [convertTarget, setConvertTarget] = useState<QuotationDTO | null>(null);
  const [converting, setConverting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<QuotationDTO | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "All") params.set("status", statusFilter);

      const [qRes, cRes, pRes, sRes, setRes] = await Promise.all([
        fetch(`/api/quotations?${params.toString()}`),
        fetch("/api/customers"),
        fetch("/api/products"),
        fetch("/api/services"),
        fetch("/api/settings"),
      ]);
      const [qJson, cJson, pJson, sJson, setJson] = await Promise.all([
        qRes.json(),
        cRes.json(),
        pRes.json(),
        sRes.json(),
        setRes.json(),
      ]);
      setQuotations(qJson.quotations || []);
      setCustomers(cJson.customers || []);
      setProducts(pJson.products || []);
      setServices(sJson.services || []);
      setSettings(setJson.settings || null);
    } catch {
      toast.error("Failed to load quotations");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const t = setTimeout(loadAll, 200);
    return () => clearTimeout(t);
  }, [loadAll]);

  const calc = useMemo(
    () =>
      calculateDocumentTotals(items, {
        taxType,
        billDiscountType,
        billDiscountValue,
        enableRoundOff: true,
      }),
    [items, taxType, billDiscountType, billDiscountValue]
  );

  function addCatalogItem(type: "product" | "service", id: string) {
    if (!id) return;
    if (type === "product") {
      const p = products.find((x) => x._id === id);
      if (!p) return;
      setItems((prev) => [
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
        },
      ]);
    } else {
      const s = services.find((x) => x._id === id);
      if (!s) return;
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
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId) return toast.error("Select a customer");
    if (items.length === 0) return toast.error("Add at least one item");
    setSaving(true);
    try {
      const res = await fetch("/api/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          quotationDate,
          validUntil,
          taxType,
          billDiscountType,
          billDiscountValue,
          enableRoundOff: true,
          status: "Draft",
          notes,
          items,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(`Quotation ${json.quotation.quotationNumber} created!`);
      setCreateOpen(false);
      setItems([]);
      setNotes("");
      setBillDiscountValue(0);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save quotation");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(q: QuotationDTO, status: QuotationStatus) {
    try {
      const res = await fetch(`/api/quotations/${q._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(`Marked ${q.quotationNumber} as ${status}`);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Status update failed");
    }
  }

  async function handleConvert() {
    if (!convertTarget) return;
    setConverting(true);
    try {
      const res = await fetch(`/api/quotations/${convertTarget._id}/convert`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(`Converted to Invoice ${json.invoice.invoiceNumber}!`);
      setConvertTarget(null);
      router.push(`/invoices/${json.invoice._id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Conversion failed");
    } finally {
      setConverting(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/quotations/${deleteTarget._id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success("Quotation deleted");
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quotation Management"
        subtitle="Create GST estimates, download quotation PDFs, and convert approved quotes to invoices."
        actions={
          <Button
            onClick={() => {
              setItems([]);
              setCustomerId("");
              setValidUntil("");
              setNotes("");
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Quotation
          </Button>
        }
      />

      <div className="card p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              placeholder="Search quotation # or customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field sm:w-48"
          >
            <option value="All">All Statuses</option>
            {QUOTATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading quotations..." />
        ) : quotations.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<FileSpreadsheet className="h-6 w-6" />}
              title="No quotations found"
              description="Prepare customer estimates for CCTV, automation, or interior projects."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-header-cell">Quotation #</th>
                  <th className="table-header-cell">Date</th>
                  <th className="table-header-cell">Customer</th>
                  <th className="table-header-cell text-center">Items</th>
                  <th className="table-header-cell text-right">Total Estimate</th>
                  <th className="table-header-cell">Status</th>
                  <th className="table-header-cell text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quotations.map((q) => (
                  <tr key={q._id} className="hover:bg-slate-50/70">
                    <td className="table-body-cell font-mono text-xs font-bold text-brand-700">
                      {q.quotationNumber}
                      {q.convertedInvoice && (
                        <Link
                          href={`/invoices/${q.convertedInvoice}`}
                          className="block text-[10px] font-sans font-semibold text-indigo-600 hover:underline"
                        >
                          → {q.convertedInvoiceNumber}
                        </Link>
                      )}
                    </td>
                    <td className="table-body-cell whitespace-nowrap text-xs text-slate-500">
                      <div>{formatDate(q.quotationDate)}</div>
                      {q.validUntil && (
                        <div className="text-[10px] text-slate-400">
                          Valid: {formatDate(q.validUntil)}
                        </div>
                      )}
                    </td>
                    <td className="table-body-cell">
                      <div className="font-semibold text-navy-900">
                        {q.customerSnapshot.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {q.customerSnapshot.mobile}
                      </div>
                    </td>
                    <td className="table-body-cell text-center text-xs">{q.items.length}</td>
                    <td className="table-body-cell text-right font-bold text-navy-900 tabular-nums">
                      {formatINR(q.grandTotal)}
                    </td>
                    <td className="table-body-cell">
                      <Badge tone={getQuotationBadgeTone(q.status)}>{q.status}</Badge>
                    </td>
                    <td className="table-body-cell">
                      <div className="flex items-center justify-end gap-1">
                        {q.status !== "Converted" && q.status !== "Approved" && (
                          <button
                            onClick={() => updateStatus(q, "Approved")}
                            title="Approve Quotation"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-600"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                        )}
                        {q.status !== "Converted" && q.status !== "Rejected" && (
                          <button
                            onClick={() => setConvertTarget(q)}
                            title="Convert to Invoice"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                          >
                            <ArrowRightCircle className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => {
                            if (!settings) return;
                            generateQuotationPDF(q, settings);
                            toast.success("Quotation PDF downloaded!");
                          }}
                          title="Download PDF"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-brand-600"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        {q.status !== "Converted" && (
                          <button
                            onClick={() => setDeleteTarget(q)}
                            title="Delete"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Quotation Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Quotation"
        subtitle="Add products and services to generate a professional GST quotation."
        size="xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="label-text">Customer *</label>
              <select
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="input-field"
              >
                <option value="">-- Select Customer --</option>
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.mobile})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Date</label>
              <input
                type="date"
                value={quotationDate}
                onChange={(e) => setQuotationDate(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Valid Until</label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-3">
            <div>
              <label className="label-text">Add Product</label>
              <select
                value=""
                onChange={(e) => addCatalogItem("product", e.target.value)}
                className="input-field"
              >
                <option value="">+ Choose product...</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} — {formatINR(p.sellingPrice)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Add Service</label>
              <select
                value=""
                onChange={(e) => addCatalogItem("service", e.target.value)}
                className="input-field"
              >
                <option value="">+ Choose service...</option>
                {services.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} — {formatINR(s.rate)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">GST Type</label>
              <select
                value={taxType}
                onChange={(e) => setTaxType(e.target.value as TaxType)}
                className="input-field"
              >
                <option value="INTRA_STATE">CGST + SGST</option>
                <option value="INTER_STATE">IGST</option>
              </select>
            </div>
          </div>

          {items.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="table-header-cell">Item</th>
                    <th className="table-header-cell w-16 text-center">Qty</th>
                    <th className="table-header-cell w-24 text-right">Rate</th>
                    <th className="table-header-cell w-20 text-center">GST %</th>
                    <th className="table-header-cell w-24 text-right">Total</th>
                    <th className="table-header-cell w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <tr key={item.localId}>
                      <td className="px-3 py-2 font-medium text-navy-900">{item.name}</td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x) =>
                                x.localId === item.localId
                                  ? { ...x, quantity: Math.max(1, Number(e.target.value || 1)) }
                                  : x
                              )
                            )
                          }
                          className="input-field px-1.5 py-1 text-center text-xs"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min="0"
                          value={item.rate}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x) =>
                                x.localId === item.localId
                                  ? { ...x, rate: Math.max(0, Number(e.target.value || 0)) }
                                  : x
                              )
                            )
                          }
                          className="input-field px-1.5 py-1 text-right text-xs"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <select
                          value={item.gstPercentage}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x) =>
                                x.localId === item.localId
                                  ? { ...x, gstPercentage: Number(e.target.value) }
                                  : x
                              )
                            )
                          }
                          className="input-field px-1 py-1 text-xs"
                        >
                          {GST_RATES.map((r) => (
                            <option key={r} value={r}>
                              {r}%
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums">
                        {formatINR(calc.items[idx]?.lineTotal ?? 0)}
                      </td>
                      <td className="px-1 py-2">
                        <button
                          type="button"
                          onClick={() =>
                            setItems((prev) => prev.filter((x) => x.localId !== item.localId))
                          }
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Bill Discount</label>
              <div className="flex gap-2">
                <select
                  value={billDiscountType}
                  onChange={(e) => setBillDiscountType(e.target.value as DiscountType)}
                  className="input-field w-24"
                >
                  <option value="AMOUNT">₹</option>
                  <option value="PERCENT">%</option>
                </select>
                <input
                  type="number"
                  min="0"
                  value={billDiscountValue}
                  onChange={(e) => setBillDiscountValue(Math.max(0, Number(e.target.value || 0)))}
                  className="input-field tabular-nums"
                />
              </div>
              <label className="label-text mt-3">Notes / Terms</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="input-field"
              />
            </div>

            <div className="flex flex-col justify-between rounded-xl bg-navy-900 p-4 text-white">
              <div className="space-y-1 text-xs text-slate-300">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatINR(calc.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span>− {formatINR(calc.totalDiscount)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Total GST</span>
                  <span>{formatINR(calc.gstTotal)}</span>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-2.5 text-lg font-bold">
                <span>Estimate Total</span>
                <span className="tabular-nums">{formatINR(calc.grandTotal)}</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Quotation
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        onConfirm={handleConvert}
        title="Convert Quotation to Invoice"
        message={`Convert ${convertTarget?.quotationNumber} (${formatINR(
          convertTarget?.grandTotal
        )}) into a live GST Invoice? Product stock will be verified and deducted atomically.`}
        confirmText="Convert to Invoice"
        variant="primary"
        loading={converting}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Quotation"
        message={`Delete quotation ${deleteTarget?.quotationNumber}?`}
        confirmText="Delete"
      />
    </div>
  );
}

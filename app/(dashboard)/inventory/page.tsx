"use client";

import React, { useEffect, useState, useCallback } from "react";
import { AlertTriangle, ArrowUpDown, Boxes, History } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, LoadingSpinner, Modal, PageHeader } from "@/components/ui";
import { formatDate, formatINR } from "@/lib/format";
import type { ProductDTO, StockMovementDTO } from "@/types";

export default function InventoryPage() {
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [movements, setMovements] = useState<StockMovementDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"stock" | "history">("stock");
  const [lowOnly, setLowOnly] = useState(false);

  const [adjustTarget, setAdjustTarget] = useState<ProductDTO | null>(null);
  const [form, setForm] = useState({
    type: "IN" as "IN" | "OUT" | "ADJUSTMENT" | "RETURN",
    quantity: "1",
    reason: "",
    referenceNumber: "",
  });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, mRes] = await Promise.all([
        fetch("/api/products"),
        fetch("/api/stock-movements"),
      ]);
      const [pJson, mJson] = await Promise.all([pRes.json(), mRes.json()]);
      setProducts(pJson.products || []);
      setMovements(mJson.movements || []);
    } catch {
      toast.error("Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/products/${adjustTarget._id}/stock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success("Stock updated & logged!");
      setAdjustTarget(null);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  }

  const lowStockItems = products.filter((p) => p.stockQuantity <= p.lowStockThreshold);
  const totalUnits = products.reduce((s, p) => s + p.stockQuantity, 0);
  const inventoryValue = products.reduce((s, p) => s + p.stockQuantity * p.purchasePrice, 0);
  const displayedProducts = lowOnly ? lowStockItems : products;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory Management"
        subtitle="Track live stock levels, low-stock alerts, and every stock movement."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Products / Units
          </div>
          <div className="mt-1 text-xl font-bold text-navy-900 tabular-nums">
            {products.length} SKUs / {totalUnits} units
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Stock Valuation (Cost)
          </div>
          <div className="mt-1 text-xl font-bold text-brand-700 tabular-nums">
            {formatINR(inventoryValue)}
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Low Stock Items
              </div>
              <div className="mt-1 text-xl font-bold text-rose-600 tabular-nums">
                {lowStockItems.length}
              </div>
            </div>
            <AlertTriangle className="h-6 w-6 text-rose-500" />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            onClick={() => setTab("stock")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === "stock" ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Boxes className="h-4 w-4" />
            Current Stock
          </button>
          <button
            onClick={() => setTab("history")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === "history" ? "bg-navy-900 text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <History className="h-4 w-4" />
            Movement History ({movements.length})
          </button>
        </div>

        {tab === "stock" && (
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={lowOnly}
              onChange={(e) => setLowOnly(e.target.checked)}
              className="rounded border-slate-300 text-rose-600"
            />
            Show Low Stock Only ({lowStockItems.length})
          </label>
        )}
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading inventory..." />
        ) : tab === "stock" ? (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-header-cell">SKU</th>
                  <th className="table-header-cell">Product</th>
                  <th className="table-header-cell">Category</th>
                  <th className="table-header-cell text-center">Available Stock</th>
                  <th className="table-header-cell text-center">Alert Threshold</th>
                  <th className="table-header-cell text-right">Stock Value</th>
                  <th className="table-header-cell text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedProducts.map((p) => {
                  const isLow = p.stockQuantity <= p.lowStockThreshold;
                  return (
                    <tr key={p._id} className="hover:bg-slate-50/70">
                      <td className="table-body-cell font-mono text-xs font-semibold text-slate-600">
                        {p.sku}
                      </td>
                      <td className="table-body-cell font-semibold text-navy-900">{p.name}</td>
                      <td className="table-body-cell">
                        <Badge tone="blue">{p.category}</Badge>
                      </td>
                      <td className="table-body-cell text-center">
                        <Badge tone={p.stockQuantity === 0 ? "rose" : isLow ? "amber" : "emerald"}>
                          {p.stockQuantity} {p.unit}
                        </Badge>
                      </td>
                      <td className="table-body-cell text-center text-xs text-slate-500">
                        ≤ {p.lowStockThreshold}
                      </td>
                      <td className="table-body-cell text-right font-semibold tabular-nums">
                        {formatINR(p.stockQuantity * p.purchasePrice)}
                      </td>
                      <td className="table-body-cell text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setAdjustTarget(p);
                            setForm({ type: "IN", quantity: "1", reason: "", referenceNumber: "" });
                          }}
                        >
                          <ArrowUpDown className="h-3.5 w-3.5" />
                          Adjust
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-header-cell">Date &amp; Time</th>
                  <th className="table-header-cell">Product</th>
                  <th className="table-header-cell">Type</th>
                  <th className="table-header-cell text-center">Change</th>
                  <th className="table-header-cell text-center">Stock</th>
                  <th className="table-header-cell">Reference</th>
                  <th className="table-header-cell">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-slate-400">
                      No stock movements recorded yet.
                    </td>
                  </tr>
                ) : (
                  movements.map((m) => {
                    const isPositive = m.newStock >= m.previousStock;
                    return (
                      <tr key={m._id} className="hover:bg-slate-50/70">
                        <td className="table-body-cell whitespace-nowrap text-xs text-slate-500">
                          {formatDate(m.createdAt, "dd MMM yyyy, hh:mm a")}
                        </td>
                        <td className="table-body-cell">
                          <div className="font-semibold text-navy-900">{m.productName}</div>
                          <div className="font-mono text-[10px] text-slate-400">{m.sku}</div>
                        </td>
                        <td className="table-body-cell">
                          <Badge
                            tone={
                              m.type === "IN" || m.type === "RETURN" || m.type === "CANCEL_INVOICE"
                                ? "emerald"
                                : m.type === "INVOICE"
                                ? "blue"
                                : "amber"
                            }
                          >
                            {m.type}
                          </Badge>
                        </td>
                        <td
                          className={`table-body-cell text-center font-bold tabular-nums ${
                            isPositive ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {isPositive ? "+" : "−"}
                          {m.quantity}
                        </td>
                        <td className="table-body-cell text-center text-xs tabular-nums text-slate-600">
                          {m.previousStock} → <strong className="text-navy-900">{m.newStock}</strong>
                        </td>
                        <td className="table-body-cell font-mono text-xs text-slate-500">
                          {m.referenceNumber || m.referenceType || "—"}
                        </td>
                        <td className="table-body-cell text-xs text-slate-600">{m.reason}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Adjust Inventory Stock"
        subtitle={
          adjustTarget
            ? `${adjustTarget.name} • Current: ${adjustTarget.stockQuantity} ${adjustTarget.unit}`
            : ""
        }
        size="sm"
      >
        <form onSubmit={handleAdjust} className="space-y-4">
          <div>
            <label className="label-text">Movement Type</label>
            <select
              value={form.type}
              onChange={(e) =>
                setForm({
                  ...form,
                  type: e.target.value as "IN" | "OUT" | "ADJUSTMENT" | "RETURN",
                })
              }
              className="input-field"
            >
              <option value="IN">Stock In (+)</option>
              <option value="RETURN">Return (+)</option>
              <option value="OUT">Stock Out (−)</option>
              <option value="ADJUSTMENT">Exact Count (=)</option>
            </select>
          </div>
          <div>
            <label className="label-text">Quantity</label>
            <input
              type="number"
              min="1"
              required
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Reason *</label>
            <input
              required
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              className="input-field"
              placeholder="Purchase bill, damage, recount..."
            />
          </div>
          <div>
            <label className="label-text">Reference No.</label>
            <input
              value={form.referenceNumber}
              onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAdjustTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Update Stock
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

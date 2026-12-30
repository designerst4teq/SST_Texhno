"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Package,
  Wrench,
  AlertTriangle,
  ArrowUpDown,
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
} from "@/components/ui";
import {
  GST_RATES,
  PRODUCT_CATEGORIES,
  SERVICE_CATEGORIES,
} from "@/lib/constants";
import { formatINR } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProductDTO, ServiceDTO } from "@/types";

const emptyProduct = {
  name: "",
  category: PRODUCT_CATEGORIES[0] as string,
  sku: "",
  hsnCode: "8525",
  purchasePrice: "",
  sellingPrice: "",
  stockQuantity: "0",
  lowStockThreshold: "5",
  unit: "Nos",
  gstPercentage: "18",
  description: "",
};

const emptyService = {
  name: "",
  category: SERVICE_CATEGORIES[0] as string,
  sacCode: "9987",
  rate: "",
  gstPercentage: "18",
  description: "",
};

export default function CatalogPage() {
  const [tab, setTab] = useState<"products" | "services">("products");
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [services, setServices] = useState<ServiceDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<ProductDTO | null>(null);
  const [prodForm, setProdForm] = useState(emptyProduct);

  const [svcModalOpen, setSvcModalOpen] = useState(false);
  const [editingSvc, setEditingSvc] = useState<ServiceDTO | null>(null);
  const [svcForm, setSvcForm] = useState(emptyService);

  const [stockModal, setStockModal] = useState<ProductDTO | null>(null);
  const [stockForm, setStockForm] = useState({
    type: "IN" as "IN" | "OUT" | "ADJUSTMENT" | "RETURN",
    quantity: "1",
    reason: "",
    referenceNumber: "",
  });

  const [deleteTarget, setDeleteTarget] = useState<{
    type: "product" | "service";
    id: string;
    name: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const pParams = new URLSearchParams();
      if (tab === "products") {
        if (search.trim()) pParams.set("search", search.trim());
        if (categoryFilter !== "All") pParams.set("category", categoryFilter);
        if (lowStockOnly) pParams.set("lowStock", "true");
        const res = await fetch(`/api/products?${pParams.toString()}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error);
        setProducts(json.products || []);
      } else {
        if (search.trim()) pParams.set("search", search.trim());
        if (categoryFilter !== "All") pParams.set("category", categoryFilter);
        const res = await fetch(`/api/services?${pParams.toString()}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error);
        setServices(json.services || []);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load catalog");
    } finally {
      setLoading(false);
    }
  }, [tab, search, categoryFilter, lowStockOnly]);

  useEffect(() => {
    const t = setTimeout(loadData, 180);
    return () => clearTimeout(t);
  }, [loadData]);

  function switchTab(next: "products" | "services") {
    setTab(next);
    setSearch("");
    setCategoryFilter("All");
    setLowStockOnly(false);
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingProd ? `/api/products/${editingProd._id}` : "/api/products";
      const method = editingProd ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prodForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(editingProd ? "Product updated" : "Product added!");
      setProdModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function saveService(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingSvc ? `/api/services/${editingSvc._id}` : "/api/services";
      const method = editingSvc ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(svcForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(editingSvc ? "Service updated" : "Service added!");
      setSvcModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function saveStock(e: React.FormEvent) {
    e.preventDefault();
    if (!stockModal) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/products/${stockModal._id}/stock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(stockForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(`Stock updated for ${stockModal.name}`);
      setStockModal(null);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Stock update failed");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const endpoint =
        deleteTarget.type === "product"
          ? `/api/products/${deleteTarget.id}`
          : `/api/services/${deleteTarget.id}`;
      const res = await fetch(endpoint, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(`${deleteTarget.type === "product" ? "Product" : "Service"} deleted`);
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setSaving(false);
    }
  }

  const categories = tab === "products" ? PRODUCT_CATEGORIES : SERVICE_CATEGORIES;
  const lowStockCount = products.filter((p) => p.stockQuantity <= p.lowStockThreshold).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Product & Service Management"
        subtitle="Manage hardware products with stock & GST, plus installation and automation services."
        actions={
          tab === "products" ? (
            <Button
              onClick={() => {
                setEditingProd(null);
                setProdForm(emptyProduct);
                setProdModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Product
            </Button>
          ) : (
            <Button
              onClick={() => {
                setEditingSvc(null);
                setSvcForm(emptyService);
                setSvcModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Service
            </Button>
          )
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            onClick={() => switchTab("products")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition",
              tab === "products"
                ? "bg-navy-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-50"
            )}
          >
            <Package className="h-4 w-4" />
            Products
          </button>
          <button
            onClick={() => switchTab("services")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition",
              tab === "services"
                ? "bg-navy-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-50"
            )}
          >
            <Wrench className="h-4 w-4" />
            Services
          </button>
        </div>

        {tab === "products" && lowStockCount > 0 && (
          <button
            onClick={() => setLowStockOnly((v) => !v)}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition",
              lowStockOnly
                ? "border-rose-300 bg-rose-600 text-white"
                : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
            )}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {lowStockCount} Low Stock Alert(s)
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={
                tab === "products"
                  ? "Search by name, SKU or HSN..."
                  : "Search services or SAC code..."
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field pl-9"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="input-field sm:w-64"
          >
            <option value="All">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Data Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label={`Loading ${tab}...`} />
        ) : tab === "products" ? (
          products.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No products found"
                description="Add CCTV cameras, biometric devices, sensors or drones to your catalog."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="table-header-cell">Product</th>
                    <th className="table-header-cell">Category</th>
                    <th className="table-header-cell">SKU / HSN</th>
                    <th className="table-header-cell text-right">Purchase</th>
                    <th className="table-header-cell text-right">Selling Price</th>
                    <th className="table-header-cell text-center">GST %</th>
                    <th className="table-header-cell text-center">Stock</th>
                    <th className="table-header-cell text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => {
                    const isLow = p.stockQuantity <= p.lowStockThreshold;
                    return (
                      <tr key={p._id} className="hover:bg-slate-50/70">
                        <td className="table-body-cell">
                          <div className="font-semibold text-navy-900">{p.name}</div>
                          {p.description && (
                            <div className="max-w-[260px] truncate text-[11px] text-slate-400">
                              {p.description}
                            </div>
                          )}
                        </td>
                        <td className="table-body-cell">
                          <Badge tone="blue">{p.category}</Badge>
                        </td>
                        <td className="table-body-cell">
                          <div className="font-mono text-xs font-semibold text-slate-700">
                            {p.sku}
                          </div>
                          {p.hsnCode && (
                            <div className="text-[11px] text-slate-400">HSN: {p.hsnCode}</div>
                          )}
                        </td>
                        <td className="table-body-cell text-right text-xs text-slate-500 tabular-nums">
                          {formatINR(p.purchasePrice)}
                        </td>
                        <td className="table-body-cell text-right font-semibold text-navy-900 tabular-nums">
                          {formatINR(p.sellingPrice)}
                        </td>
                        <td className="table-body-cell text-center">
                          <Badge tone="slate">{p.gstPercentage}%</Badge>
                        </td>
                        <td className="table-body-cell text-center">
                          <Badge tone={p.stockQuantity === 0 ? "rose" : isLow ? "amber" : "emerald"}>
                            {p.stockQuantity} {p.unit}
                          </Badge>
                        </td>
                        <td className="table-body-cell">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => {
                                setStockModal(p);
                                setStockForm({
                                  type: "IN",
                                  quantity: "1",
                                  reason: "",
                                  referenceNumber: "",
                                });
                              }}
                              title="Update Stock"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-brand-600"
                            >
                              <ArrowUpDown className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => {
                                setEditingProd(p);
                                setProdForm({
                                  name: p.name,
                                  category: p.category,
                                  sku: p.sku,
                                  hsnCode: p.hsnCode || "",
                                  purchasePrice: String(p.purchasePrice),
                                  sellingPrice: String(p.sellingPrice),
                                  stockQuantity: String(p.stockQuantity),
                                  lowStockThreshold: String(p.lowStockThreshold),
                                  unit: p.unit || "Nos",
                                  gstPercentage: String(p.gstPercentage),
                                  description: p.description || "",
                                });
                                setProdModalOpen(true);
                              }}
                              title="Edit"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-600"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() =>
                                setDeleteTarget({ type: "product", id: p._id, name: p.name })
                              }
                              title="Delete"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : services.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No services found"
              description="Add installation, maintenance, automation, or interior work services."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-header-cell">Service Name</th>
                  <th className="table-header-cell">Category</th>
                  <th className="table-header-cell">SAC Code</th>
                  <th className="table-header-cell text-right">Standard Rate</th>
                  <th className="table-header-cell text-center">GST %</th>
                  <th className="table-header-cell">Description</th>
                  <th className="table-header-cell text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {services.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50/70">
                    <td className="table-body-cell font-semibold text-navy-900">{s.name}</td>
                    <td className="table-body-cell">
                      <Badge tone="indigo">{s.category}</Badge>
                    </td>
                    <td className="table-body-cell font-mono text-xs text-slate-500">
                      {s.sacCode || "—"}
                    </td>
                    <td className="table-body-cell text-right font-semibold text-navy-900 tabular-nums">
                      {formatINR(s.rate)}
                    </td>
                    <td className="table-body-cell text-center">
                      <Badge tone="slate">{s.gstPercentage}%</Badge>
                    </td>
                    <td className="table-body-cell max-w-[260px] truncate text-xs text-slate-500">
                      {s.description || "—"}
                    </td>
                    <td className="table-body-cell">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setEditingSvc(s);
                            setSvcForm({
                              name: s.name,
                              category: s.category,
                              sacCode: s.sacCode || "",
                              rate: String(s.rate),
                              gstPercentage: String(s.gstPercentage),
                              description: s.description || "",
                            });
                            setSvcModalOpen(true);
                          }}
                          title="Edit"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() =>
                            setDeleteTarget({ type: "service", id: s._id, name: s.name })
                          }
                          title="Delete"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Product Modal */}
      <Modal
        open={prodModalOpen}
        onClose={() => setProdModalOpen(false)}
        title={editingProd ? "Edit Product" : "Add New Product"}
        size="lg"
      >
        <form onSubmit={saveProduct} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Product Name *</label>
              <input
                required
                value={prodForm.name}
                onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                className="input-field"
                placeholder="e.g., Hikvision 2MP Dome CCTV"
              />
            </div>
            <div>
              <label className="label-text">Category *</label>
              <select
                value={prodForm.category}
                onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                className="input-field"
              >
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label-text">SKU *</label>
              <input
                required
                value={prodForm.sku}
                onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value.toUpperCase() })}
                className="input-field uppercase"
                placeholder="CCTV-HIK-2MP"
              />
            </div>
            <div>
              <label className="label-text">HSN Code</label>
              <input
                value={prodForm.hsnCode}
                onChange={(e) => setProdForm({ ...prodForm, hsnCode: e.target.value })}
                className="input-field"
                placeholder="8525"
              />
            </div>
            <div>
              <label className="label-text">Unit</label>
              <input
                value={prodForm.unit}
                onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })}
                className="input-field"
                placeholder="Nos / Set / Box"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="label-text">Purchase Price (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={prodForm.purchasePrice}
                onChange={(e) => setProdForm({ ...prodForm, purchasePrice: e.target.value })}
                className="input-field tabular-nums"
              />
            </div>
            <div>
              <label className="label-text">Selling Price (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={prodForm.sellingPrice}
                onChange={(e) => setProdForm({ ...prodForm, sellingPrice: e.target.value })}
                className="input-field tabular-nums"
              />
            </div>
            <div>
              <label className="label-text">Stock Qty</label>
              <input
                type="number"
                min="0"
                required
                value={prodForm.stockQuantity}
                onChange={(e) => setProdForm({ ...prodForm, stockQuantity: e.target.value })}
                className="input-field tabular-nums"
              />
            </div>
            <div>
              <label className="label-text">Low Stock Alert</label>
              <input
                type="number"
                min="0"
                required
                value={prodForm.lowStockThreshold}
                onChange={(e) => setProdForm({ ...prodForm, lowStockThreshold: e.target.value })}
                className="input-field tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label-text">GST Percentage *</label>
              <select
                value={prodForm.gstPercentage}
                onChange={(e) => setProdForm({ ...prodForm, gstPercentage: e.target.value })}
                className="input-field"
              >
                {GST_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}% GST
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label-text">Description</label>
              <input
                value={prodForm.description}
                onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                className="input-field"
                placeholder="Specs, warranty, brand details..."
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setProdModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingProd ? "Update Product" : "Save Product"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Service Modal */}
      <Modal
        open={svcModalOpen}
        onClose={() => setSvcModalOpen(false)}
        title={editingSvc ? "Edit Service" : "Add New Service"}
        size="md"
      >
        <form onSubmit={saveService} className="space-y-4">
          <div>
            <label className="label-text">Service Name *</label>
            <input
              required
              value={svcForm.name}
              onChange={(e) => setSvcForm({ ...svcForm, name: e.target.value })}
              className="input-field"
              placeholder="e.g., 4-Channel CCTV Installation"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Category *</label>
              <select
                value={svcForm.category}
                onChange={(e) => setSvcForm({ ...svcForm, category: e.target.value })}
                className="input-field"
              >
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">SAC Code</label>
              <input
                value={svcForm.sacCode}
                onChange={(e) => setSvcForm({ ...svcForm, sacCode: e.target.value })}
                className="input-field"
                placeholder="9987"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Standard Rate (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={svcForm.rate}
                onChange={(e) => setSvcForm({ ...svcForm, rate: e.target.value })}
                className="input-field tabular-nums"
              />
            </div>
            <div>
              <label className="label-text">GST Percentage *</label>
              <select
                value={svcForm.gstPercentage}
                onChange={(e) => setSvcForm({ ...svcForm, gstPercentage: e.target.value })}
                className="input-field"
              >
                {GST_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}% GST
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="label-text">Description</label>
            <textarea
              rows={3}
              value={svcForm.description}
              onChange={(e) => setSvcForm({ ...svcForm, description: e.target.value })}
              className="input-field"
              placeholder="Scope of work, inclusions..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setSvcModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editingSvc ? "Update Service" : "Save Service"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quick Stock Adjustment Modal */}
      <Modal
        open={Boolean(stockModal)}
        onClose={() => setStockModal(null)}
        title="Adjust Product Stock"
        subtitle={
          stockModal
            ? `${stockModal.name} (${stockModal.sku}) • Current Stock: ${stockModal.stockQuantity} ${stockModal.unit}`
            : ""
        }
        size="sm"
      >
        <form onSubmit={saveStock} className="space-y-4">
          <div>
            <label className="label-text">Movement Type</label>
            <select
              value={stockForm.type}
              onChange={(e) =>
                setStockForm({
                  ...stockForm,
                  type: e.target.value as "IN" | "OUT" | "ADJUSTMENT" | "RETURN",
                })
              }
              className="input-field"
            >
              <option value="IN">Stock In (Purchase / Restock)</option>
              <option value="RETURN">Customer Return (+ Stock)</option>
              <option value="OUT">Stock Out (Damaged / Used)</option>
              <option value="ADJUSTMENT">Set Exact Stock Quantity</option>
            </select>
          </div>
          <div>
            <label className="label-text">
              {stockForm.type === "ADJUSTMENT" ? "New Exact Quantity" : "Quantity"}
            </label>
            <input
              type="number"
              min="1"
              required
              value={stockForm.quantity}
              onChange={(e) => setStockForm({ ...stockForm, quantity: e.target.value })}
              className="input-field tabular-nums"
            />
          </div>
          <div>
            <label className="label-text">Reason *</label>
            <input
              required
              value={stockForm.reason}
              onChange={(e) => setStockForm({ ...stockForm, reason: e.target.value })}
              className="input-field"
              placeholder="e.g., Supplier purchase bill #45"
            />
          </div>
          <div>
            <label className="label-text">Reference No. (Optional)</label>
            <input
              value={stockForm.referenceNumber}
              onChange={(e) => setStockForm({ ...stockForm, referenceNumber: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setStockModal(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Update Stock
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title={`Delete ${deleteTarget?.type === "product" ? "Product" : "Service"}`}
        message={`Remove "${deleteTarget?.name}" from active catalog? Past invoices and stock logs will remain preserved.`}
        confirmText="Delete"
        loading={saving}
      />
    </div>
  );
}

"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  Phone,
  MapPin,
  FileText,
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
  getPaymentBadgeTone,
} from "@/components/ui";
import { INDIAN_STATES } from "@/lib/constants";
import { formatDate, formatINR } from "@/lib/format";
import type { CustomerDTO, InvoiceDTO } from "@/types";

interface CustomerWithStats extends CustomerDTO {
  billCount: number;
  totalSpent: number;
  pendingBalance: number;
}

const emptyForm = {
  name: "",
  mobile: "",
  email: "",
  address: "",
  gstNumber: "",
  state: "Tamil Nadu",
  notes: "",
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<CustomerWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerWithStats | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CustomerWithStats | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailCustomer, setDetailCustomer] = useState<CustomerDTO | null>(null);
  const [detailInvoices, setDetailInvoices] = useState<InvoiceDTO[]>([]);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/customers?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load customers");
      setCustomers(json.customers || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load customers");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadCustomers, 200);
    return () => clearTimeout(t);
  }, [loadCustomers]);

  function openAdd() {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(c: CustomerWithStats) {
    setEditing(c);
    setForm({
      name: c.name,
      mobile: c.mobile,
      email: c.email || "",
      address: c.address,
      gstNumber: c.gstNumber || "",
      state: c.state || "Tamil Nadu",
      notes: c.notes || "",
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/customers/${editing._id}` : "/api/customers";
      const method = editing ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save customer");
      toast.success(editing ? "Customer updated!" : "Customer added successfully!");
      setModalOpen(false);
      loadCustomers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/customers/${deleteTarget._id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Delete failed");
      toast.success("Customer deleted");
      setDeleteTarget(null);
      loadCustomers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  async function openDetails(c: CustomerWithStats) {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailCustomer(c);
    setDetailInvoices([]);
    try {
      const res = await fetch(`/api/customers/${c._id}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load details");
      setDetailCustomer(json.customer);
      setDetailInvoices(json.invoices || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load details");
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customer Management"
        subtitle="Manage customer profiles, contact details, and complete billing history."
        actions={
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" />
            Add Customer
          </Button>
        }
      />

      <div className="card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, mobile, ID or address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field pl-9"
            />
          </div>
          <div className="text-xs font-medium text-slate-500">
            Showing <strong className="text-navy-900">{customers.length}</strong> customer(s)
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading customers..." />
        ) : customers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No customers found"
              description="Add your first customer to start creating GST bills and quotations."
              action={
                <Button onClick={openAdd}>
                  <Plus className="h-4 w-4" />
                  Add Customer
                </Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-header-cell">Customer ID</th>
                  <th className="table-header-cell">Customer Name</th>
                  <th className="table-header-cell">Mobile</th>
                  <th className="table-header-cell">Address</th>
                  <th className="table-header-cell text-center">Bills</th>
                  <th className="table-header-cell text-right">Total Billed</th>
                  <th className="table-header-cell text-right">Pending</th>
                  <th className="table-header-cell">Created</th>
                  <th className="table-header-cell text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="table-body-cell font-mono text-xs font-semibold text-brand-700">
                      {c.customerId}
                    </td>
                    <td className="table-body-cell">
                      <div className="font-semibold text-navy-900">{c.name}</div>
                      {c.gstNumber && (
                        <div className="text-[11px] text-slate-400">GST: {c.gstNumber}</div>
                      )}
                    </td>
                    <td className="table-body-cell whitespace-nowrap text-xs font-medium text-slate-700">
                      {c.mobile}
                    </td>
                    <td className="table-body-cell max-w-[230px] truncate text-xs text-slate-500">
                      {c.address}
                    </td>
                    <td className="table-body-cell text-center">
                      <Badge tone="blue">{c.billCount}</Badge>
                    </td>
                    <td className="table-body-cell text-right font-semibold tabular-nums">
                      {formatINR(c.totalSpent)}
                    </td>
                    <td className="table-body-cell text-right tabular-nums">
                      {c.pendingBalance > 0 ? (
                        <span className="font-semibold text-rose-600">
                          {formatINR(c.pendingBalance)}
                        </span>
                      ) : (
                        <span className="text-emerald-600">₹0.00</span>
                      )}
                    </td>
                    <td className="table-body-cell whitespace-nowrap text-xs text-slate-500">
                      {formatDate(c.createdAt)}
                    </td>
                    <td className="table-body-cell">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openDetails(c)}
                          title="View Details & Billing History"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-brand-600"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEdit(c)}
                          title="Edit Customer"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(c)}
                          title="Delete Customer"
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

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Customer" : "Add New Customer"}
        subtitle={
          editing
            ? `Customer ID: ${editing.customerId}`
            : "Customer ID will be generated automatically."
        }
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Customer Name *</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-field"
                placeholder="e.g., Ramesh Kumar"
              />
            </div>
            <div>
              <label className="label-text">Mobile Number *</label>
              <input
                required
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                className="input-field"
                placeholder="e.g., 9876543210"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Email (Optional)</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-field"
                placeholder="customer@email.com"
              />
            </div>
            <div>
              <label className="label-text">State</label>
              <select
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="input-field"
              >
                {INDIAN_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label-text">Address *</label>
            <textarea
              required
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="input-field"
              placeholder="Street, Area, City, Pincode"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">GSTIN (Optional)</label>
              <input
                value={form.gstNumber}
                onChange={(e) => setForm({ ...form, gstNumber: e.target.value.toUpperCase() })}
                className="input-field uppercase"
                placeholder="33XXXXX0000X1Z5"
              />
            </div>
            <div>
              <label className="label-text">Notes (Optional)</label>
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="input-field"
                placeholder="Site info or preference"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Update Customer" : "Save Customer"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Customer Details & Billing History Modal */}
      <Modal
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detailCustomer?.name || "Customer Details"}
        subtitle={detailCustomer ? `Customer ID: ${detailCustomer.customerId}` : ""}
        size="xl"
      >
        {detailCustomer && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 text-brand-600" />
                <div className="text-xs">
                  <div className="text-slate-500">Mobile</div>
                  <div className="font-semibold text-navy-900">{detailCustomer.mobile}</div>
                  {detailCustomer.email && (
                    <div className="text-slate-500">{detailCustomer.email}</div>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-2.5 sm:col-span-2">
                <MapPin className="mt-0.5 h-4 w-4 text-brand-600" />
                <div className="text-xs">
                  <div className="text-slate-500">Address</div>
                  <div className="font-semibold text-navy-900">{detailCustomer.address}</div>
                  <div className="text-slate-500">
                    State: {detailCustomer.state || "Tamil Nadu"}
                    {detailCustomer.gstNumber ? ` • GSTIN: ${detailCustomer.gstNumber}` : ""}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-navy-900">
                  <FileText className="h-4 w-4 text-brand-600" />
                  Billing History ({detailInvoices.length})
                </h3>
                <Link href={`/billing?customerId=${detailCustomer._id}`}>
                  <Button size="sm">Create Bill</Button>
                </Link>
              </div>
              {detailLoading ? (
                <LoadingSpinner label="Loading billing history..." />
              ) : detailInvoices.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 py-8 text-center text-xs text-slate-500">
                  No invoices created for this customer yet.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="table-header-cell">Invoice #</th>
                        <th className="table-header-cell">Date</th>
                        <th className="table-header-cell text-right">Total</th>
                        <th className="table-header-cell text-right">Paid</th>
                        <th className="table-header-cell text-right">Balance</th>
                        <th className="table-header-cell">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detailInvoices.map((inv) => (
                        <tr key={inv._id} className="hover:bg-slate-50">
                          <td className="table-body-cell font-semibold text-brand-700">
                            <Link
                              href={`/invoices/${inv._id}`}
                              onClick={() => setDetailOpen(false)}
                              className="hover:underline"
                            >
                              {inv.invoiceNumber}
                            </Link>
                          </td>
                          <td className="table-body-cell text-xs text-slate-500">
                            {formatDate(inv.invoiceDate)}
                          </td>
                          <td className="table-body-cell text-right font-semibold tabular-nums">
                            {formatINR(inv.grandTotal)}
                          </td>
                          <td className="table-body-cell text-right text-emerald-700 tabular-nums">
                            {formatINR(inv.paidAmount)}
                          </td>
                          <td className="table-body-cell text-right text-rose-600 tabular-nums">
                            {formatINR(inv.balanceAmount)}
                          </td>
                          <td className="table-body-cell">
                            <Badge
                              tone={
                                inv.status === "Cancelled"
                                  ? "slate"
                                  : getPaymentBadgeTone(inv.paymentStatus)
                              }
                            >
                              {inv.status === "Cancelled" ? "Cancelled" : inv.paymentStatus}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Customer"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Customers with existing invoices cannot be deleted to preserve billing records.`}
        confirmText="Delete"
        loading={deleting}
      />
    </div>
  );
}

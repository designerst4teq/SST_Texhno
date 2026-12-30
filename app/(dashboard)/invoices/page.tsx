"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  Eye,
  IndianRupee,
  Download,
  Plus,
  Ban,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  LoadingSpinner,
  PageHeader,
  getPaymentBadgeTone,
} from "@/components/ui";
import { PaymentModal } from "@/components/invoices/PaymentModal";
import { generateInvoicePDF } from "@/lib/pdf-generator";
import { formatDate, formatINR } from "@/lib/format";
import type { BusinessSettingsDTO, InvoiceDTO } from "@/types";

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceDTO[]>([]);
  const [summary, setSummary] = useState({ totalAmount: 0, paidAmount: 0, balanceAmount: 0 });
  const [settings, setSettings] = useState<BusinessSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [includeCancelled, setIncludeCancelled] = useState(false);

  const [paymentTarget, setPaymentTarget] = useState<InvoiceDTO | null>(null);
  const [cancelTarget, setCancelTarget] = useState<InvoiceDTO | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "All") params.set("paymentStatus", statusFilter);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (includeCancelled) params.set("includeCancelled", "true");

      const res = await fetch(`/api/invoices?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setInvoices(json.invoices || []);
      setSummary(json.summary || { totalAmount: 0, paidAmount: 0, balanceAmount: 0 });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, from, to, includeCancelled]);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((j) => setSettings(j.settings))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(loadInvoices, 200);
    return () => clearTimeout(t);
  }, [loadInvoices]);

  async function handleCancelInvoice() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/invoices/${cancelTarget._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Cancelled" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(`Invoice ${cancelTarget.invoiceNumber} cancelled & product stock restored.`);
      setCancelTarget(null);
      loadInvoices();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cancel failed");
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Invoice & Payment Management"
        subtitle="Track invoices, record partial/full payments, print & download A4 GST PDFs."
        actions={
          <Link href="/billing">
            <Button>
              <Plus className="h-4 w-4" />
              Create Bill
            </Button>
          </Link>
        }
      />

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Billed
          </div>
          <div className="mt-1 text-xl font-bold text-navy-900 tabular-nums">
            {formatINR(summary.totalAmount)}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Collected
          </div>
          <div className="mt-1 text-xl font-bold text-emerald-600 tabular-nums">
            {formatINR(summary.paidAmount)}
          </div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Pending Balance
          </div>
          <div className="mt-1 text-xl font-bold text-rose-600 tabular-nums">
            {formatINR(summary.balanceAmount)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-4">
            <label className="label-text">Search</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                placeholder="Invoice #, customer name or mobile..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input-field pl-9"
              />
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="label-text">Payment Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field"
            >
              <option value="All">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Pending">Pending</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="label-text">From Date</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="md:col-span-2">
            <label className="label-text">To Date</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex items-center gap-3 md:col-span-2">
            <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={includeCancelled}
                onChange={(e) => setIncludeCancelled(e.target.checked)}
                className="rounded border-slate-300 text-brand-600"
              />
              Cancelled
            </label>
            {(from || to || search || statusFilter !== "All") && (
              <button
                onClick={() => {
                  setSearch("");
                  setStatusFilter("All");
                  setFrom("");
                  setTo("");
                }}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading invoices..." />
        ) : invoices.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No invoices found"
              description="Try adjusting filters or create a new GST bill."
              action={
                <Link href="/billing">
                  <Button>Create First Bill</Button>
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-header-cell">Invoice #</th>
                  <th className="table-header-cell">Date</th>
                  <th className="table-header-cell">Customer</th>
                  <th className="table-header-cell text-center">Items</th>
                  <th className="table-header-cell text-right">GST</th>
                  <th className="table-header-cell text-right">Grand Total</th>
                  <th className="table-header-cell text-right">Paid</th>
                  <th className="table-header-cell text-right">Balance</th>
                  <th className="table-header-cell">Status</th>
                  <th className="table-header-cell text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr
                    key={inv._id}
                    className={
                      inv.status === "Cancelled"
                        ? "bg-slate-50/80 opacity-65"
                        : "hover:bg-slate-50/70"
                    }
                  >
                    <td className="table-body-cell font-semibold text-brand-700">
                      <Link href={`/invoices/${inv._id}`} className="hover:underline">
                        {inv.invoiceNumber}
                      </Link>
                    </td>
                    <td className="table-body-cell whitespace-nowrap text-xs text-slate-500">
                      {formatDate(inv.invoiceDate)}
                    </td>
                    <td className="table-body-cell">
                      <div className="font-medium text-navy-900">
                        {inv.customerSnapshot.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {inv.customerSnapshot.mobile}
                      </div>
                    </td>
                    <td className="table-body-cell text-center text-xs text-slate-600">
                      {inv.items.length}
                    </td>
                    <td className="table-body-cell text-right text-xs text-slate-500 tabular-nums">
                      {formatINR(inv.gstTotal)}
                    </td>
                    <td className="table-body-cell text-right font-bold text-navy-900 tabular-nums">
                      {formatINR(inv.grandTotal)}
                    </td>
                    <td className="table-body-cell text-right text-emerald-700 tabular-nums">
                      {formatINR(inv.paidAmount)}
                    </td>
                    <td className="table-body-cell text-right font-semibold text-rose-600 tabular-nums">
                      {inv.balanceAmount > 0 ? formatINR(inv.balanceAmount) : "—"}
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
                    <td className="table-body-cell">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/invoices/${inv._id}`}
                          title="View & Print A4 Invoice"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-brand-600"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        {inv.status === "Active" && inv.balanceAmount > 0 && (
                          <button
                            onClick={() => setPaymentTarget(inv)}
                            title="Record Payment"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-600"
                          >
                            <IndianRupee className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => {
                            if (!settings) {
                              toast.error("Business settings not loaded yet");
                              return;
                            }
                            generateInvoicePDF(inv, settings);
                            toast.success("PDF downloaded!");
                          }}
                          title="Download PDF"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        {inv.status === "Active" && (
                          <button
                            onClick={() => setCancelTarget(inv)}
                            title="Cancel Invoice & Restore Stock"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Ban className="h-4 w-4" />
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

      <PaymentModal
        invoice={paymentTarget}
        open={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        onSuccess={loadInvoices}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelInvoice}
        title="Cancel Invoice"
        message={`Cancel invoice ${cancelTarget?.invoiceNumber}? All deducted product stock quantities will be restored to inventory automatically.`}
        confirmText="Cancel Invoice"
        loading={cancelling}
      />
    </div>
  );
}

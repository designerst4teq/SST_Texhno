"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Printer,
  Download,
  IndianRupee,
  Ban,
  CreditCard,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  ConfirmDialog,
  LoadingSpinner,
  getPaymentBadgeTone,
} from "@/components/ui";
import { A4InvoiceView } from "@/components/invoices/A4InvoiceView";
import { PaymentModal } from "@/components/invoices/PaymentModal";
import { generateInvoicePDF } from "@/lib/pdf-generator";
import { formatDate, formatINR } from "@/lib/format";
import type { BusinessSettingsDTO, InvoiceDTO, PaymentDTO } from "@/types";

export default function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [invoice, setInvoice] = useState<InvoiceDTO | null>(null);
  const [payments, setPayments] = useState<PaymentDTO[]>([]);
  const [settings, setSettings] = useState<BusinessSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [invRes, setRes] = await Promise.all([
        fetch(`/api/invoices/${id}`, { cache: "no-store" }),
        fetch("/api/settings"),
      ]);
      const [invJson, setJson] = await Promise.all([invRes.json(), setRes.json()]);
      if (!invRes.ok) throw new Error(invJson.error || "Invoice not found");
      setInvoice(invJson.invoice);
      setPayments(invJson.payments || []);
      setSettings(setJson.settings);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load invoice");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCancel() {
    if (!invoice) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/invoices/${invoice._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Cancelled" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success("Invoice cancelled and stock restored");
      setCancelOpen(false);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cancel failed");
    } finally {
      setCancelling(false);
    }
  }

  if (loading) return <LoadingSpinner label="Loading A4 invoice..." />;
  if (!invoice || !settings) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-rose-600">Invoice could not be loaded.</p>
        <Button variant="secondary" onClick={() => router.push("/invoices")}>
          <ArrowLeft className="h-4 w-4" />
          Back to Invoices
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Action Toolbar (hidden when printing!) */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/invoices"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-navy-900">{invoice.invoiceNumber}</h1>
              <Badge
                tone={
                  invoice.status === "Cancelled"
                    ? "slate"
                    : getPaymentBadgeTone(invoice.paymentStatus)
                }
              >
                {invoice.status === "Cancelled" ? "Cancelled" : invoice.paymentStatus}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              {invoice.customerSnapshot.name} • {formatDate(invoice.invoiceDate)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {invoice.status === "Active" && invoice.balanceAmount > 0 && (
            <Button variant="success" onClick={() => setPaymentOpen(true)}>
              <IndianRupee className="h-4 w-4" />
              Record Payment
            </Button>
          )}
          <Button variant="navy" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print A4
          </Button>
          <Button
            onClick={() => {
              generateInvoicePDF(invoice, settings);
              toast.success("A4 PDF downloaded!");
            }}
          >
            <Download className="h-4 w-4" />
            Download PDF
          </Button>
          {invoice.status === "Active" && (
            <Button variant="danger" onClick={() => setCancelOpen(true)}>
              <Ban className="h-4 w-4" />
              Cancel
            </Button>
          )}
        </div>
      </div>

      {/* Printable A4 Tax Invoice */}
      <A4InvoiceView invoice={invoice} settings={settings} />

      {/* Payment History (hidden when printing!) */}
      <div className="no-print card mx-auto max-w-[210mm] overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-navy-900">
            <CreditCard className="h-4 w-4 text-brand-600" />
            Payment History ({payments.length})
          </h2>
          {invoice.status === "Active" && invoice.balanceAmount > 0 && (
            <Button size="sm" variant="secondary" onClick={() => setPaymentOpen(true)}>
              + Add Payment
            </Button>
          )}
        </div>
        {payments.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            No payments recorded yet for this invoice.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-header-cell">Date</th>
                  <th className="table-header-cell">Method</th>
                  <th className="table-header-cell">Reference</th>
                  <th className="table-header-cell">Notes</th>
                  <th className="table-header-cell text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p._id}>
                    <td className="table-body-cell">{formatDate(p.paymentDate)}</td>
                    <td className="table-body-cell">
                      <Badge tone="blue">{p.method}</Badge>
                    </td>
                    <td className="table-body-cell font-mono text-slate-500">
                      {p.referenceNo || "—"}
                    </td>
                    <td className="table-body-cell text-slate-500">{p.notes || "—"}</td>
                    <td className="table-body-cell text-right font-bold text-emerald-700 tabular-nums">
                      {formatINR(p.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PaymentModal
        invoice={invoice}
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        onSuccess={loadData}
      />

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancel}
        title="Cancel Invoice"
        message={`Cancel ${invoice.invoiceNumber}? All product stock deducted by this invoice will be returned to inventory.`}
        confirmText="Yes, Cancel"
        loading={cancelling}
      />
    </div>
  );
}

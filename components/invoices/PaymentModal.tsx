"use client";

import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import { Button, Modal } from "@/components/ui";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/constants";
import { formatDateInput, formatINR } from "@/lib/format";
import type { InvoiceDTO } from "@/types";

export function PaymentModal({
  invoice,
  open,
  onClose,
  onSuccess,
}: {
  invoice: InvoiceDTO | null;
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [paymentDate, setPaymentDate] = useState(formatDateInput(new Date()));
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (invoice && open) {
      setAmount(String(invoice.balanceAmount));
      setMethod("UPI");
      setPaymentDate(formatDateInput(new Date()));
      setReferenceNo("");
      setNotes("");
    }
  }, [invoice, open]);

  if (!invoice) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!invoice) return;
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      toast.error("Enter a valid payment amount");
      return;
    }
    if (numAmount > invoice.balanceAmount + 0.01) {
      toast.error(`Amount cannot exceed pending balance (${formatINR(invoice.balanceAmount)})`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/invoices/${invoice._id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: numAmount,
          method,
          paymentDate,
          referenceNo,
          notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to record payment");
      toast.success(`Payment of ${formatINR(numAmount)} recorded!`);
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to record payment");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record Additional Payment"
      subtitle={`${invoice.invoiceNumber} • ${invoice.customerSnapshot.name}`}
      size="sm"
    >
      <div className="mb-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-center text-xs">
        <div>
          <div className="text-slate-500">Total</div>
          <div className="font-bold text-navy-900 tabular-nums">
            {formatINR(invoice.grandTotal)}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Paid</div>
          <div className="font-bold text-emerald-700 tabular-nums">
            {formatINR(invoice.paidAmount)}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Balance</div>
          <div className="font-bold text-rose-600 tabular-nums">
            {formatINR(invoice.balanceAmount)}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label-text">Payment Amount (₹)</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            max={invoice.balanceAmount}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="input-field tabular-nums font-semibold"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-text">Payment Method</label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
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
            <label className="label-text">Payment Date</label>
            <input
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="label-text">Reference / Transaction ID (Optional)</label>
          <input
            type="text"
            placeholder="UTR / Cheque / Card slip no."
            value={referenceNo}
            onChange={(e) => setReferenceNo(e.target.value)}
            className="input-field"
          />
        </div>

        <div>
          <label className="label-text">Notes (Optional)</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="input-field"
            placeholder="Any remarks..."
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="success" loading={submitting}>
            Save Payment
          </Button>
        </div>
      </form>
    </Modal>
  );
}

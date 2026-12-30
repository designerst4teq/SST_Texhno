"use client";

import React from "react";
import type { BusinessSettingsDTO, InvoiceDTO } from "@/types";
import { formatDate, formatINR, numberToIndianWords } from "@/lib/format";

export function A4InvoiceView({
  invoice,
  settings,
}: {
  invoice: InvoiceDTO;
  settings: BusinessSettingsDTO;
}) {
  const isInterState = invoice.taxType === "INTER_STATE";
  const phones = [settings.phonePrimary, settings.phoneSecondary].filter(Boolean).join(" / ");
  const terms = (invoice.terms || settings.termsAndConditions || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="print-container mx-auto w-full max-w-[210mm] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-elevated print:rounded-none print:border-0 print:shadow-none">
      {/* Header Banner */}
      <div className="bg-navy-900 px-7 py-6 text-white">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex items-start gap-4">
            {/* Logo Emblem */}
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-white text-navy-900 ring-2 ring-brand-400">
              <div className="text-center leading-none">
                <div className="text-lg font-black tracking-tight text-navy-900">SST</div>
                <div className="mt-0.5 text-[7px] font-bold tracking-widest text-brand-700">
                  TECHNO
                </div>
              </div>
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">
                {settings.businessName}
              </h1>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-blue-300">
                {settings.tagline}
              </p>
              <div className="mt-2 space-y-0.5 text-xs text-slate-200">
                <div>
                  <span className="text-slate-400">Proprietor:</span> {settings.proprietor}
                </div>
                <div>
                  <span className="text-slate-400">Phone:</span> {phones} &nbsp;|&nbsp;{" "}
                  <span className="text-slate-400">Email:</span> {settings.email}
                </div>
                <div>{settings.address}</div>
              </div>
            </div>
          </div>

          <div className="shrink-0 text-left sm:text-right">
            <div className="inline-block rounded-lg bg-brand-600 px-3.5 py-1 text-xs font-extrabold uppercase tracking-widest">
              {invoice.status === "Cancelled" ? "CANCELLED INVOICE" : "TAX INVOICE"}
            </div>
            <div className="mt-2.5 space-y-1 text-xs text-blue-100">
              <div>
                <span className="text-slate-400">Invoice No:</span>{" "}
                <strong className="text-white">{invoice.invoiceNumber}</strong>
              </div>
              <div>
                <span className="text-slate-400">Invoice Date:</span>{" "}
                <strong className="text-white">{formatDate(invoice.invoiceDate)}</strong>
              </div>
              {settings.gstNumber && (
                <div>
                  <span className="text-slate-400">GSTIN:</span>{" "}
                  <strong className="text-white">{settings.gstNumber}</strong>
                </div>
              )}
              <div>
                <span className="text-slate-400">Tax Mode:</span>{" "}
                <strong className="text-white">
                  {isInterState ? "IGST (Inter-State)" : "CGST + SGST"}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="h-1.5 bg-gradient-to-r from-brand-700 via-brand-500 to-blue-400" />

      {/* Customer & Payment Meta */}
      <div className="grid grid-cols-1 gap-4 px-7 py-5 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:col-span-2">
          <div className="text-[10px] font-bold uppercase tracking-widest text-brand-700">
            Bill To (Customer Details)
          </div>
          <div className="mt-1 text-base font-bold text-navy-900">
            {invoice.customerSnapshot.name}
          </div>
          <div className="mt-0.5 text-xs text-slate-600">
            ID: {invoice.customerSnapshot.customerId} &nbsp;|&nbsp; Mobile:{" "}
            {invoice.customerSnapshot.mobile}
          </div>
          <div className="mt-0.5 text-xs text-slate-600">
            {invoice.customerSnapshot.address}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-500">
            <span>State: {invoice.customerSnapshot.state || "Tamil Nadu"}</span>
            {invoice.customerSnapshot.gstNumber && (
              <span>GSTIN: {invoice.customerSnapshot.gstNumber}</span>
            )}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-slate-200 bg-blue-50/40 p-4">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-brand-700">
              Payment Status
            </div>
            <div
              className={`mt-1 text-lg font-extrabold uppercase ${
                invoice.paymentStatus === "Paid"
                  ? "text-emerald-700"
                  : invoice.paymentStatus === "Partially Paid"
                  ? "text-amber-700"
                  : "text-rose-700"
              }`}
            >
              {invoice.paymentStatus}
            </div>
          </div>
          <div className="mt-3 space-y-1 border-t border-slate-200 pt-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Paid:</span>
              <span className="font-semibold text-emerald-700 tabular-nums">
                {formatINR(invoice.paidAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Balance:</span>
              <span className="font-bold text-rose-700 tabular-nums">
                {formatINR(invoice.balanceAmount)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Items Table */}
      <div className="px-7">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-navy-900 text-white">
              <th className="border border-navy-800 px-2 py-2.5 text-center font-semibold w-8">
                #
              </th>
              <th className="border border-navy-800 px-2.5 py-2.5 text-left font-semibold">
                Product / Service
              </th>
              <th className="border border-navy-800 px-2 py-2.5 text-center font-semibold">
                HSN/SAC
              </th>
              <th className="border border-navy-800 px-2 py-2.5 text-center font-semibold">
                Qty
              </th>
              <th className="border border-navy-800 px-2 py-2.5 text-right font-semibold">
                Rate
              </th>
              <th className="border border-navy-800 px-2 py-2.5 text-right font-semibold">
                Disc
              </th>
              <th className="border border-navy-800 px-2 py-2.5 text-right font-semibold">
                Taxable
              </th>
              {isInterState ? (
                <th className="border border-navy-800 px-2 py-2.5 text-right font-semibold">
                  IGST
                </th>
              ) : (
                <>
                  <th className="border border-navy-800 px-2 py-2.5 text-right font-semibold">
                    CGST
                  </th>
                  <th className="border border-navy-800 px-2 py-2.5 text-right font-semibold">
                    SGST
                  </th>
                </>
              )}
              <th className="border border-navy-800 px-2.5 py-2.5 text-right font-semibold">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item, idx) => (
              <tr key={idx} className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}>
                <td className="border border-slate-200 px-2 py-2.5 text-center text-slate-500">
                  {idx + 1}
                </td>
                <td className="border border-slate-200 px-2.5 py-2.5">
                  <div className="font-semibold text-navy-900">{item.name}</div>
                  <div className="text-[10px] text-slate-500">
                    {item.itemType === "product" ? "Product" : "Service"}
                    {item.category ? ` • ${item.category}` : ""}
                  </div>
                </td>
                <td className="border border-slate-200 px-2 py-2.5 text-center text-slate-600">
                  {item.hsnSac || "—"}
                </td>
                <td className="border border-slate-200 px-2 py-2.5 text-center font-medium tabular-nums">
                  {item.quantity}
                </td>
                <td className="border border-slate-200 px-2 py-2.5 text-right tabular-nums">
                  {formatINR(item.rate)}
                </td>
                <td className="border border-slate-200 px-2 py-2.5 text-right tabular-nums text-slate-600">
                  {item.discountAmount > 0 ? formatINR(item.discountAmount) : "—"}
                </td>
                <td className="border border-slate-200 px-2 py-2.5 text-right tabular-nums">
                  {formatINR(item.taxableAmount)}
                </td>
                {isInterState ? (
                  <td className="border border-slate-200 px-2 py-2.5 text-right tabular-nums">
                    <div>{formatINR(item.igstAmount)}</div>
                    <div className="text-[10px] text-slate-400">{item.igstRate}%</div>
                  </td>
                ) : (
                  <>
                    <td className="border border-slate-200 px-2 py-2.5 text-right tabular-nums">
                      <div>{formatINR(item.cgstAmount)}</div>
                      <div className="text-[10px] text-slate-400">{item.cgstRate}%</div>
                    </td>
                    <td className="border border-slate-200 px-2 py-2.5 text-right tabular-nums">
                      <div>{formatINR(item.sgstAmount)}</div>
                      <div className="text-[10px] text-slate-400">{item.sgstRate}%</div>
                    </td>
                  </>
                )}
                <td className="border border-slate-200 px-2.5 py-2.5 text-right font-bold text-navy-900 tabular-nums">
                  {formatINR(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totals & Words */}
      <div className="grid grid-cols-1 gap-5 px-7 py-5 sm:grid-cols-12">
        <div className="space-y-3 sm:col-span-7">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="text-[10px] font-bold uppercase tracking-widest text-brand-700">
              Grand Total in Words
            </div>
            <div className="mt-1 text-xs font-bold text-navy-900">
              {numberToIndianWords(invoice.grandTotal)}
            </div>
          </div>

          {(settings.bankName || settings.accountNumber || settings.upiId) && (
            <div className="rounded-lg border border-slate-200 p-3.5 text-xs">
              <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-brand-700">
                Payment / Bank Details
              </div>
              {settings.bankName && (
                <div className="text-slate-700">
                  <strong>Bank:</strong> {settings.bankName} ({settings.branch || "Trichy"})
                </div>
              )}
              {settings.accountNumber && (
                <div className="text-slate-700">
                  <strong>A/C No:</strong> {settings.accountNumber} &nbsp;|&nbsp;{" "}
                  <strong>IFSC:</strong> {settings.ifscCode}
                </div>
              )}
              {settings.upiId && (
                <div className="text-slate-700">
                  <strong>UPI ID:</strong> {settings.upiId}
                </div>
              )}
            </div>
          )}

          {invoice.notes && (
            <div className="text-xs text-slate-600">
              <strong className="text-navy-900">Notes:</strong> {invoice.notes}
            </div>
          )}
        </div>

        <div className="sm:col-span-5">
          <div className="overflow-hidden rounded-lg border border-slate-200 text-xs">
            <div className="flex justify-between border-b border-slate-100 px-3.5 py-2">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-semibold tabular-nums">{formatINR(invoice.subtotal)}</span>
            </div>
            {invoice.totalDiscount > 0 && (
              <div className="flex justify-between border-b border-slate-100 px-3.5 py-2 text-rose-600">
                <span>Discount</span>
                <span className="font-semibold tabular-nums">
                  − {formatINR(invoice.totalDiscount)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-b border-slate-100 px-3.5 py-2">
              <span className="text-slate-600">Taxable Amount</span>
              <span className="font-semibold tabular-nums">
                {formatINR(invoice.taxableAmount)}
              </span>
            </div>
            {isInterState ? (
              <div className="flex justify-between border-b border-slate-100 px-3.5 py-2">
                <span className="text-slate-600">IGST</span>
                <span className="font-semibold tabular-nums">{formatINR(invoice.igstTotal)}</span>
              </div>
            ) : (
              <>
                <div className="flex justify-between border-b border-slate-100 px-3.5 py-2">
                  <span className="text-slate-600">CGST</span>
                  <span className="font-semibold tabular-nums">
                    {formatINR(invoice.cgstTotal)}
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-100 px-3.5 py-2">
                  <span className="text-slate-600">SGST</span>
                  <span className="font-semibold tabular-nums">
                    {formatINR(invoice.sgstTotal)}
                  </span>
                </div>
              </>
            )}
            {invoice.roundOff !== 0 && (
              <div className="flex justify-between border-b border-slate-100 px-3.5 py-2">
                <span className="text-slate-600">Round Off</span>
                <span className="tabular-nums">
                  {invoice.roundOff > 0 ? "+" : ""}
                  {formatINR(invoice.roundOff)}
                </span>
              </div>
            )}
            <div className="flex justify-between bg-navy-900 px-3.5 py-2.5 text-sm font-bold text-white">
              <span>GRAND TOTAL</span>
              <span className="tabular-nums">{formatINR(invoice.grandTotal)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 bg-emerald-50/70 px-3.5 py-2 text-emerald-800">
              <span className="font-semibold">Paid Amount</span>
              <span className="font-bold tabular-nums">{formatINR(invoice.paidAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 bg-rose-50/60 px-3.5 py-2 text-rose-800">
              <span className="font-semibold">Balance Amount</span>
              <span className="font-bold tabular-nums">{formatINR(invoice.balanceAmount)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer: Terms & Signature */}
      <div className="grid grid-cols-1 gap-6 border-t border-slate-200 px-7 py-5 sm:grid-cols-12">
        <div className="sm:col-span-8">
          <div className="text-[10px] font-bold uppercase tracking-widest text-brand-700">
            Terms &amp; Conditions
          </div>
          <ol className="mt-1.5 list-decimal space-y-0.5 pl-4 text-[11px] leading-relaxed text-slate-600">
            {terms.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
        </div>

        <div className="flex flex-col items-center justify-end text-center sm:col-span-4">
          <div className="text-xs font-bold text-navy-900">For {settings.businessName}</div>
          <div className="mt-12 w-44 border-t border-navy-900 pt-1.5 text-[11px] font-semibold text-navy-900">
            Authorized Signature
          </div>
          <div className="text-[10px] text-slate-500">{settings.proprietor}</div>
        </div>
      </div>

      <div className="bg-navy-900 px-6 py-2.5 text-center text-[10px] font-medium tracking-wider text-blue-200">
        {settings.businessName.toUpperCase()} &nbsp;•&nbsp; {settings.tagline} &nbsp;•&nbsp; Thank you for your business!
      </div>
    </div>
  );
}

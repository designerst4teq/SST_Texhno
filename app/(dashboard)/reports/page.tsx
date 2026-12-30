"use client";

import React, { useEffect, useState, useCallback } from "react";
import { FileDown, FileSpreadsheet, BarChart3 } from "lucide-react";
import { toast } from "sonner";
import { Button, LoadingSpinner, PageHeader } from "@/components/ui";
import { formatDate, formatINR, formatNumber } from "@/lib/format";
import { generateReportPDF } from "@/lib/pdf-generator";
import { exportToExcel } from "@/lib/excel-generator";
import { cn } from "@/lib/utils";

const REPORT_TABS = [
  { id: "daily", label: "Daily Sales" },
  { id: "monthly", label: "Monthly Sales" },
  { id: "yearly", label: "Yearly Sales" },
  { id: "product", label: "Product-wise" },
  { id: "service", label: "Service-wise" },
  { id: "customer", label: "Customer-wise" },
  { id: "pending", label: "Pending Payments" },
  { id: "gst", label: "GST Report" },
] as const;

type ReportId = (typeof REPORT_TABS)[number]["id"];

export default function ReportsPage() {
  const [reportType, setReportType] = useState<ReportId>("monthly");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [rows, setRows] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [invoiceWiseGst, setInvoiceWiseGst] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type: reportType });
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await fetch(`/api/reports?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setRows(json.rows || []);
      setInvoiceWiseGst(json.invoiceWiseGst || []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load report");
    } finally {
      setLoading(false);
    }
  }, [reportType, from, to]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  function getExportPayload(): { headers: string[]; data: (string | number)[][]; title: string } {
    const title = REPORT_TABS.find((t) => t.id === reportType)?.label || "Report";
    if (reportType === "daily" || reportType === "yearly") {
      return {
        title: `${title} Report`,
        headers: ["Period", "Bills", "Taxable", "Discount", "GST", "Total Sales", "Collected", "Pending"],
        data: rows.map((r) => [
          r._id,
          r.bills,
          formatNumber(r.taxable),
          formatNumber(r.discount),
          formatNumber(r.gst),
          formatNumber(r.totalSales),
          formatNumber(r.collected),
          formatNumber(r.pending),
        ]),
      };
    }
    if (reportType === "monthly") {
      return {
        title: "Monthly Sales Report",
        headers: ["Month", "Bills", "Taxable", "GST", "Total Sales", "Collected", "Pending", "Expenses"],
        data: rows.map((r) => [
          r._id,
          r.bills,
          formatNumber(r.taxable),
          formatNumber(r.gst),
          formatNumber(r.totalSales),
          formatNumber(r.collected),
          formatNumber(r.pending),
          formatNumber(r.expenses ?? 0),
        ]),
      };
    }
    if (reportType === "product" || reportType === "service") {
      return {
        title: `${title} Sales Report`,
        headers: ["Name", "Category", "Qty Sold", "Invoices", "Taxable", "GST", "Total Revenue"],
        data: rows.map((r) => [
          r.name,
          r.category,
          r.quantity,
          r.invoiceCount,
          formatNumber(r.taxable),
          formatNumber(r.gst),
          formatNumber(r.revenue),
        ]),
      };
    }
    if (reportType === "customer") {
      return {
        title: "Customer-wise Sales Report",
        headers: ["Customer ID", "Customer Name", "Mobile", "Bills", "Total Sales", "Paid", "Pending"],
        data: rows.map((r) => [
          r.customerId,
          r.name,
          r.mobile,
          r.bills,
          formatNumber(r.totalSales),
          formatNumber(r.paid),
          formatNumber(r.pending),
        ]),
      };
    }
    if (reportType === "pending") {
      return {
        title: "Pending Payments Report",
        headers: ["Invoice #", "Date", "Customer", "Mobile", "Grand Total", "Paid", "Balance Due"],
        data: rows.map((r) => [
          r.invoiceNumber,
          formatDate(r.invoiceDate),
          r.customerSnapshot?.name || "",
          r.customerSnapshot?.mobile || "",
          formatNumber(r.grandTotal),
          formatNumber(r.paidAmount),
          formatNumber(r.balanceAmount),
        ]),
      };
    }
    // GST Report
    return {
      title: "GST Tax Summary Report",
      headers: ["GST Slab %", "Items", "Taxable Value", "CGST", "SGST", "IGST", "Total GST"],
      data: rows.map((r) => [
        `${r._id}%`,
        r.itemCount,
        formatNumber(r.taxable),
        formatNumber(r.cgst),
        formatNumber(r.sgst),
        formatNumber(r.igst),
        formatNumber(r.totalGst),
      ]),
    };
  }

  function handleExportPDF() {
    const { title, headers, data } = getExportPayload();
    const subtitle = from || to ? `Range: ${from || "Start"} to ${to || "Today"}` : "All Time";
    generateReportPDF(title, subtitle, headers, data, `sst-${reportType}-report`);
    toast.success("Report PDF downloaded!");
  }

  function handleExportExcel() {
    const { title, headers, data } = getExportPayload();
    exportToExcel(title, headers, data, `sst-${reportType}-report`);
    toast.success("Excel spreadsheet downloaded!");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Live MongoDB aggregation reports with date filters and PDF / Excel export."
        actions={
          <>
            <Button variant="secondary" onClick={handleExportExcel} disabled={rows.length === 0}>
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Export Excel
            </Button>
            <Button variant="navy" onClick={handleExportPDF} disabled={rows.length === 0}>
              <FileDown className="h-4 w-4" />
              Export PDF
            </Button>
          </>
        }
      />

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setReportType(tab.id)}
            className={cn(
              "rounded-lg px-3.5 py-2 text-xs font-semibold transition",
              reportType === tab.id
                ? "bg-navy-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Date Range Filter */}
      <div className="card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label-text">From Date</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">To Date</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="input-field"
            />
          </div>
          {(from || to) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFrom("");
                setTo("");
              }}
            >
              Clear Dates
            </Button>
          )}
        </div>
      </div>

      {/* Report Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Aggregating report data from MongoDB..." />
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-slate-400">
            <BarChart3 className="mb-2 h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium">No data available for this report &amp; date range.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {(reportType === "daily" || reportType === "monthly" || reportType === "yearly") && (
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="table-header-cell">Period</th>
                    <th className="table-header-cell text-center">Bills</th>
                    <th className="table-header-cell text-right">Taxable</th>
                    <th className="table-header-cell text-right">Discount</th>
                    <th className="table-header-cell text-right">GST</th>
                    <th className="table-header-cell text-right">Total Sales</th>
                    <th className="table-header-cell text-right">Collected</th>
                    <th className="table-header-cell text-right">Pending</th>
                    {reportType === "monthly" && (
                      <th className="table-header-cell text-right">Expenses</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50/70">
                      <td className="table-body-cell font-semibold text-navy-900">{r._id}</td>
                      <td className="table-body-cell text-center">{r.bills}</td>
                      <td className="table-body-cell text-right tabular-nums">{formatINR(r.taxable)}</td>
                      <td className="table-body-cell text-right tabular-nums text-slate-500">
                        {formatINR(r.discount)}
                      </td>
                      <td className="table-body-cell text-right tabular-nums">{formatINR(r.gst)}</td>
                      <td className="table-body-cell text-right font-bold text-navy-900 tabular-nums">
                        {formatINR(r.totalSales)}
                      </td>
                      <td className="table-body-cell text-right font-semibold text-emerald-700 tabular-nums">
                        {formatINR(r.collected)}
                      </td>
                      <td className="table-body-cell text-right font-semibold text-rose-600 tabular-nums">
                        {formatINR(r.pending)}
                      </td>
                      {reportType === "monthly" && (
                        <td className="table-body-cell text-right text-amber-700 tabular-nums">
                          {formatINR(r.expenses ?? 0)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {(reportType === "product" || reportType === "service") && (
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="table-header-cell">Name</th>
                    <th className="table-header-cell">Category</th>
                    <th className="table-header-cell text-center">Qty Sold</th>
                    <th className="table-header-cell text-center">Invoices</th>
                    <th className="table-header-cell text-right">Taxable</th>
                    <th className="table-header-cell text-right">GST</th>
                    <th className="table-header-cell text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r, i) => (
                    <tr key={i} className="hover:bg-slate-50/70">
                      <td className="table-body-cell font-semibold text-navy-900">{r.name}</td>
                      <td className="table-body-cell text-xs text-slate-600">{r.category}</td>
                      <td className="table-body-cell text-center tabular-nums">{r.quantity}</td>
                      <td className="table-body-cell text-center tabular-nums">{r.invoiceCount}</td>
                      <td className="table-body-cell text-right tabular-nums">{formatINR(r.taxable)}</td>
                      <td className="table-body-cell text-right tabular-nums">{formatINR(r.gst)}</td>
                      <td className="table-body-cell text-right font-bold text-brand-700 tabular-nums">
                        {formatINR(r.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {reportType === "customer" && (
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="table-header-cell">Customer ID</th>
                    <th className="table-header-cell">Customer</th>
                    <th className="table-header-cell">Mobile</th>
                    <th className="table-header-cell text-center">Bills</th>
                    <th className="table-header-cell text-right">Total Sales</th>
                    <th className="table-header-cell text-right">Paid</th>
                    <th className="table-header-cell text-right">Pending</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50/70">
                      <td className="table-body-cell font-mono text-xs text-brand-700">
                        {r.customerId}
                      </td>
                      <td className="table-body-cell font-semibold text-navy-900">{r.name}</td>
                      <td className="table-body-cell text-xs">{r.mobile}</td>
                      <td className="table-body-cell text-center">{r.bills}</td>
                      <td className="table-body-cell text-right font-bold tabular-nums">
                        {formatINR(r.totalSales)}
                      </td>
                      <td className="table-body-cell text-right text-emerald-700 tabular-nums">
                        {formatINR(r.paid)}
                      </td>
                      <td className="table-body-cell text-right font-semibold text-rose-600 tabular-nums">
                        {formatINR(r.pending)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {reportType === "pending" && (
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="table-header-cell">Invoice #</th>
                    <th className="table-header-cell">Date</th>
                    <th className="table-header-cell">Customer</th>
                    <th className="table-header-cell">Mobile</th>
                    <th className="table-header-cell text-right">Grand Total</th>
                    <th className="table-header-cell text-right">Paid</th>
                    <th className="table-header-cell text-right">Balance Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50/70">
                      <td className="table-body-cell font-semibold text-brand-700">
                        {r.invoiceNumber}
                      </td>
                      <td className="table-body-cell text-xs">{formatDate(r.invoiceDate)}</td>
                      <td className="table-body-cell font-medium text-navy-900">
                        {r.customerSnapshot?.name}
                      </td>
                      <td className="table-body-cell text-xs">{r.customerSnapshot?.mobile}</td>
                      <td className="table-body-cell text-right tabular-nums">
                        {formatINR(r.grandTotal)}
                      </td>
                      <td className="table-body-cell text-right text-emerald-700 tabular-nums">
                        {formatINR(r.paidAmount)}
                      </td>
                      <td className="table-body-cell text-right font-bold text-rose-600 tabular-nums">
                        {formatINR(r.balanceAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {reportType === "gst" && (
              <div className="space-y-6 p-4">
                <div>
                  <h3 className="mb-2 text-sm font-bold text-navy-900">
                    GST Slab Summary
                  </h3>
                  <table className="w-full rounded-lg border border-slate-200">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="table-header-cell">GST Rate</th>
                        <th className="table-header-cell text-center">Line Items</th>
                        <th className="table-header-cell text-right">Taxable Value</th>
                        <th className="table-header-cell text-right">CGST</th>
                        <th className="table-header-cell text-right">SGST</th>
                        <th className="table-header-cell text-right">IGST</th>
                        <th className="table-header-cell text-right">Total GST</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map((r) => (
                        <tr key={r._id}>
                          <td className="table-body-cell font-bold text-navy-900">{r._id}%</td>
                          <td className="table-body-cell text-center">{r.itemCount}</td>
                          <td className="table-body-cell text-right tabular-nums">
                            {formatINR(r.taxable)}
                          </td>
                          <td className="table-body-cell text-right tabular-nums">
                            {formatINR(r.cgst)}
                          </td>
                          <td className="table-body-cell text-right tabular-nums">
                            {formatINR(r.sgst)}
                          </td>
                          <td className="table-body-cell text-right tabular-nums">
                            {formatINR(r.igst)}
                          </td>
                          <td className="table-body-cell text-right font-bold text-brand-700 tabular-nums">
                            {formatINR(r.totalGst)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {invoiceWiseGst.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-sm font-bold text-navy-900">
                      Invoice-wise GST Register ({invoiceWiseGst.length})
                    </h3>
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50">
                          <tr>
                            <th className="table-header-cell">Invoice #</th>
                            <th className="table-header-cell">Date</th>
                            <th className="table-header-cell">Customer</th>
                            <th className="table-header-cell text-right">Taxable</th>
                            <th className="table-header-cell text-right">CGST</th>
                            <th className="table-header-cell text-right">SGST</th>
                            <th className="table-header-cell text-right">IGST</th>
                            <th className="table-header-cell text-right">Grand Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {invoiceWiseGst.map((inv) => (
                            <tr key={inv._id}>
                              <td className="table-body-cell font-semibold text-brand-700">
                                {inv.invoiceNumber}
                              </td>
                              <td className="table-body-cell">{formatDate(inv.invoiceDate)}</td>
                              <td className="table-body-cell">{inv.customerSnapshot?.name}</td>
                              <td className="table-body-cell text-right tabular-nums">
                                {formatINR(inv.taxableAmount)}
                              </td>
                              <td className="table-body-cell text-right tabular-nums">
                                {formatINR(inv.cgstTotal)}
                              </td>
                              <td className="table-body-cell text-right tabular-nums">
                                {formatINR(inv.sgstTotal)}
                              </td>
                              <td className="table-body-cell text-right tabular-nums">
                                {formatINR(inv.igstTotal)}
                              </td>
                              <td className="table-body-cell text-right font-bold tabular-nums">
                                {formatINR(inv.grandTotal)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

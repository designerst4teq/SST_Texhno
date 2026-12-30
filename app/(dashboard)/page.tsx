"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  IndianRupee,
  ReceiptText,
  Clock,
  Users,
  AlertTriangle,
  Plus,
  ArrowUpRight,
  RefreshCw,
  CreditCard,
} from "lucide-react";
import { toast } from "sonner";
import { SalesChart } from "@/components/dashboard/SalesChart";
import {
  Badge,
  Button,
  LoadingSpinner,
  PageHeader,
  getPaymentBadgeTone,
} from "@/components/ui";
import { formatDate, formatINR } from "@/lib/format";
import type { InvoiceDTO, PaymentDTO, ProductDTO } from "@/types";

interface DashboardData {
  stats: {
    todaySales: number;
    todayBills: number;
    totalBills: number;
    pendingPayments: number;
    pendingInvoiceCount: number;
    totalCustomers: number;
  };
  monthlyChart: {
    label: string;
    sales: number;
    collected: number;
    expenses: number;
    bills: number;
  }[];
  recentInvoices: InvoiceDTO[];
  recentTransactions: PaymentDTO[];
  lowStockProducts: ProductDTO[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load dashboard");
      setData(json);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load dashboard";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  if (loading && !data) {
    return <LoadingSpinner label="Loading dashboard from MongoDB..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Dashboard"
        subtitle="Real-time overview of sales, invoices, payments & inventory from MongoDB."
        actions={
          <>
            <Button variant="secondary" onClick={fetchDashboard} loading={loading}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Link href="/billing">
              <Button variant="primary">
                <Plus className="h-4 w-4" />
                Create New Bill
              </Button>
            </Link>
          </>
        }
      />

      {error && !data && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {data && (
        <>
          {/* Stat Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="card relative overflow-hidden p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Today&apos;s Sales
                  </p>
                  <p className="mt-2 text-2xl font-bold text-navy-900 tabular-nums">
                    {formatINR(data.stats.todaySales)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {data.stats.todayBills} bill(s) generated today
                  </p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <IndianRupee className="h-5 w-5" />
                </div>
              </div>
              <div className="absolute inset-x-0 bottom-0 h-1 bg-brand-600" />
            </div>

            <div className="card relative overflow-hidden p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Total Bills
                  </p>
                  <p className="mt-2 text-2xl font-bold text-navy-900 tabular-nums">
                    {data.stats.totalBills}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Active GST invoices</p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-900/5 text-navy-900">
                  <ReceiptText className="h-5 w-5" />
                </div>
              </div>
              <div className="absolute inset-x-0 bottom-0 h-1 bg-navy-900" />
            </div>

            <div className="card relative overflow-hidden p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Pending Payments
                  </p>
                  <p className="mt-2 text-2xl font-bold text-amber-600 tabular-nums">
                    {formatINR(data.stats.pendingPayments)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Across {data.stats.pendingInvoiceCount} unpaid/partial bill(s)
                  </p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Clock className="h-5 w-5" />
                </div>
              </div>
              <div className="absolute inset-x-0 bottom-0 h-1 bg-amber-500" />
            </div>

            <div className="card relative overflow-hidden p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Total Customers
                  </p>
                  <p className="mt-2 text-2xl font-bold text-navy-900 tabular-nums">
                    {data.stats.totalCustomers}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Registered client accounts</p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Users className="h-5 w-5" />
                </div>
              </div>
              <div className="absolute inset-x-0 bottom-0 h-1 bg-blue-500" />
            </div>
          </div>

          {/* Chart & Low Stock Alerts */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="card p-5 xl:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-navy-900">
                    Monthly Sales Overview
                  </h2>
                  <p className="text-xs text-slate-500">
                    Last 6 months sales, collections &amp; business expenses
                  </p>
                </div>
                <Link
                  href="/reports"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  Full Reports <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <SalesChart data={data.monthlyChart} />
            </div>

            <div className="card flex flex-col p-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-rose-500" />
                  <h2 className="text-base font-bold text-navy-900">Low Stock Alerts</h2>
                </div>
                <Link
                  href="/inventory"
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  Manage
                </Link>
              </div>

              {data.lowStockProducts.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl bg-emerald-50/70 p-6 text-center">
                  <p className="text-sm font-semibold text-emerald-800">
                    All Stock Healthy!
                  </p>
                  <p className="mt-1 text-xs text-emerald-600">
                    No products are below their low-stock threshold.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 overflow-y-auto scrollbar-thin">
                  {data.lowStockProducts.map((p) => (
                    <div
                      key={p._id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-rose-100 bg-rose-50/40 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-navy-900">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {p.category} • SKU: {p.sku}
                        </div>
                      </div>
                      <Badge tone={p.stockQuantity === 0 ? "rose" : "amber"}>
                        {p.stockQuantity} {p.unit}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Invoices & Recent Transactions */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="card overflow-hidden xl:col-span-2">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-base font-bold text-navy-900">Recent Invoices</h2>
                  <p className="text-xs text-slate-500">Latest bills generated</p>
                </div>
                <Link
                  href="/invoices"
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  View All
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="table-header-cell">Invoice #</th>
                      <th className="table-header-cell">Customer</th>
                      <th className="table-header-cell">Date</th>
                      <th className="table-header-cell text-right">Amount</th>
                      <th className="table-header-cell text-right">Balance</th>
                      <th className="table-header-cell">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentInvoices.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-sm text-slate-400">
                          No invoices yet. Create your first GST bill!
                        </td>
                      </tr>
                    ) : (
                      data.recentInvoices.map((inv) => (
                        <tr key={inv._id} className="hover:bg-slate-50/70">
                          <td className="table-body-cell font-semibold text-brand-700">
                            <Link
                              href={`/invoices/${inv._id}`}
                              className="hover:underline"
                            >
                              {inv.invoiceNumber}
                            </Link>
                          </td>
                          <td className="table-body-cell">
                            <div className="font-medium text-navy-900">
                              {inv.customerSnapshot.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {inv.customerSnapshot.mobile}
                            </div>
                          </td>
                          <td className="table-body-cell whitespace-nowrap text-xs text-slate-500">
                            {formatDate(inv.invoiceDate)}
                          </td>
                          <td className="table-body-cell text-right font-semibold tabular-nums">
                            {formatINR(inv.grandTotal)}
                          </td>
                          <td className="table-body-cell text-right tabular-nums text-rose-600">
                            {inv.balanceAmount > 0 ? formatINR(inv.balanceAmount) : "—"}
                          </td>
                          <td className="table-body-cell">
                            <Badge tone={getPaymentBadgeTone(inv.paymentStatus)}>
                              {inv.paymentStatus}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-base font-bold text-navy-900">
                    Recent Transactions
                  </h2>
                  <p className="text-xs text-slate-500">Payments received</p>
                </div>
                <CreditCard className="h-4 w-4 text-brand-600" />
              </div>
              <div className="divide-y divide-slate-100">
                {data.recentTransactions.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-400">
                    No payments recorded yet.
                  </div>
                ) : (
                  data.recentTransactions.map((txn) => {
                    const custName =
                      typeof txn.customer === "object" && txn.customer
                        ? txn.customer.name
                        : "Customer";
                    return (
                      <div
                        key={txn._id}
                        className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/70"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-navy-900">
                            {custName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {txn.invoiceNumber} • {txn.method} • {formatDate(txn.paymentDate)}
                          </div>
                        </div>
                        <div className="shrink-0 text-sm font-bold text-emerald-600 tabular-nums">
                          +{formatINR(txn.amount)}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Invoice } from "@/models/Invoice";
import { Payment } from "@/models/Payment";
import { Customer } from "@/models/Customer";
import { Product } from "@/models/Product";
import { Expense } from "@/models/Expense";
import { getErrorMessage } from "@/lib/utils";
import { startOfDay, endOfDay, startOfMonth, subMonths, format } from "date-fns";

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await connectDB();

    const now = new Date();
    const todayStart = startOfDay(now);
    const todayEnd = endOfDay(now);
    const sixMonthsAgo = startOfMonth(subMonths(now, 5));

    const [
      todaySalesAgg,
      totalBillsCount,
      pendingPaymentsAgg,
      totalCustomersCount,
      monthlySalesAgg,
      monthlyExpensesAgg,
      recentInvoices,
      recentTransactions,
      lowStockProducts,
    ] = await Promise.all([
      Invoice.aggregate([
        {
          $match: {
            status: "Active",
            invoiceDate: { $gte: todayStart, $lte: todayEnd },
          },
        },
        {
          $group: {
            _id: null,
            totalSales: { $sum: "$grandTotal" },
            billCount: { $sum: 1 },
          },
        },
      ]),
      Invoice.countDocuments({ status: "Active" }),
      Invoice.aggregate([
        {
          $match: {
            status: "Active",
            balanceAmount: { $gt: 0 },
          },
        },
        {
          $group: {
            _id: null,
            pendingTotal: { $sum: "$balanceAmount" },
            pendingCount: { $sum: 1 },
          },
        },
      ]),
      Customer.countDocuments({}),
      Invoice.aggregate([
        {
          $match: {
            status: "Active",
            invoiceDate: { $gte: sixMonthsAgo },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: "$invoiceDate" },
              month: { $month: "$invoiceDate" },
            },
            sales: { $sum: "$grandTotal" },
            collected: { $sum: "$paidAmount" },
            count: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
      ]),
      Expense.aggregate([
        {
          $match: {
            expenseDate: { $gte: sixMonthsAgo },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: "$expenseDate" },
              month: { $month: "$expenseDate" },
            },
            expenses: { $sum: "$amount" },
          },
        },
      ]),
      Invoice.find({ status: "Active" })
        .sort({ invoiceDate: -1, createdAt: -1 })
        .limit(7)
        .lean(),
      Payment.find({})
        .sort({ paymentDate: -1, createdAt: -1 })
        .limit(7)
        .populate("customer", "name mobile")
        .lean(),
      Product.find({
        isActive: true,
        $expr: { $lte: ["$stockQuantity", "$lowStockThreshold"] },
      })
        .sort({ stockQuantity: 1 })
        .limit(8)
        .lean(),
    ]);

    // Build continuous 6-month series
    const monthlyChart = [];
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(now, i);
      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const salesRow = monthlySalesAgg.find(
        (r) => r._id.year === year && r._id.month === month
      );
      const expRow = monthlyExpensesAgg.find(
        (r) => r._id.year === year && r._id.month === month
      );
      monthlyChart.push({
        label: format(d, "MMM yy"),
        sales: salesRow ? Math.round(salesRow.sales * 100) / 100 : 0,
        collected: salesRow ? Math.round(salesRow.collected * 100) / 100 : 0,
        expenses: expRow ? Math.round(expRow.expenses * 100) / 100 : 0,
        bills: salesRow ? salesRow.count : 0,
      });
    }

    return NextResponse.json({
      stats: {
        todaySales: todaySalesAgg[0]?.totalSales ?? 0,
        todayBills: todaySalesAgg[0]?.billCount ?? 0,
        totalBills: totalBillsCount,
        pendingPayments: pendingPaymentsAgg[0]?.pendingTotal ?? 0,
        pendingInvoiceCount: pendingPaymentsAgg[0]?.pendingCount ?? 0,
        totalCustomers: totalCustomersCount,
      },
      monthlyChart,
      recentInvoices,
      recentTransactions,
      lowStockProducts,
    });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to load dashboard") },
      { status: 500 }
    );
  }
}

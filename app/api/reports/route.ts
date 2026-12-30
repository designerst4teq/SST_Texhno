import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Invoice } from "@/models/Invoice";
import { Expense } from "@/models/Expense";
import { getErrorMessage } from "@/lib/utils";
import { startOfDay, endOfDay } from "date-fns";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || "daily";
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const matchStage: Record<string, unknown> = { status: "Active" };
    if (from || to) {
      const df: Record<string, Date> = {};
      if (from) df.$gte = startOfDay(new Date(from));
      if (to) df.$lte = endOfDay(new Date(to));
      matchStage.invoiceDate = df;
    }

    if (type === "daily") {
      const rows = await Invoice.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$invoiceDate" } },
            bills: { $sum: 1 },
            taxable: { $sum: "$taxableAmount" },
            gst: { $sum: "$gstTotal" },
            discount: { $sum: "$totalDiscount" },
            totalSales: { $sum: "$grandTotal" },
            collected: { $sum: "$paidAmount" },
            pending: { $sum: "$balanceAmount" },
          },
        },
        { $sort: { _id: -1 } },
      ]);
      return NextResponse.json({ type, rows });
    }

    if (type === "monthly") {
      const rows = await Invoice.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$invoiceDate" } },
            bills: { $sum: 1 },
            taxable: { $sum: "$taxableAmount" },
            gst: { $sum: "$gstTotal" },
            discount: { $sum: "$totalDiscount" },
            totalSales: { $sum: "$grandTotal" },
            collected: { $sum: "$paidAmount" },
            pending: { $sum: "$balanceAmount" },
          },
        },
        { $sort: { _id: -1 } },
      ]);
      // Attach monthly expenses
      const expMatch: Record<string, unknown> = {};
      if (matchStage.invoiceDate) expMatch.expenseDate = matchStage.invoiceDate;
      const expRows = await Expense.aggregate([
        { $match: expMatch },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$expenseDate" } },
            expenses: { $sum: "$amount" },
          },
        },
      ]);
      const expMap = new Map(expRows.map((e) => [e._id, e.expenses]));
      const merged = rows.map((r) => ({
        ...r,
        expenses: expMap.get(r._id) ?? 0,
      }));
      return NextResponse.json({ type, rows: merged });
    }

    if (type === "yearly") {
      const rows = await Invoice.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: { $dateToString: { format: "%Y", date: "$invoiceDate" } },
            bills: { $sum: 1 },
            taxable: { $sum: "$taxableAmount" },
            gst: { $sum: "$gstTotal" },
            discount: { $sum: "$totalDiscount" },
            totalSales: { $sum: "$grandTotal" },
            collected: { $sum: "$paidAmount" },
            pending: { $sum: "$balanceAmount" },
          },
        },
        { $sort: { _id: -1 } },
      ]);
      return NextResponse.json({ type, rows });
    }

    if (type === "product" || type === "service") {
      const rows = await Invoice.aggregate([
        { $match: matchStage },
        { $unwind: "$items" },
        { $match: { "items.itemType": type } },
        {
          $group: {
            _id: { name: "$items.name", category: "$items.category" },
            quantity: { $sum: "$items.quantity" },
            taxable: { $sum: "$items.taxableAmount" },
            gst: { $sum: "$items.gstAmount" },
            revenue: { $sum: "$items.lineTotal" },
            invoiceCount: { $sum: 1 },
          },
        },
        { $sort: { revenue: -1 } },
      ]);
      return NextResponse.json({
        type,
        rows: rows.map((r) => ({
          name: r._id.name,
          category: r._id.category || "—",
          quantity: r.quantity,
          taxable: r.taxable,
          gst: r.gst,
          revenue: r.revenue,
          invoiceCount: r.invoiceCount,
        })),
      });
    }

    if (type === "customer") {
      const rows = await Invoice.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: "$customer",
            customerId: { $last: "$customerSnapshot.customerId" },
            name: { $last: "$customerSnapshot.name" },
            mobile: { $last: "$customerSnapshot.mobile" },
            bills: { $sum: 1 },
            totalSales: { $sum: "$grandTotal" },
            paid: { $sum: "$paidAmount" },
            pending: { $sum: "$balanceAmount" },
          },
        },
        { $sort: { totalSales: -1 } },
      ]);
      return NextResponse.json({ type, rows });
    }

    if (type === "pending") {
      const rows = await Invoice.find({
        ...matchStage,
        balanceAmount: { $gt: 0 },
      })
        .sort({ invoiceDate: 1 })
        .select(
          "invoiceNumber invoiceDate customerSnapshot grandTotal paidAmount balanceAmount paymentStatus"
        )
        .lean();
      return NextResponse.json({ type, rows });
    }

    if (type === "gst") {
      const rows = await Invoice.aggregate([
        { $match: matchStage },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.gstPercentage",
            taxable: { $sum: "$items.taxableAmount" },
            cgst: { $sum: "$items.cgstAmount" },
            sgst: { $sum: "$items.sgstAmount" },
            igst: { $sum: "$items.igstAmount" },
            totalGst: { $sum: "$items.gstAmount" },
            itemCount: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]);
      const invoiceWiseGst = await Invoice.find(matchStage)
        .sort({ invoiceDate: -1 })
        .select(
          "invoiceNumber invoiceDate customerSnapshot taxType taxableAmount cgstTotal sgstTotal igstTotal gstTotal grandTotal"
        )
        .lean();
      return NextResponse.json({ type, rows, invoiceWiseGst });
    }

    return NextResponse.json({ error: "Unknown report type" }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to generate report") },
      { status: 500 }
    );
  }
}

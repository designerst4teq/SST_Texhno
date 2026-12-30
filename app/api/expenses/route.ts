import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Expense } from "@/models/Expense";
import { expenseSchema } from "@/lib/validations";
import { escapeRegex, getErrorMessage } from "@/lib/utils";
import { startOfDay, endOfDay } from "date-fns";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const category = (searchParams.get("category") || "").trim();
    const from = (searchParams.get("from") || "").trim();
    const to = (searchParams.get("to") || "").trim();

    const filter: Record<string, unknown> = {};
    if (category && category !== "All") filter.category = category;
    if (from || to) {
      const df: Record<string, Date> = {};
      if (from) df.$gte = startOfDay(new Date(from));
      if (to) df.$lte = endOfDay(new Date(to));
      filter.expenseDate = df;
    }
    if (search) {
      filter.$or = [
        { description: { $regex: escapeRegex(search), $options: "i" } },
        { referenceNo: { $regex: escapeRegex(search), $options: "i" } },
        { notes: { $regex: escapeRegex(search), $options: "i" } },
      ];
    }

    const expenses = await Expense.find(filter)
      .sort({ expenseDate: -1, createdAt: -1 })
      .lean();

    const total = expenses.reduce((sum, e) => sum + e.amount, 0);
    return NextResponse.json({ expenses, total });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to fetch expenses") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid expense data" },
        { status: 400 }
      );
    }

    await connectDB();
    const expense = await Expense.create({
      ...parsed.data,
      expenseDate: new Date(parsed.data.expenseDate),
      referenceNo: parsed.data.referenceNo || "",
      notes: parsed.data.notes || "",
      createdBy: auth.session.userId,
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to record expense") },
      { status: 500 }
    );
  }
}

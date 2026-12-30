import { NextResponse } from "next/server";
import connectDB, { isValidObjectId } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Expense } from "@/models/Expense";
import { expenseSchema } from "@/lib/validations";
import { getErrorMessage } from "@/lib/utils";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid expense ID" }, { status: 400 });
    }

    const body = await request.json();
    const parsed = expenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid expense data" },
        { status: 400 }
      );
    }

    await connectDB();
    const expense = await Expense.findByIdAndUpdate(
      id,
      {
        $set: {
          ...parsed.data,
          expenseDate: new Date(parsed.data.expenseDate),
          referenceNo: parsed.data.referenceNo || "",
          notes: parsed.data.notes || "",
        },
      },
      { new: true }
    ).lean();

    if (!expense) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }
    return NextResponse.json({ expense });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to update expense") },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid expense ID" }, { status: 400 });
    }

    await connectDB();
    const deleted = await Expense.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to delete expense") },
      { status: 500 }
    );
  }
}

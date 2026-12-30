"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Plus, Search, Pencil, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  LoadingSpinner,
  Modal,
  PageHeader,
} from "@/components/ui";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/lib/constants";
import { formatDate, formatDateInput, formatINR } from "@/lib/format";
import type { ExpenseDTO } from "@/types";

const emptyForm = {
  category: EXPENSE_CATEGORIES[0] as string,
  description: "",
  amount: "",
  expenseDate: formatDateInput(new Date()),
  paymentMethod: "Cash" as string,
  referenceNo: "",
  notes: "",
};

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<ExpenseDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseDTO | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseDTO | null>(null);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (category !== "All") params.set("category", category);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await fetch(`/api/expenses?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setExpenses(json.expenses || []);
      setTotal(json.total || 0);
    } catch {
      toast.error("Failed to load expenses");
    } finally {
      setLoading(false);
    }
  }, [search, category, from, to]);

  useEffect(() => {
    const t = setTimeout(loadExpenses, 200);
    return () => clearTimeout(t);
  }, [loadExpenses]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/expenses/${editing._id}` : "/api/expenses";
      const method = editing ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(editing ? "Expense updated" : "Expense recorded!");
      setModalOpen(false);
      loadExpenses();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/expenses/${deleteTarget._id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      toast.success("Expense deleted");
      setDeleteTarget(null);
      loadExpenses();
    } catch {
      toast.error("Delete failed");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Expense Management"
        subtitle="Record shop expenses, purchases, utilities, travel, and staff salaries."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setForm(emptyForm);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Expense
          </Button>
        }
      />

      <div className="card flex items-center justify-between bg-navy-900 p-5 text-white">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-300">
            Total Filtered Expenses
          </div>
          <div className="mt-1 text-3xl font-extrabold tabular-nums">
            {formatINR(total)}
          </div>
          <div className="mt-0.5 text-xs text-slate-300">
            {expenses.length} expense transaction(s)
          </div>
        </div>
        <Wallet className="h-10 w-10 text-blue-400 opacity-80" />
      </div>

      <div className="card p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              placeholder="Search description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field pl-9"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="input-field"
          >
            <option value="All">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="input-field"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="input-field"
          />
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading expenses..." />
        ) : expenses.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Wallet className="h-6 w-6" />}
              title="No expenses recorded"
              description="Add business expenses to track net cash flow alongside your monthly sales."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-header-cell">Date</th>
                  <th className="table-header-cell">Category</th>
                  <th className="table-header-cell">Description</th>
                  <th className="table-header-cell">Method</th>
                  <th className="table-header-cell">Ref No.</th>
                  <th className="table-header-cell text-right">Amount</th>
                  <th className="table-header-cell text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.map((exp) => (
                  <tr key={exp._id} className="hover:bg-slate-50/70">
                    <td className="table-body-cell whitespace-nowrap text-xs text-slate-600">
                      {formatDate(exp.expenseDate)}
                    </td>
                    <td className="table-body-cell">
                      <Badge tone="blue">{exp.category}</Badge>
                    </td>
                    <td className="table-body-cell font-medium text-navy-900">
                      {exp.description}
                    </td>
                    <td className="table-body-cell">
                      <Badge tone="slate">{exp.paymentMethod}</Badge>
                    </td>
                    <td className="table-body-cell font-mono text-xs text-slate-500">
                      {exp.referenceNo || "—"}
                    </td>
                    <td className="table-body-cell text-right font-bold text-rose-600 tabular-nums">
                      {formatINR(exp.amount)}
                    </td>
                    <td className="table-body-cell">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setEditing(exp);
                            setForm({
                              category: exp.category,
                              description: exp.description,
                              amount: String(exp.amount),
                              expenseDate: formatDateInput(exp.expenseDate),
                              paymentMethod: exp.paymentMethod,
                              referenceNo: exp.referenceNo || "",
                              notes: exp.notes || "",
                            });
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(exp)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Expense" : "Record New Expense"}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="input-field"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="input-field tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="label-text">Description *</label>
            <input
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-field"
              placeholder="e.g., Shop electricity bill / Cable purchase"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Date *</label>
              <input
                type="date"
                required
                value={form.expenseDate}
                onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Payment Method *</label>
              <select
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                className="input-field"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label-text">Reference No. (Optional)</label>
            <input
              value={form.referenceNo}
              onChange={(e) => setForm({ ...form, referenceNo: e.target.value })}
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Update Expense" : "Save Expense"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Expense"
        message={`Delete expense "${deleteTarget?.description}" (${formatINR(
          deleteTarget?.amount
        )})?`}
        confirmText="Delete"
      />
    </div>
  );
}

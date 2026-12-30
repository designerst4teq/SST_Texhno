"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Plus, Search, Pencil, Trash2, Wrench } from "lucide-react";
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
import { SERVICE_CATEGORIES, SERVICE_HISTORY_STATUSES } from "@/lib/constants";
import { formatDate, formatDateInput, formatINR } from "@/lib/format";
import type { CustomerDTO, ServiceHistoryDTO } from "@/types";

const emptyForm = {
  customerId: "",
  serviceType: SERVICE_CATEGORIES[0] as string,
  installationDate: formatDateInput(new Date()),
  description: "",
  nextMaintenanceDate: "",
  status: "Scheduled",
  technician: "",
  charge: "0",
  notes: "",
};

function statusTone(status: string): "emerald" | "blue" | "amber" | "rose" | "slate" {
  if (status === "Completed") return "emerald";
  if (status === "In Progress") return "blue";
  if (status === "Maintenance Due") return "rose";
  if (status === "Scheduled") return "amber";
  return "slate";
}

export default function ServiceHistoryPage() {
  const [records, setRecords] = useState<ServiceHistoryDTO[]>([]);
  const [customers, setCustomers] = useState<CustomerDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceHistoryDTO | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ServiceHistoryDTO | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "All") params.set("status", statusFilter);
      const [rRes, cRes] = await Promise.all([
        fetch(`/api/service-history?${params.toString()}`),
        fetch("/api/customers"),
      ]);
      const [rJson, cJson] = await Promise.all([rRes.json(), cRes.json()]);
      setRecords(rJson.records || []);
      setCustomers(cJson.customers || []);
    } catch {
      toast.error("Failed to load service history");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const t = setTimeout(loadData, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/service-history/${editing._id}` : "/api/service-history";
      const method = editing ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(editing ? "Service record updated" : "Service record added!");
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`/api/service-history/${deleteTarget._id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      toast.success("Service record deleted");
      setDeleteTarget(null);
      loadData();
    } catch {
      toast.error("Delete failed");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Service History & Maintenance"
        subtitle="Track CCTV installations, home automation work, AMC schedules, and next maintenance dates."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setForm(emptyForm);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Service Log
          </Button>
        }
      />

      <div className="card p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              placeholder="Search customer, service type..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field sm:w-48"
          >
            <option value="All">All Statuses</option>
            {SERVICE_HISTORY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading service logs..." />
        ) : records.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Wrench className="h-6 w-6" />}
              title="No service history records"
              description="Log installations and schedule upcoming maintenance checks."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-header-cell">Customer</th>
                  <th className="table-header-cell">Service Type</th>
                  <th className="table-header-cell">Description</th>
                  <th className="table-header-cell">Installation Date</th>
                  <th className="table-header-cell">Next Maintenance</th>
                  <th className="table-header-cell text-right">Charge</th>
                  <th className="table-header-cell">Status</th>
                  <th className="table-header-cell text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <td className="table-body-cell">
                      <div className="font-semibold text-navy-900">{r.customerName}</div>
                      {r.technician && (
                        <div className="text-[11px] text-slate-400">Tech: {r.technician}</div>
                      )}
                    </td>
                    <td className="table-body-cell">
                      <Badge tone="indigo">{r.serviceType}</Badge>
                    </td>
                    <td className="table-body-cell max-w-[260px] truncate text-xs text-slate-600">
                      {r.description}
                    </td>
                    <td className="table-body-cell whitespace-nowrap text-xs text-slate-600">
                      {formatDate(r.installationDate)}
                    </td>
                    <td className="table-body-cell whitespace-nowrap text-xs font-medium text-brand-700">
                      {r.nextMaintenanceDate ? formatDate(r.nextMaintenanceDate) : "—"}
                    </td>
                    <td className="table-body-cell text-right font-semibold tabular-nums">
                      {formatINR(r.charge)}
                    </td>
                    <td className="table-body-cell">
                      <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                    </td>
                    <td className="table-body-cell">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            const cid =
                              typeof r.customer === "object" && r.customer
                                ? r.customer._id
                                : String(r.customer);
                            setEditing(r);
                            setForm({
                              customerId: cid,
                              serviceType: r.serviceType,
                              installationDate: formatDateInput(r.installationDate),
                              description: r.description,
                              nextMaintenanceDate: r.nextMaintenanceDate
                                ? formatDateInput(r.nextMaintenanceDate)
                                : "",
                              status: r.status,
                              technician: r.technician || "",
                              charge: String(r.charge || 0),
                              notes: r.notes || "",
                            });
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(r)}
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
        title={editing ? "Edit Service Record" : "Add Service History Record"}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Customer *</label>
              <select
                required
                value={form.customerId}
                onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                className="input-field"
              >
                <option value="">-- Select Customer --</option>
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.mobile})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Service Type *</label>
              <select
                value={form.serviceType}
                onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
                className="input-field"
              >
                {SERVICE_CATEGORIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Installation Date *</label>
              <input
                type="date"
                required
                value={form.installationDate}
                onChange={(e) => setForm({ ...form, installationDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Next Maintenance Date</label>
              <input
                type="date"
                value={form.nextMaintenanceDate}
                onChange={(e) => setForm({ ...form, nextMaintenanceDate: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="label-text">Service Description *</label>
            <textarea
              required
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="input-field"
              placeholder="Camera positions, cabling, DVR configuration, warranty details..."
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label-text">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="input-field"
              >
                {SERVICE_HISTORY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Technician</label>
              <input
                value={form.technician}
                onChange={(e) => setForm({ ...form, technician: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Charge (₹)</label>
              <input
                type="number"
                min="0"
                value={form.charge}
                onChange={(e) => setForm({ ...form, charge: e.target.value })}
                className="input-field tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Update Record" : "Save Record"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Service Record"
        message={`Delete service record for "${deleteTarget?.customerName}"?`}
        confirmText="Delete"
      />
    </div>
  );
}

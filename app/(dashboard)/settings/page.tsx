"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Save,
  Database,
  HardDriveDownload,
  RotateCcw,
  Trash2,
  ShieldCheck,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  ConfirmDialog,
  LoadingSpinner,
  PageHeader,
} from "@/components/ui";
import { formatDate } from "@/lib/format";
import type { BusinessSettingsDTO } from "@/types";

interface BackupFile {
  filename: string;
  sizeBytes: number;
  createdAt: string;
}

interface TopologyInfo {
  connected: boolean;
  isReplicaSet: boolean;
  topologyLabel: string;
  dbName: string;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<BusinessSettingsDTO | null>(null);
  const [topology, setTopology] = useState<TopologyInfo | null>(null);
  const [backups, setBackups] = useState<BackupFile[]>([]);
  const [backupDir, setBackupDir] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, bRes] = await Promise.all([
        fetch("/api/settings"),
        fetch("/api/backup"),
      ]);
      const [sJson, bJson] = await Promise.all([sRes.json(), bRes.json()]);
      setSettings(sJson.settings);
      setTopology(sJson.topology);
      setBackups(bJson.backups || []);
      setBackupDir(bJson.backupDir || "");
    } catch {
      toast.error("Failed to load settings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setSettings(json.settings);
      toast.success("Business settings saved!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function createBackup() {
    setBackingUp(true);
    try {
      const res = await fetch("/api/backup", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(`Backup created: ${json.backup.filename}`);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Backup failed");
    } finally {
      setBackingUp(false);
    }
  }

  async function confirmRestore() {
    if (!restoreTarget) return;
    setRestoring(true);
    try {
      const res = await fetch("/api/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename: restoreTarget }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      toast.success(`Database restored from ${restoreTarget}`);
      setRestoreTarget(null);
      loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Restore failed");
    } finally {
      setRestoring(false);
    }
  }

  async function deleteBackup(filename: string) {
    try {
      const res = await fetch(`/api/backup?filename=${encodeURIComponent(filename)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      toast.success("Backup deleted");
      loadAll();
    } catch {
      toast.error("Failed to delete backup");
    }
  }

  if (loading || !settings) return <LoadingSpinner label="Loading settings & backup status..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Database Backup"
        subtitle="Configure SST Techno-Creatives invoice details, bank info, and local MongoDB backups."
      />

      {/* Database Topology Status */}
      {topology && (
        <div className="card flex flex-col gap-3 border-l-4 border-l-brand-600 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-brand-700">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-navy-900">
                  MongoDB Database: {topology.dbName}
                </h2>
                <Badge tone={topology.isReplicaSet ? "emerald" : "blue"}>
                  {topology.isReplicaSet ? "Replica Set" : "Standalone"}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">{topology.topologyLabel}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            Connected
          </div>
        </div>
      )}

      {/* Business Settings Form */}
      <form onSubmit={saveSettings} className="card space-y-5 p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="text-base font-bold text-navy-900">
            Business Details (Displayed on A4 Invoices &amp; Quotations)
          </h2>
          <Button type="submit" loading={saving}>
            <Save className="h-4 w-4" />
            Save Settings
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label-text">Business Name</label>
            <input
              required
              value={settings.businessName}
              onChange={(e) => setSettings({ ...settings, businessName: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Proprietor Name</label>
            <input
              required
              value={settings.proprietor}
              onChange={(e) => setSettings({ ...settings, proprietor: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Tagline</label>
            <input
              value={settings.tagline}
              onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Primary Phone</label>
            <input
              required
              value={settings.phonePrimary}
              onChange={(e) => setSettings({ ...settings, phonePrimary: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Secondary Phone</label>
            <input
              value={settings.phoneSecondary}
              onChange={(e) => setSettings({ ...settings, phoneSecondary: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Email</label>
            <input
              type="email"
              required
              value={settings.email}
              onChange={(e) => setSettings({ ...settings, email: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Shop Address</label>
            <input
              required
              value={settings.address}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">GSTIN (Optional)</label>
            <input
              value={settings.gstNumber}
              onChange={(e) => setSettings({ ...settings, gstNumber: e.target.value.toUpperCase() })}
              className="input-field uppercase"
              placeholder="33XXXXX0000X1Z5"
            />
          </div>
          <div>
            <label className="label-text">Invoice Prefix</label>
            <input
              required
              value={settings.invoicePrefix}
              onChange={(e) =>
                setSettings({ ...settings, invoicePrefix: e.target.value.toUpperCase() })
              }
              className="input-field uppercase"
            />
          </div>
          <div>
            <label className="label-text">Quotation Prefix</label>
            <input
              required
              value={settings.quotationPrefix}
              onChange={(e) =>
                setSettings({ ...settings, quotationPrefix: e.target.value.toUpperCase() })
              }
              className="input-field uppercase"
            />
          </div>
          <div>
            <label className="label-text">State</label>
            <input
              value={settings.state}
              onChange={(e) => setSettings({ ...settings, state: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <h3 className="mb-3 text-sm font-bold text-navy-900">
            Bank / UPI Payment Details (Invoice Footer)
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label-text">Bank Name</label>
              <input
                value={settings.bankName}
                onChange={(e) => setSettings({ ...settings, bankName: e.target.value })}
                className="input-field"
                placeholder="e.g., State Bank of India"
              />
            </div>
            <div>
              <label className="label-text">Account Number</label>
              <input
                value={settings.accountNumber}
                onChange={(e) => setSettings({ ...settings, accountNumber: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">IFSC Code</label>
              <input
                value={settings.ifscCode}
                onChange={(e) => setSettings({ ...settings, ifscCode: e.target.value.toUpperCase() })}
                className="input-field uppercase"
              />
            </div>
            <div>
              <label className="label-text">Branch</label>
              <input
                value={settings.branch}
                onChange={(e) => setSettings({ ...settings, branch: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">UPI ID</label>
              <input
                value={settings.upiId}
                onChange={(e) => setSettings({ ...settings, upiId: e.target.value })}
                className="input-field"
                placeholder="sst@upi"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <label className="label-text">Default Terms &amp; Conditions (one per line)</label>
          <textarea
            rows={4}
            value={settings.termsAndConditions}
            onChange={(e) => setSettings({ ...settings, termsAndConditions: e.target.value })}
            className="input-field text-xs leading-relaxed"
          />
        </div>
      </form>

      {/* Local MongoDB Backup & Restore */}
      <div className="card space-y-4 p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-navy-900">
              Manual MongoDB Backup &amp; Restore
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Stored locally in protected directory:{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-navy-900">
                {backupDir || "backups/"}
              </code>
            </p>
          </div>
          <Button variant="navy" onClick={createBackup} loading={backingUp}>
            <HardDriveDownload className="h-4 w-4" />
            Create Backup Now
          </Button>
        </div>

        {backups.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-xs text-slate-500">
            No backups created yet. Click &quot;Create Backup Now&quot; to save a snapshot of all MongoDB collections.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50">
                <tr>
                  <th className="table-header-cell">Backup Filename</th>
                  <th className="table-header-cell">Created At</th>
                  <th className="table-header-cell text-right">Size</th>
                  <th className="table-header-cell text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {backups.map((b) => (
                  <tr key={b.filename} className="hover:bg-slate-50/70">
                    <td className="table-body-cell font-mono font-semibold text-navy-900">
                      {b.filename}
                    </td>
                    <td className="table-body-cell text-slate-500">
                      {formatDate(b.createdAt, "dd MMM yyyy, hh:mm:ss a")}
                    </td>
                    <td className="table-body-cell text-right tabular-nums text-slate-600">
                      {(b.sizeBytes / 1024).toFixed(1)} KB
                    </td>
                    <td className="table-body-cell">
                      <div className="flex items-center justify-end gap-1.5">
                        <a
                          href={`/api/backup/download/${encodeURIComponent(b.filename)}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-brand-700"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </a>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setRestoreTarget(b.filename)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restore
                        </Button>
                        <button
                          onClick={() => deleteBackup(b.filename)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete backup"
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

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        onClose={() => setRestoreTarget(null)}
        onConfirm={confirmRestore}
        title="Restore Database Backup"
        message={`This will replace current database collections with the snapshot from "${restoreTarget}". Please make sure you have a recent backup before restoring.`}
        confirmText="Restore Database"
        loading={restoring}
      />
    </div>
  );
}

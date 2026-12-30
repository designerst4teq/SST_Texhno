import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import connectDB from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/utils";
import { getBackupDir, SAFE_BACKUP_FILENAME } from "@/lib/backup";
const OID_KEY_HINTS = new Set([
  "_id",
  "customer",
  "product",
  "service",
  "invoice",
  "refId",
  "sourceQuotation",
  "convertedInvoice",
  "createdBy",
  "recordedBy",
  "performedBy",
  "referenceId",
]);

function reviveBson(value: unknown, key?: string): unknown {
  if (Array.isArray(value)) {
    return value.map((v) => reviveBson(v));
  }
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj);
    if (keys.length === 1 && typeof obj.$oid === "string" && mongoose.Types.ObjectId.isValid(obj.$oid)) {
      return new mongoose.Types.ObjectId(obj.$oid);
    }
    if (keys.length === 1 && typeof obj.$date === "string") {
      return new Date(obj.$date);
    }
    const revived: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      revived[k] = reviveBson(v, k);
    }
    return revived;
  }
  if (typeof value === "string" && key) {
    if (OID_KEY_HINTS.has(key) && /^[a-f0-9]{24}$/i.test(value)) {
      return new mongoose.Types.ObjectId(value);
    }
    if (
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value) &&
      (key.endsWith("At") || key.endsWith("Date") || key === "validUntil")
    ) {
      const d = new Date(value);
      if (!Number.isNaN(d.getTime())) return d;
    }
  }
  return value;
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const filename = String(body.filename || "");
    if (!SAFE_BACKUP_FILENAME.test(filename)) {
      return NextResponse.json({ error: "Invalid backup filename" }, { status: 400 });
    }

    const filePath = path.join(getBackupDir(), filename);
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);

    if (!parsed || typeof parsed.collections !== "object") {
      return NextResponse.json({ error: "Invalid backup file format" }, { status: 400 });
    }

    await connectDB();
    const db = mongoose.connection.db;
    if (!db) throw new Error("Database connection not ready");

    const restoredCounts: Record<string, number> = {};

    for (const [colName, docs] of Object.entries(parsed.collections)) {
      if (colName.startsWith("system.") || !Array.isArray(docs)) continue;
      // Preserve current admin users if backup has none to avoid locking out user
      if (colName === "users" && docs.length === 0) continue;

      const collection = db.collection(colName);
      await collection.deleteMany({});
      if (docs.length > 0) {
        const revivedDocs = docs.map((d) => reviveBson(d) as Record<string, unknown>);
        await collection.insertMany(revivedDocs);
      }
      restoredCounts[colName] = docs.length;
    }

    return NextResponse.json({
      ok: true,
      restoredFrom: filename,
      restoredCounts,
    });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to restore database backup") },
      { status: 500 }
    );
  }
}

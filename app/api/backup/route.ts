import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import connectDB from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/utils";
import { getBackupDir, SAFE_BACKUP_FILENAME } from "@/lib/backup";
import { format } from "date-fns";

// Serialize MongoDB documents preserving ObjectIds & Dates safely using EJSON
function serializeDocs(docs: unknown[]) {
  return JSON.parse(JSON.stringify(docs));
}

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const backupDir = getBackupDir();
    await fs.mkdir(backupDir, { recursive: true });
    const entries = await fs.readdir(backupDir, { withFileTypes: true });
    const files = [];

    for (const entry of entries) {
      if (entry.isFile() && SAFE_BACKUP_FILENAME.test(entry.name)) {
        const fullPath = path.join(backupDir, entry.name);
        const stat = await fs.stat(fullPath);
        files.push({
          filename: entry.name,
          sizeBytes: stat.size,
          createdAt: stat.birthtime.toISOString(),
        });
      }
    }

    files.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return NextResponse.json({ backups: files, backupDir });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to list backups") },
      { status: 500 }
    );
  }
}

export async function POST() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await connectDB();
    const db = mongoose.connection.db;
    if (!db) throw new Error("Database connection not ready");

    const collections = await db.listCollections().toArray();
    const dump: Record<string, unknown[]> = {};

    for (const col of collections) {
      if (col.name.startsWith("system.")) continue;
      const docs = await db.collection(col.name).find({}).toArray();
      dump[col.name] = serializeDocs(
        docs.map((doc) => {
          // Tag ObjectId & Date fields so restore revives exact BSON types
          const out: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(doc)) {
            if (v instanceof mongoose.Types.ObjectId) {
              out[k] = { $oid: v.toString() };
            } else if (v instanceof Date) {
              out[k] = { $date: v.toISOString() };
            } else {
              out[k] = v;
            }
          }
          return out;
        })
      );
    }

    const payload = {
      app: "SST Techno-Creatives Billing",
      version: 1,
      createdAt: new Date().toISOString(),
      createdBy: auth.session.email,
      database: db.databaseName,
      collectionCounts: Object.fromEntries(
        Object.entries(dump).map(([k, v]) => [k, v.length])
      ),
      collections: dump,
    };

    const backupDir = getBackupDir();
    await fs.mkdir(backupDir, { recursive: true });
    const stamp = format(new Date(), "yyyy-MM-dd_HH-mm-ss");
    const filename = `sst-backup-${stamp}.json`;
    const filePath = path.join(backupDir, filename);

    await fs.writeFile(filePath, JSON.stringify(payload, null, 2), "utf8");
    const stat = await fs.stat(filePath);

    return NextResponse.json(
      {
        backup: {
          filename,
          sizeBytes: stat.size,
          createdAt: payload.createdAt,
          collectionCounts: payload.collectionCounts,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to create database backup") },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const filename = searchParams.get("filename") || "";
    if (!SAFE_BACKUP_FILENAME.test(filename)) {
      return NextResponse.json({ error: "Invalid backup filename" }, { status: 400 });
    }
    const filePath = path.join(getBackupDir(), filename);
    await fs.unlink(filePath);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to delete backup") },
      { status: 500 }
    );
  }
}

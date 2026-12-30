import type { ClientSession } from "mongoose";
import { Counter } from "@/models/Counter";
import { BusinessSettings } from "@/models/BusinessSettings";
import { BUSINESS_DEFAULTS } from "./constants";

async function nextSequence(key: string, session?: ClientSession | null): Promise<number> {
  const options = session ? { new: true, upsert: true, session } : { new: true, upsert: true };
  const counter = await Counter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    options
  );
  if (!counter) {
    throw new Error(`Failed to increment sequence counter "${key}"`);
  }
  return counter.seq;
}

export async function getBusinessSettings(session?: ClientSession | null) {
  const query = BusinessSettings.findOne({ key: "default" });
  if (session) query.session(session);
  const existing = await query.lean();
  if (existing) return existing;

  const created = await BusinessSettings.findOneAndUpdate(
    { key: "default" },
    { $setOnInsert: { key: "default", ...BUSINESS_DEFAULTS } },
    { new: true, upsert: true, session: session || undefined }
  ).lean();
  return created!;
}

export async function generateCustomerId(session?: ClientSession | null): Promise<string> {
  const seq = await nextSequence("customer", session);
  return `CUST-${String(seq).padStart(4, "0")}`;
}

export async function generateInvoiceNumber(session?: ClientSession | null): Promise<string> {
  const settings = await getBusinessSettings(session);
  const year = new Date().getFullYear();
  const prefix = (settings.invoicePrefix || "SST-INV").toUpperCase().trim();
  const seq = await nextSequence(`invoice_${year}`, session);
  return `${prefix}-${year}-${String(seq).padStart(4, "0")}`;
}

export async function generateQuotationNumber(session?: ClientSession | null): Promise<string> {
  const settings = await getBusinessSettings(session);
  const year = new Date().getFullYear();
  const prefix = (settings.quotationPrefix || "SST-QT").toUpperCase().trim();
  const seq = await nextSequence(`quotation_${year}`, session);
  return `${prefix}-${year}-${String(seq).padStart(4, "0")}`;
}

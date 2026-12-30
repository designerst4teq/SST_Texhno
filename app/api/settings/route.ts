import { NextResponse } from "next/server";
import connectDB, { getMongoTopologyInfo } from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { BusinessSettings } from "@/models/BusinessSettings";
import { getBusinessSettings } from "@/lib/counters";
import { businessSettingsSchema } from "@/lib/validations";
import { getErrorMessage } from "@/lib/utils";

export async function GET() {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await connectDB();
    const [settings, topology] = await Promise.all([
      getBusinessSettings(),
      getMongoTopologyInfo(),
    ]);
    return NextResponse.json({ settings, topology });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to fetch settings") },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const parsed = businessSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings data" },
        { status: 400 }
      );
    }

    await connectDB();
    const settings = await BusinessSettings.findOneAndUpdate(
      { key: "default" },
      { $set: { key: "default", ...parsed.data } },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    return NextResponse.json({ settings });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to update settings") },
      { status: 500 }
    );
  }
}

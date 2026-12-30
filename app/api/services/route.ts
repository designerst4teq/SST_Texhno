import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import { requireAuth } from "@/lib/auth";
import { Service } from "@/models/Service";
import { serviceSchema } from "@/lib/validations";
import { escapeRegex, getErrorMessage } from "@/lib/utils";

export async function GET(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") || "").trim();
    const category = (searchParams.get("category") || "").trim();

    const filter: Record<string, unknown> = { isActive: true };
    if (search) {
      filter.$or = [
        { name: { $regex: escapeRegex(search), $options: "i" } },
        { sacCode: { $regex: escapeRegex(search), $options: "i" } },
        { description: { $regex: escapeRegex(search), $options: "i" } },
      ];
    }
    if (category && category !== "All") {
      filter.category = category;
    }

    const services = await Service.find(filter).sort({ createdAt: -1 }).lean();
    return NextResponse.json({ services });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to fetch services") },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const parsed = serviceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid service data" },
        { status: 400 }
      );
    }

    await connectDB();
    const service = await Service.create({
      ...parsed.data,
      sacCode: parsed.data.sacCode || "",
      description: parsed.data.description || "",
      isActive: true,
    });

    return NextResponse.json({ service }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Failed to create service") },
      { status: 500 }
    );
  }
}

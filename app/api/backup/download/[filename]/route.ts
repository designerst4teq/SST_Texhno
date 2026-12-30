import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { requireAuth } from "@/lib/auth";
import { getErrorMessage } from "@/lib/utils";
import { getBackupDir, SAFE_BACKUP_FILENAME } from "@/lib/backup";

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { filename } = await context.params;
    if (!SAFE_BACKUP_FILENAME.test(filename)) {
      return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
    }

    const filePath = path.join(getBackupDir(), filename);
    const content = await fs.readFile(filePath, "utf8");

    return new NextResponse(content, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: getErrorMessage(error, "Backup file not found") },
      { status: 404 }
    );
  }
}

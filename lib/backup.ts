import path from "node:path";

export const SAFE_BACKUP_FILENAME = /^sst-backup-[\w-]+\.json$/;

export function getBackupDir(): string {
  const configured = process.env.BACKUP_DIR || "backups";
  return path.isAbsolute(configured)
    ? configured
    : path.join(process.cwd(), configured);
}

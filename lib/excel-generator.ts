"use client";

import * as XLSX from "xlsx";

export function exportToExcel(
  sheetName: string,
  headers: string[],
  rows: (string | number)[][],
  fileName: string
): void {
  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const colWidths = headers.map((header, idx) => {
    const maxLen = Math.max(
      header.length,
      ...rows.map((r) => String(r[idx] ?? "").length)
    );
    return { wch: Math.min(Math.max(maxLen + 3, 12), 40) };
  });
  worksheet["!cols"] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${fileName}.xlsx`);
}

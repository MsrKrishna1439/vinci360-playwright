import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

/** One Excel row keyed by header. `__row` holds the Excel row number. */
export type Row = Record<string, string>;

/**
 * Reads a sheet synchronously (row 1 = headers) so tests can be generated per row
 * at collection time. Values are trimmed strings; empty cells become ''; blank rows are skipped.
 */
export function readSheet(filePath: string, sheetName: string): Row[] {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Excel file not found: ${filePath}`);
  }
  try {
    const out = execFileSync(
      process.execPath,
      [path.join(__dirname, 'excelToJson.js'), filePath, sheetName],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    return JSON.parse(out) as Row[];
  } catch (err) {
    const e = err as { stderr?: string; message: string };
    throw new Error(`Could not read ${filePath}: ${e.stderr?.trim() || e.message}`);
  }
}

/** Splits a multi-value cell like "Group A; Group B" into ['Group A', 'Group B']. */
export function splitList(value: string | undefined): string[] {
  return (value ?? '')
    .split(/[;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

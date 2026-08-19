import path from "node:path";
import { mkdir } from "node:fs/promises";

export const DATA_DIR = path.join(/* turbopackIgnore: true */ process.cwd(), ".data");
export const DATABASE_PATH = path.join(DATA_DIR, "valuelens.db");
export const RUNS_DIR = path.join(DATA_DIR, "runs");

export async function ensureDataDirs() {
  await mkdir(RUNS_DIR, { recursive: true });
}

export function runDirectory(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid analysis identifier");
  const target = path.resolve(RUNS_DIR, id);
  if (!target.startsWith(`${RUNS_DIR}${path.sep}`)) throw new Error("Unsafe run path");
  return target;
}

import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const dataDir = path.resolve(process.cwd(), ".data");
mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, "valuelens.db"));
const report = JSON.parse(readFileSync(new URL("../fixtures/example-analysis.json", import.meta.url), "utf8"));
const id = randomUUID();
const now = new Date().toISOString();

db.prepare(`
  INSERT INTO analyses (
    id, parent_analysis_id, ticker, company_name, provider, provider_version, model,
    prompt_version, notes, status, created_at, updated_at, started_at, completed_at,
    error, report_json, margin_warning, raw_output_path
  ) VALUES (?, NULL, ?, ?, ?, ?, NULL, ?, NULL, 'completed', ?, ?, ?, ?, NULL, ?, 0, NULL)
`).run(id, report.company.ticker, report.company.name, report.metadata.provider, report.metadata.cliVersion, report.metadata.promptVersion, now, now, now, now, JSON.stringify(report));
db.prepare("INSERT INTO analysis_events (analysis_id, status, message, created_at) VALUES (?, 'completed', 'Demo analysis seeded', ?)").run(id, now);
db.close();
console.log(id);

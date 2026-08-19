import type BetterSqlite3 from "better-sqlite3";

const ACTIVE_STATUSES = ["queued", "preparing", "researching", "analyzing", "validating"] as const;

export function isProcessAlive(pid: number) {
  if (!Number.isSafeInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

export function recoverOrphanedAnalyses(
  sqlite: BetterSqlite3.Database,
  options: { now?: string; processIsAlive?: (pid: number) => boolean } = {},
) {
  const now = options.now ?? new Date().toISOString();
  const processIsAlive = options.processIsAlive ?? isProcessAlive;
  const placeholders = ACTIVE_STATUSES.map(() => "?").join(", ");
  const active = sqlite
    .prepare(`SELECT id, runner_pid AS runnerPid FROM analyses WHERE status IN (${placeholders})`)
    .all(...ACTIVE_STATUSES) as Array<{ id: string; runnerPid: number | null }>;
  const update = sqlite.prepare(`
    UPDATE analyses
    SET status = 'interrupted', updated_at = ?, completed_at = ?, runner_pid = NULL,
        error = 'The local server stopped before this analysis completed.'
    WHERE id = ? AND status IN (${placeholders})
  `);
  const addEvent = sqlite.prepare(`
    INSERT INTO analysis_events (analysis_id, status, message, created_at)
    VALUES (?, 'interrupted', 'Analysis interrupted after the local server stopped', ?)
  `);

  let recovered = 0;
  const recover = sqlite.transaction(() => {
    for (const analysis of active) {
      if (analysis.runnerPid !== null && processIsAlive(analysis.runnerPid)) continue;
      const result = update.run(now, now, analysis.id, ...ACTIVE_STATUSES);
      if (result.changes !== 1) continue;
      addEvent.run(analysis.id, now);
      recovered += 1;
    }
  });
  recover();
  return recovered;
}

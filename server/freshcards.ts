// Question cards left open by fresh scheduled runs (WorkflowJob.fresh): each card carries its run's session
// (ask.freshSession), and Task.freshCards keeps that run so an answer goes on in the session that asked.
// A task can have several fresh jobs, and a new run may start while an earlier job's card is still open
// (freeForRun allows pending 'ask'), so freshCards is a list, one entry per session, never a single slot
// a later run overwrites. Saved state from before the list holds one run object; it reads as a one-entry list.
import type { FreshRun } from './store.ts';

/** The runs whose cards still wait, oldest first. Old saved state (one run, not a list) counts as one entry. */
export function freshCardRuns(v: FreshRun | FreshRun[] | null | undefined): FreshRun[] {
  const runs = Array.isArray(v) ? v : v ? [v] : [];
  const seen = new Set<string>();
  return runs.filter((r) => r?.sessionId && !seen.has(r.sessionId) && seen.add(r.sessionId));
}

/** The list after a fresh run ends: entries whose card is no longer open drop out, and the run that just
 *  ended joins (or refreshes) its entry only while its own card still waits. Null when nothing waits. */
export function withFreshCard(v: FreshRun | FreshRun[] | null | undefined, run: FreshRun, openSessions: Set<string>): FreshRun[] | null {
  const kept = freshCardRuns(v).filter((r) => r.sessionId !== run.sessionId && openSessions.has(r.sessionId!));
  if (run.sessionId && openSessions.has(run.sessionId)) kept.push(run);
  return kept.length ? kept : null;
}

/** The run a card answer resumes (by the card's freshSession), and the list without it: the other jobs'
 *  cards keep waiting, entries whose card closed meanwhile drop out. */
export function takeFreshCard(v: FreshRun | FreshRun[] | null | undefined, sessionId: string | undefined, openSessions: Set<string>): { run: FreshRun | null; rest: FreshRun[] | null } {
  const runs = freshCardRuns(v);
  const run = sessionId ? runs.find((r) => r.sessionId === sessionId) ?? null : null;
  const rest = runs.filter((r) => r !== run && openSessions.has(r.sessionId!));
  return { run, rest: rest.length ? rest : null };
}

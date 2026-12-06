import { isExpired, type Job } from "./jobs";
import type { ApplicationStatus, TrackingState } from "./tracking";

export type SortKey = "closing" | "salary" | "employer";
export type Ranked = { group: Job[]; state: TrackingState };

// Furthest-along applications first; finished outcomes sink to the bottom.
const STAGE_RANK: Record<ApplicationStatus, number> = {
  offer: 0, interview: 1, assessment_centre: 2, online_assessment: 3, applied: 4, "": 5, withdrawn: 6, rejected: 7,
};

export function salaryValue(s: string): number { return Number(s.match(/[\d,]+/)?.[0]?.replace(/,/g, "")) || 0; }

function bySort(a: Job, b: Job, sort: SortKey): number {
  if (sort === "salary") return salaryValue(b.salary) - salaryValue(a.salary);
  if (sort === "employer") return a.company.localeCompare(b.company);
  // Roles without a closing date go after dated ones (avoids Infinity - Infinity = NaN).
  if (a.closingAt === null || b.closingAt === null) return a.closingAt === b.closingAt ? 0 : a.closingAt === null ? 1 : -1;
  return a.closingAt - b.closingAt;
}

// Deterministic ranking: tab-specific tiers first, then the chosen sort, then stable tie-breakers.
export function compareRanked(a: Ranked, b: Ranked, tab: string, sort: SortKey, now = Date.now()): number {
  const ja = a.group[0], jb = b.group[0];
  if (tab === "applied") {
    const stage = STAGE_RANK[a.state.applicationStatus] - STAGE_RANK[b.state.applicationStatus];
    if (stage) return stage;
  }
  if (tab !== "new") {
    const closed = Number(a.group.every(j => isExpired(j, now))) - Number(b.group.every(j => isExpired(j, now)));
    if (closed) return closed;
    if (tab === "reviewed") {
      // Actively tracked roles rank above ones that were only opened or dismissed.
      const tracked = (s: TrackingState) => s.applicationStatus ? 0 : s.shortlisted ? 1 : 2;
      const t = tracked(a.state) - tracked(b.state);
      if (t) return t;
    }
  }
  return bySort(ja, jb, sort) || bySort(ja, jb, "closing") || ja.company.localeCompare(jb.company) || ja.title.localeCompare(jb.title) || ja.id.localeCompare(jb.id);
}

export function rankGroups(items: Ranked[], tab: string, sort: SortKey, now = Date.now()): Ranked[] {
  return [...items].sort((a, b) => compareRanked(a, b, tab, sort, now));
}

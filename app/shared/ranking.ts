import type { Job } from "./jobs";
import type { TrackingTimes } from "./tracking";

export type SortKey = "recent" | "closing" | "salary" | "employer";
export type Ranked = { group: Job[]; times: TrackingTimes };

export function salaryValue(s: string): number { return Number(s.match(/[\d,]+/)?.[0]?.replace(/,/g, "")) || 0; }

// When the role joined the list shown in this tab.
export function addedAt(times: TrackingTimes, tab: string): number {
  return tab === "saved" ? times.shortlistedAt : tab === "applied" ? times.appliedAt : times.reviewedAt;
}

function bySort(a: Job, b: Job, sort: Exclude<SortKey, "recent">): number {
  if (sort === "salary") return salaryValue(b.salary) - salaryValue(a.salary);
  if (sort === "employer") return a.company.localeCompare(b.company);
  // Roles without a closing date go after dated ones (avoids Infinity - Infinity = NaN).
  if (a.closingAt === null || b.closingAt === null) return a.closingAt === b.closingAt ? 0 : a.closingAt === null ? 1 : -1;
  return a.closingAt - b.closingAt;
}

// Deterministic order: the chosen sort, then stable tie-breakers.
export function compareRanked(a: Ranked, b: Ranked, tab: string, sort: SortKey): number {
  const ja = a.group[0], jb = b.group[0];
  const primary = sort === "recent" ? (tab === "new" ? 0 : addedAt(b.times, tab) - addedAt(a.times, tab)) : bySort(ja, jb, sort);
  return primary || bySort(ja, jb, "closing") || ja.company.localeCompare(jb.company) || ja.title.localeCompare(jb.title) || ja.id.localeCompare(jb.id);
}

export function rankGroups<T extends Ranked>(items: T[], tab: string, sort: SortKey): T[] {
  return [...items].sort((a, b) => compareRanked(a, b, tab, sort));
}

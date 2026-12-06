import test from "node:test";
import assert from "node:assert/strict";
import { rankGroups, type Ranked } from "../app/shared/ranking.ts";
import type { Job } from "../app/shared/jobs.ts";
import type { TrackingTimes } from "../app/shared/tracking.ts";

const now = Date.parse("2026-12-06");
const day = 86400000;
const job = (id: string, closingAt: number | null, extra: Partial<Job> = {}): Job => ({ id, source: "gov", title: "Software Engineer", company: id, location: "Manchester", salary: "", closing: "", closingAt, start: "", url: id, course: "", posted: "", interest: false, ...extra });
const t = (s: Partial<TrackingTimes> = {}): TrackingTimes => ({ reviewedAt: 0, shortlistedAt: 0, appliedAt: 0, ...s });
const ids = (r: Ranked[]) => r.map(x => x.group[0].id);

test("undated roles never scramble the closing-date order", () => {
  const items = [job("a", null), job("b", now + 5 * day), job("c", null), job("d", now + 2 * day), job("e", now + 9 * day)].map(j => ({ group: [j], times: t() }));
  for (let i = 0; i < 5; i++) {
    const shuffled = [...items].sort(() => Math.random() - 0.5);
    assert.deepEqual(ids(rankGroups(shuffled, "reviewed", "closing")), ["d", "b", "e", "a", "c"]);
  }
});
test("recently added puts the newest addition to each list first", () => {
  const items = [
    { group: [job("a", now + day)], times: t({ reviewedAt: 3, shortlistedAt: 1, appliedAt: 2 }) },
    { group: [job("b", now + day)], times: t({ reviewedAt: 1, shortlistedAt: 3, appliedAt: 1 }) },
    { group: [job("c", now + day)], times: t({ reviewedAt: 2, shortlistedAt: 2, appliedAt: 3 }) },
  ];
  assert.deepEqual(ids(rankGroups(items, "reviewed", "recent")), ["a", "c", "b"]);
  assert.deepEqual(ids(rankGroups(items, "saved", "recent")), ["b", "c", "a"]);
  assert.deepEqual(ids(rankGroups(items, "applied", "recent")), ["c", "a", "b"]);
});

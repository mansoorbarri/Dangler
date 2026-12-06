import test from "node:test";
import assert from "node:assert/strict";
import { rankGroups, type Ranked } from "../app/shared/ranking.ts";
import type { Job } from "../app/shared/jobs.ts";
import type { TrackingState } from "../app/shared/tracking.ts";

const now = Date.parse("2026-12-06");
const day = 86400000;
const job = (id: string, closingAt: number | null, extra: Partial<Job> = {}): Job => ({ id, source: "gov", title: "Software Engineer", company: id, location: "Manchester", salary: "", closing: "", closingAt, start: "", url: id, course: "", posted: "", interest: false, ...extra });
const st = (s: Partial<TrackingState> = {}): TrackingState => ({ shortlisted: false, applicationStatus: "", viewed: true, ...s });
const ids = (r: Ranked[]) => r.map(x => x.group[0].id);

test("undated roles never scramble the closing-date order", () => {
  const items = [job("a", null), job("b", now + 5 * day), job("c", null), job("d", now + 2 * day), job("e", now + 9 * day)].map(j => ({ group: [j], state: st() }));
  for (let i = 0; i < 5; i++) {
    const shuffled = [...items].sort(() => Math.random() - 0.5);
    assert.deepEqual(ids(rankGroups(shuffled, "reviewed", "closing", now)), ["d", "b", "e", "a", "c"]);
  }
});
test("closed roles sink below open ones in tracked tabs", () => {
  const items = [{ group: [job("old", now - 10 * day)], state: st({ shortlisted: true }) }, { group: [job("open", now + 30 * day)], state: st({ shortlisted: true }) }];
  assert.deepEqual(ids(rankGroups(items, "saved", "closing", now)), ["open", "old"]);
});
test("reviewed ranks applied, then shortlisted, then merely seen", () => {
  const items = [{ group: [job("seen", now + day)], state: st() }, { group: [job("short", now + 3 * day)], state: st({ shortlisted: true }) }, { group: [job("app", now + 9 * day)], state: st({ applicationStatus: "applied" }) }];
  assert.deepEqual(ids(rankGroups(items, "reviewed", "closing", now)), ["app", "short", "seen"]);
});
test("applied ranks by furthest stage, outcomes last", () => {
  const items = (["rejected", "applied", "offer", "interview", "withdrawn", "online_assessment"] as const).map(s => ({ group: [job(s, now + day)], state: st({ applicationStatus: s }) }));
  assert.deepEqual(ids(rankGroups(items, "applied", "closing", now)), ["offer", "interview", "online_assessment", "applied", "withdrawn", "rejected"]);
});

export const APPLICATION_STAGES = [
  { value: "applied", label: "Applied" },
  { value: "online_assessment", label: "Online assessment" },
  { value: "assessment_centre", label: "Assessment centre (AC)" },
  { value: "interview", label: "Interview" },
  { value: "offer", label: "Offer received" },
  { value: "rejected", label: "Rejected" },
  { value: "withdrawn", label: "Withdrawn" },
] as const;
export type ApplicationStatus = "" | typeof APPLICATION_STAGES[number]["value"];
export type TrackingRecord = {
  status?: string;
  shortlisted?: boolean;
  applicationStatus?: string;
  viewed?: boolean;
  reviewedAt?: number;
  shortlistedAt?: number;
  appliedAt?: number;
  createdAt?: string;
  updatedAt?: string;
};
export type TrackingState = { shortlisted: boolean; applicationStatus: ApplicationStatus; viewed: boolean };
export function isApplicationStatus(value: string): value is ApplicationStatus {
  return value === "" || APPLICATION_STAGES.some(stage => stage.value === value);
}
export function trackingState(record: TrackingRecord): TrackingState {
  const applicationStatus = record.applicationStatus ?? (record.status === "applied" ? "applied" : "");
  return {
    shortlisted: record.shortlisted ?? record.status === "saved",
    applicationStatus: isApplicationStatus(applicationStatus) ? applicationStatus : "",
    viewed: record.viewed ?? false,
  };
}
export function mergeTracking(records: TrackingRecord[]): TrackingState {
  const ordered = [...records].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  return {
    shortlisted: records.some(record => trackingState(record).shortlisted),
    applicationStatus: ordered.map(trackingState).find(state => state.applicationStatus)?.applicationStatus || "",
    viewed: records.some(record => trackingState(record).viewed),
  };
}
export function updateTracking(state: TrackingState, field: string, value: string): TrackingState {
  if (field === "shortlisted" && ["true", "false"].includes(value)) return { ...state, shortlisted: value === "true" };
  if (field === "applicationStatus" && isApplicationStatus(value)) return { ...state, applicationStatus: value };
  if (field === "viewed" && ["true", "false"].includes(value)) return { ...state, viewed: value === "true" };
  throw new Error("Invalid tracking update.");
}
export function stageLabel(status: ApplicationStatus): string {
  return APPLICATION_STAGES.find(stage => stage.value === status)?.label || "Not applied";
}
// A role is new until it has been opened, dismissed, shortlisted or given an application status.
export function isReviewed(state: TrackingState): boolean {
  return state.viewed || state.shortlisted || !!state.applicationStatus;
}
// When a role joined each tracked list, in epoch ms (0 when it isn't in that list).
export type TrackingTimes = { reviewedAt: number; shortlistedAt: number; appliedAt: number };
export function trackingTimes(records: TrackingRecord[]): TrackingTimes {
  const times: TrackingTimes = { reviewedAt: 0, shortlistedAt: 0, appliedAt: 0 };
  for (const record of records) {
    const state = trackingState(record);
    // Rows written before timestamps existed fall back to the row's own write time.
    const fallback = Date.parse(record.updatedAt || record.createdAt || "") || 0;
    if (isReviewed(state)) times.reviewedAt = Math.max(times.reviewedAt, record.reviewedAt || fallback);
    if (state.shortlisted) times.shortlistedAt = Math.max(times.shortlistedAt, record.shortlistedAt || fallback);
    if (state.applicationStatus) times.appliedAt = Math.max(times.appliedAt, record.appliedAt || fallback);
  }
  return times;
}
// Stamp a list's time when a role enters it; keep it while the role stays; clear it when the role leaves.
export function stampTimes(before: TrackingState, after: TrackingState, times: TrackingTimes, now = Date.now()): TrackingTimes {
  const stamp = (was: boolean, is: boolean, at: number) => !is ? 0 : was && at ? at : now;
  return {
    reviewedAt: stamp(isReviewed(before), isReviewed(after), times.reviewedAt),
    shortlistedAt: stamp(before.shortlisted, after.shortlisted, times.shortlistedAt),
    appliedAt: stamp(!!before.applicationStatus, !!after.applicationStatus, times.appliedAt),
  };
}

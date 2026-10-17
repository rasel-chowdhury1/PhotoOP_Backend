import { QuickShootTimePreference } from "./quickShootRequest.interface";

// single source of truth for each time-preference's clock range — referenced wherever
// a human-readable range is needed instead of hardcoding it per call site
export const QUICK_SHOOT_TIME_RANGES: Record<
  QuickShootTimePreference,
  { startTime: string; endTime: string } | null
> = {
  [QuickShootTimePreference.FLEXIBLE]: null,
  [QuickShootTimePreference.MORNING]: { startTime: "08:00", endTime: "12:00" },
  [QuickShootTimePreference.AFTERNOON]: { startTime: "12:00", endTime: "16:00" },
  [QuickShootTimePreference.EVENING]: { startTime: "16:00", endTime: "20:00" },
};

// the Booking model requires concrete startTime/endTime strings, but "flexible" has no
// fixed range by definition — falls back to the full morning-through-evening span
export const resolveQuickShootTimeRange = (
  timePreference: QuickShootTimePreference
): { startTime: string; endTime: string } =>
  QUICK_SHOOT_TIME_RANGES[timePreference] ?? { startTime: "08:00", endTime: "20:00" };

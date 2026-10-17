import cron from "node-cron";
import QuickShootRequest from "./quickShootRequest.model";
import { QuickShootRequestStatus } from "./quickShootRequest.interface";

// flips any still-OPEN request whose requested shoot date has passed to EXPIRED, so it
// stops accepting new offers. Requests already past OPEN (offer selected / paid /
// confirmed / cancelled) are untouched — expiry only applies to "nobody responded in time".
export const expireOverdueQuickShootRequests = async (): Promise<number> => {
  const result = await QuickShootRequest.updateMany(
    {
      status: QuickShootRequestStatus.OPEN,
      date: { $lt: new Date() },
    },
    { $set: { status: QuickShootRequestStatus.EXPIRED } }
  );

  return result.modifiedCount;
};

// runs hourly, matching the other sweep crons' cadence (wallet.cron.ts, booking.cron.ts)
export const startExpireQuickShootRequestsCron = () => {
  cron.schedule("0 * * * *", async () => {
    try {
      const expiredCount = await expireOverdueQuickShootRequests();
      if (expiredCount > 0) {
        console.log(`[quickShootRequest.cron] expired ${expiredCount} overdue Quick Shoot request(s)`);
      }
    } catch (error) {
      console.error("[quickShootRequest.cron] expireOverdueQuickShootRequests failed:", error);
    }
  });

  console.log("[quickShootRequest.cron] expire-overdue-requests cron registered (hourly)");
};

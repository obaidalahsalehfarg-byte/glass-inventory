// ══════════════════════════════════════════════════════════════════════
// ⏰ CRON SCHEDULER — Auto-sends daily & weekly reports
// Runs inside the Next.js process using setInterval
// ══════════════════════════════════════════════════════════════════════

import { sendScheduledReport } from "@/lib/scheduled-reports";

const g = globalThis as any;

// Prevent duplicate schedulers during hot reload
if (!g.__cronScheduler) {
  g.__cronScheduler = {
    initialized: false,
    dailyTimer: null as NodeJS.Timeout | null,
    weeklyTimer: null as NodeJS.Timeout | null,
  };
}

const cron = g.__cronScheduler;

function getNextOccurrence(hour: number, minute: number, dayOfWeek?: number): Date {
  const now = new Date();
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);

  if (dayOfWeek !== undefined) {
    // Find next occurrence of the specific day
    const daysUntil = (dayOfWeek - now.getDay() + 7) % 7;
    next.setDate(now.getDate() + (daysUntil === 0 && now > next ? 7 : daysUntil));
  } else {
    // Daily: if time has passed today, schedule for tomorrow
    if (now > next) {
      next.setDate(next.getDate() + 1);
    }
  }

  return next;
}

function scheduleDaily() {
  // Send daily report at 8 PM (20:00) local time
  const reportHour = parseInt(process.env.DAILY_REPORT_HOUR || "20");
  const reportMinute = parseInt(process.env.DAILY_REPORT_MINUTE || "0");

  const next = getNextOccurrence(reportHour, reportMinute);
  const delay = next.getTime() - Date.now();

  console.log(`⏰ Daily report scheduled for ${next.toLocaleString()} (in ${Math.round(delay / 60000)} min)`);

  cron.dailyTimer = setTimeout(async () => {
    console.log("📊 Sending daily report...");
    try {
      await sendScheduledReport("daily");
    } catch (e) {
      console.error("❌ Daily report failed:", e);
    }
    // Reschedule for tomorrow
    scheduleDaily();
  }, delay);
}

function scheduleWeekly() {
  // Send weekly report on Saturday at 10 AM
  const reportDay = parseInt(process.env.WEEKLY_REPORT_DAY || "6"); // 0=Sun, 6=Sat
  const reportHour = parseInt(process.env.WEEKLY_REPORT_HOUR || "10");

  const next = getNextOccurrence(reportHour, 0, reportDay);
  const delay = next.getTime() - Date.now();

  console.log(`⏰ Weekly report scheduled for ${next.toLocaleString()} (in ${Math.round(delay / 3600000)} hrs)`);

  cron.weeklyTimer = setTimeout(async () => {
    console.log("📊 Sending weekly report...");
    try {
      await sendScheduledReport("weekly");
    } catch (e) {
      console.error("❌ Weekly report failed:", e);
    }
    scheduleWeekly();
  }, delay);
}

export function initScheduler() {
  if (cron.initialized) return;
  cron.initialized = true;

  const enabled = process.env.ENABLE_SCHEDULED_REPORTS !== "false";
  if (!enabled) {
    console.log("⏰ Scheduled reports disabled (set ENABLE_SCHEDULED_REPORTS=true to enable)");
    return;
  }

  console.log("⏰ Initializing scheduled reports...");
  scheduleDaily();
  scheduleWeekly();
}

export function stopScheduler() {
  if (cron.dailyTimer) clearTimeout(cron.dailyTimer);
  if (cron.weeklyTimer) clearTimeout(cron.weeklyTimer);
  cron.initialized = false;
}

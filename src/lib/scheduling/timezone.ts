/**
 * Clinic-authoritative timezone utilities (defaulting to Asia/Kolkata).
 * Converts local clinic wall-clock dates/times to UTC ISO timestamps reliably
 * without relying on the browser's system timezone.
 */

export const DEFAULT_CLINIC_TIMEZONE = "Asia/Kolkata";

export function normalizeIndianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits;
}

/**
 * Formats a UTC Date into YYYY-MM-DD in the specified IANA timezone.
 */
export function formatDateInTz(date: Date, timeZone = DEFAULT_CLINIC_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * Formats a UTC Date into 24h HH:mm in the specified IANA timezone.
 */
export function formatTime24InTz(date: Date, timeZone = DEFAULT_CLINIC_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  let hour = parts.find((p) => p.type === "hour")?.value ?? "00";
  if (hour === "24") hour = "00";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hour}:${minute}`;
}

/**
 * Formats a UTC Date into a clean 12-hour clinic label e.g. "10:30 AM".
 */
export function formatTime12InTz(date: Date, timeZone = DEFAULT_CLINIC_TIMEZONE): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/**
 * Returns day-of-week 0 (Sun) - 6 (Sat) for a YYYY-MM-DD string in clinic timezone.
 */
export function getDayOfWeekFromYmd(dateYmd: string): number {
  const [y, m, d] = dateYmd.split("-").map(Number);
  const utc = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0));
  return utc.getUTCDay();
}

/**
 * Computes timezone offset in minutes between UTC and target IANA timezone at a given UTC instant.
 */
function getTimeZoneOffsetMinutes(utcDate: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = dtf.formatToParts(utcDate);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  let hour = Number(parts.find((p) => p.type === "hour")?.value);
  if (hour === 24) hour = 0;
  const minute = Number(parts.find((p) => p.type === "minute")?.value);
  const second = Number(parts.find((p) => p.type === "second")?.value);

  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  return Math.round((asUtc - utcDate.getTime()) / 60_000);
}

/**
 * Converts a local clinic date (YYYY-MM-DD) + time (HH:mm) in IANA `timeZone`
 * into an exact UTC Date instance (DST-aware).
 */
export function zonedDateTimeToUtc(
  dateYmd: string,
  timeHm: string,
  timeZone = DEFAULT_CLINIC_TIMEZONE
): Date {
  const [y, m, d] = dateYmd.split("-").map(Number);
  const [hh, mm] = timeHm.split(":").map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) {
    throw new Error(`Invalid local date/time: ${dateYmd} ${timeHm}`);
  }
  const approxUtc = new Date(Date.UTC(y, m - 1, d, hh, mm, 0, 0));
  const offsetMin = getTimeZoneOffsetMinutes(approxUtc, timeZone);
  const adjusted = new Date(approxUtc.getTime() - offsetMin * 60_000);
  // Second pass handles DST boundaries accurately
  const offsetMin2 = getTimeZoneOffsetMinutes(adjusted, timeZone);
  if (offsetMin2 !== offsetMin) {
    return new Date(approxUtc.getTime() - offsetMin2 * 60_000);
  }
  return adjusted;
}

export function addDaysToYmd(dateYmd: string, days: number): string {
  const [y, m, d] = dateYmd.split("-").map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function timeHmToMinutes(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTimeHm(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function minutesToTime12Label(totalMinutes: number): string {
  const h24 = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${period}`;
}

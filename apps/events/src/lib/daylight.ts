/**
 * Sunrise and sunset from the NOAA solar equations, in Atlantic/Reykjavik (UTC+0 all year).
 * https://gml.noaa.gov/grad/solcalc/solareqns.PDF
 */

const RAD = Math.PI / 180;

function julianDay(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
}

function wrapHours(hours: number): number {
  return ((hours % 24) + 24) % 24;
}

function clockFromHours(hours: number): string {
  const wrapped = wrapHours(hours);
  const total = Math.round(wrapped * 60) % (24 * 60);
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Minutes from midnight for an HH:MM clock. */
export function clockMinutes(clock: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(clock.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Sunrise and sunset clocks for one calendar day at a point.
 * Returns null in polar day or polar night, when the sun does not cross the horizon.
 */
export function daylightAt(day: string, lat: number, lng: number): { sunrise: string; sunset: string } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = Number(match[3]);
  const jd = julianDay(year, month, date);
  const t = (jd - 2451545) / 36525;
  const l0 = wrapHours((280.46646 + t * (36000.76983 + t * 0.0003032)) / 15) * 15;
  const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const c =
    Math.sin(m * RAD) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * m * RAD) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * m * RAD) * 0.000289;
  const trueLong = l0 + c;
  const omega = 125.04 - 1934.136 * t;
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  const epsilon0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
  const epsilon = epsilon0 + 0.00256 * Math.cos(omega * RAD);
  const decl = Math.asin(Math.sin(epsilon * RAD) * Math.sin(lambda * RAD));
  const y = Math.tan((epsilon / 2) * RAD) ** 2;
  const eqTime =
    4 *
    ((y * Math.sin(2 * l0 * RAD) -
      2 * e * Math.sin(m * RAD) +
      4 * e * y * Math.sin(m * RAD) * Math.cos(2 * l0 * RAD) -
      0.5 * y * y * Math.sin(4 * l0 * RAD) -
      1.25 * e * e * Math.sin(2 * m * RAD)) /
      RAD);
  const haArg = Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(decl)) - Math.tan(lat * RAD) * Math.tan(decl);
  if (haArg < -1 || haArg > 1) return null;
  const ha = Math.acos(haArg) / RAD;
  // NOAA times are minutes from midnight UTC. Iceland is UTC+0, and longitude is west-negative.
  const sunriseMin = 720 - 4 * (lng + ha) - eqTime;
  const sunsetMin = 720 - 4 * (lng - ha) - eqTime;
  return { sunrise: clockFromHours(sunriseMin / 60), sunset: clockFromHours(sunsetMin / 60) };
}

/** Winter daylight line: 1 October to 31 March, inclusive. */
export function isWinterDaylightSeason(day: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return false;
  const month = Number(match[2]);
  const date = Number(match[3]);
  if (month === 10) return date >= 1;
  if (month === 3) return date <= 31;
  return month === 11 || month === 12 || month === 1 || month === 2;
}

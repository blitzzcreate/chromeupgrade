// Sunrise and sunset for a date and location. Returns { rise, set } as Date
// objects, or null where the sun does not rise or set that day (polar regions).
function sunTimes(date, lat, lon) {
  const rad = Math.PI / 180;
  const DAY = 86400000, J1970 = 2440588, J2000 = 2451545;
  const toDays = (d) => d.valueOf() / DAY - 0.5 + J1970 - J2000;
  const fromJulian = (j) => new Date((j + 0.5 - J1970) * DAY);
  const e = rad * 23.4397;
  const lw = rad * -lon, phi = rad * lat;
  const n = Math.round(toDays(date) - 0.0009 - lw / (2 * Math.PI));
  const ds = 0.0009 + lw / (2 * Math.PI) + n;
  const M = rad * (357.5291 + 0.98560028 * ds);
  const C = rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
  const L = M + C + rad * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(L) * Math.sin(e));
  const transit = (x) => J2000 + x + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const cosW = (Math.sin(rad * -0.833) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
  if (cosW < -1 || cosW > 1) return null;
  const w = Math.acos(cosW);
  const noon = transit(ds);
  const set = transit(0.0009 + (w + lw) / (2 * Math.PI) + n);
  return { rise: fromJulian(noon - (set - noon)), set: fromJulian(set) };
}
if (typeof module !== 'undefined') module.exports = { sunTimes };

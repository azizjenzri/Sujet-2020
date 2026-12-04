import type { Conditions, Spot } from "./types";

/** Rain alert: a simple, adjustable heuristic (runoff after heavy rain). NOT a trained prediction. */
export const RAIN_ALERT_MM = Number(process.env.RAIN_ALERT_MM ?? 10);

const cache = new Map<string, Conditions>();
const TTL = 60 * 60 * 1000;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10) / 10 : null);

export async function getConditions(spot: Spot): Promise<Conditions> {
  const hit = cache.get(spot.id);
  if (hit && Date.now() - Date.parse(hit.fetched_at) < TTL) return hit;
  try {
    const q = `latitude=${spot.lat}&longitude=${spot.lon}&timezone=auto`;
    const [marine, meteo] = await Promise.all([
      fetch(`https://marine-api.open-meteo.com/v1/marine?${q}&current=wave_height,wave_period,wave_direction,sea_surface_temperature`, { signal: AbortSignal.timeout(5000) }).then((r) => r.json()),
      fetch(`https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,wind_speed_10m,wind_direction_10m&hourly=precipitation&past_days=2&forecast_days=1`, { signal: AbortSignal.timeout(5000) }).then((r) => r.json()),
    ]);
    // Sum precipitation over the 48 hours up to now.
    const times: string[] = meteo?.hourly?.time ?? [];
    const precip: number[] = meteo?.hourly?.precipitation ?? [];
    const nowIdx = times.findIndex((t) => t >= (meteo?.current?.time ?? ""));
    const end = nowIdx > 0 ? nowIdx : precip.length;
    const rain48 = precip.slice(Math.max(0, end - 48), end).reduce((a, b) => a + (b ?? 0), 0);
    const c: Conditions = {
      swell_m: num(marine?.current?.wave_height), period_s: num(marine?.current?.wave_period), swell_dir: num(marine?.current?.wave_direction),
      water_c: num(marine?.current?.sea_surface_temperature),
      wind_kmh: num(meteo?.current?.wind_speed_10m), wind_dir: num(meteo?.current?.wind_direction_10m), air_c: num(meteo?.current?.temperature_2m),
      rain48h_mm: num(rain48), rain_alert: rain48 >= RAIN_ALERT_MM, fetched_at: new Date().toISOString(),
    };
    cache.set(spot.id, c);
    return c;
  } catch {
    if (hit) return { ...hit, stale: true };
    return { swell_m: null, period_s: null, swell_dir: null, wind_kmh: null, wind_dir: null, water_c: null, air_c: null, rain48h_mm: null, rain_alert: false, fetched_at: new Date().toISOString(), stale: true };
  }
}

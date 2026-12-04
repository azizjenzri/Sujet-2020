import { spotById } from "@/lib/spots";
import { getStore } from "@/lib/store";
import { durationMin, type Session } from "@/lib/types";

// Analyst export: no user id, no free-text notes (pseudonymised, per the plan's RGPD rules).
const COLS = ["session_id", "spot", "city", "lat", "lon", "activity", "date", "start", "end", "duration_min",
  "bathers", "watersports", "boats_fishing", "boats_leisure", "boats_sail", "trash_level", "pollution", "products",
  "swell_m", "wind_kmh", "water_c", "rain48h_mm", "rain_alert", "symptoms", "synthetic"] as const;

function row(s: Session) {
  const sp = spotById(s.spot_id), o = s.observation, c = s.conditions;
  const d = new Date(s.start_at);
  return {
    session_id: s.id, spot: sp?.name, city: sp?.city, lat: sp?.lat, lon: sp?.lon, activity: s.activity,
    date: d.toISOString().slice(0, 10), start: s.start_at, end: s.end_at, duration_min: durationMin(s),
    bathers: o?.bathers, watersports: o?.watersports, boats_fishing: o?.boats_fishing, boats_leisure: o?.boats_leisure,
    boats_sail: o?.boats_sail, trash_level: o?.trash_level, pollution: o?.pollution.join("|"), products: o?.products.join("|"),
    swell_m: c?.swell_m, wind_kmh: c?.wind_kmh, water_c: c?.water_c, rain48h_mm: c?.rain48h_mm, rain_alert: s.rain_alert,
    symptoms: s.health?.symptoms.join("|") ?? "", synthetic: !!s.synthetic,
  };
}

const csvCell = (v: unknown) => {
  const t = v === null || v === undefined ? "" : String(v);
  return /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

export async function GET(req: Request) {
  const format = new URL(req.url).searchParams.get("format") ?? "csv";
  const rows = (await getStore().listAll()).filter((s) => s.end_at).map(row);
  if (format === "geojson") {
    return Response.json({
      type: "FeatureCollection",
      features: rows.map((r) => ({ type: "Feature", geometry: { type: "Point", coordinates: [r.lon, r.lat] }, properties: r })),
    }, { headers: { "Content-Disposition": 'attachment; filename="ecume-sessions.geojson"' } });
  }
  const body = [COLS.join(","), ...rows.map((r) => COLS.map((k) => csvCell(r[k])).join(","))].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="ecume-sessions.csv"' } });
}

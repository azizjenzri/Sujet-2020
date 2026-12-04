import { SPOTS, distanceM } from "@/lib/spots";
import { json } from "@/lib/user";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const lat = Number(u.searchParams.get("lat")), lon = Number(u.searchParams.get("lon"));
  if (!u.searchParams.has("lat") || !Number.isFinite(lat) || !Number.isFinite(lon)) return json(SPOTS.map((s) => ({ ...s, dist_m: null })));
  return json(SPOTS.map((s) => ({ ...s, dist_m: distanceM(lat, lon, s.lat, s.lon) })).sort((a, b) => a.dist_m - b.dist_m));
}

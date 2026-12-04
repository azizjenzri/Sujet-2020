import { getConditions } from "@/lib/conditions";
import { spotById } from "@/lib/spots";
import { getStore } from "@/lib/store";
import { NewSession, type Session } from "@/lib/types";
import { bad, json, userId } from "@/lib/user";

/** My sessions (journal). */
export async function GET() {
  return json(await getStore().listByUser(await userId()));
}

/** Start a session ("À l'eau"), or log a past one when end_at is given. */
export async function POST(req: Request) {
  const p = NewSession.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad("Requête invalide");
  const spot = spotById(p.data.spot_id);
  if (!spot) return bad("Spot inconnu", 404);
  const conditions = await getConditions(spot);
  const s: Session = {
    id: crypto.randomUUID(), user_id: await userId(), spot_id: spot.id, activity: p.data.activity,
    start_at: p.data.start_at ?? new Date().toISOString(), end_at: p.data.end_at ?? null,
    source: p.data.end_at ? "manual" : "live", conditions, rain_alert: conditions.rain_alert,
    observation: null, ai_confidence: null, health: null,
  };
  return json(await getStore().create(s), 201);
}

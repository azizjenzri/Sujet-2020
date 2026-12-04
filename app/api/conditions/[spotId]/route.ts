import { getConditions } from "@/lib/conditions";
import { spotById } from "@/lib/spots";
import { bad, json } from "@/lib/user";

export async function GET(_: Request, { params }: { params: Promise<{ spotId: string }> }) {
  const spot = spotById((await params).spotId);
  if (!spot) return bad("Spot inconnu", 404);
  return json(await getConditions(spot));
}

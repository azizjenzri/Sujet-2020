import { getStore } from "@/lib/store";
import { Observation } from "@/lib/types";
import { bad, json, userId } from "@/lib/user";
import { z } from "zod";

/** Save the sheet the surfer validated. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getStore().get(id);
  if (!s || s.user_id !== (await userId())) return bad("Session introuvable", 404);
  const p = z.object({
    observation: Observation,
    ai_confidence: z.record(z.string(), z.enum(["high", "low"])).nullable().optional(),
    voice: z.boolean().optional(),
  }).safeParse(await req.json().catch(() => null));
  if (!p.success) return bad("Fiche invalide");
  return json(await getStore().update(id, {
    observation: p.data.observation,
    ai_confidence: p.data.ai_confidence ?? null,
    ...(p.data.voice ? { source: "voice" as const } : {}),
  }));
}

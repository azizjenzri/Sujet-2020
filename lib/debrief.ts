import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { Observation } from "./types";
import { ruleExtract } from "./rules";

export const MODEL = process.env.CLAUDE_MODEL ?? "claude-opus-5-5";

const Result = z.object({
  fields: Observation,
  low_confidence: z.array(z.string()).describe("Field names you inferred loosely (approximations like 'une dizaine')."),
});

const SYSTEM = `Tu remplis la fiche de session de Surfrider Foundation à partir du débrief oral d'un surfeur, en français.
Règles :
- N'invente jamais une valeur. Si le surfeur n'en parle pas, mets null (ou [] pour les listes).
- "pas de bateaux" => 0 pour les trois types de bateaux. "une dizaine" => 10, et ajoute le champ à low_confidence.
- duration_min : durée dans l'eau en minutes. watersports : autres pratiquants (surf, kite, bodyboard). bathers : baigneurs.
- trash_level : 0 aucun déchet, 1 quelques-uns, 2 beaucoup, 3 dangereux ou envahissant.
- pollution : seulement ce qui est visible ou sentu (foam, odor, color, hydrocarbon, plastic, algae).
- products : produits que le surfeur a utilisés dans la journée.
- notes : une phrase courte avec ce qui ne rentre pas ailleurs, sinon null. Aucune donnée de santé ni nom de personne.`;

export type DebriefResult = { fields: Observation; confidence: Record<string, "high" | "low">; missing: string[]; engine: "claude" | "rules" };

const KEY_FIELDS = ["duration_min", "watersports", "bathers", "boats_fishing", "trash_level"] as const;

function finish(fields: Observation, low: string[], engine: DebriefResult["engine"]): DebriefResult {
  const confidence: Record<string, "high" | "low"> = {};
  for (const k of Object.keys(fields)) confidence[k] = low.includes(k) || engine === "rules" ? "low" : "high";
  return { fields, confidence, missing: KEY_FIELDS.filter((k) => fields[k] === null), engine };
}

export async function extract(transcript: string, context: { duration_min?: number | null }): Promise<DebriefResult> {
  const hasKey = !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  if (hasKey) {
    try {
      const client = new Anthropic({ timeout: 15000, maxRetries: 1 });
      const res = await client.messages.parse({
        model: MODEL,
        max_tokens: 2000,
        output_config: { effort: "low", format: zodOutputFormat(Result) },
        system: SYSTEM,
        messages: [{
          role: "user",
          content: `Durée mesurée par l'app : ${context.duration_min ?? "inconnue"} min (utilise-la si le surfeur ne donne pas de durée).\n\nDébrief :\n"""${transcript}"""`,
        }],
      });
      if (res.stop_reason !== "refusal" && res.parsed_output) {
        const f = res.parsed_output.fields;
        if (f.duration_min === null && context.duration_min) f.duration_min = context.duration_min;
        return finish(f, res.parsed_output.low_confidence, "claude");
      }
    } catch (e) {
      if (e instanceof Anthropic.APIError) console.error(`[debrief] Claude API ${e.status}: ${e.message}`);
      else console.error("[debrief] Claude call failed, using rules:", (e as Error).message);
    }
  }
  const r = ruleExtract(transcript);
  if (r.fields.duration_min === null && context.duration_min) r.fields.duration_min = context.duration_min;
  return finish(r.fields, [], "rules");
}

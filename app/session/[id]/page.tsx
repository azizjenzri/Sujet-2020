"use client";
import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EMPTY_OBS, LABELS, POLLUTION, PRODUCTS, durationMin, type Observation, type Session } from "@/lib/types";
import { spotById } from "@/lib/spots";

type Debrief = { fields: Observation; confidence: Record<string, "high" | "low">; missing: string[]; engine: "claude" | "rules" };
type Rec = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void };

const COUNTERS: [keyof Observation, string][] = [
  ["duration_min", "Durée (min)"], ["watersports", "Autres pratiquants"], ["bathers", "Baigneurs"],
  ["boats_fishing", "Bateaux de pêche"], ["boats_leisure", "Bateaux de loisir"], ["boats_sail", "Voiliers"],
];
const TRASH = ["Aucun", "Quelques-uns", "Beaucoup", "Envahissant"];

export default function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [s, setS] = useState<Session | null>(null);
  const [now, setNow] = useState(Date.now());
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [deb, setDeb] = useState<Debrief | null>(null);
  const [obs, setObs] = useState<Observation | null>(null);
  const [state, setState] = useState<"idle" | "extracting" | "saving" | "saved">("idle");
  const [err, setErr] = useState("");
  const rec = useRef<Rec | null>(null);
  const t0 = useRef(0);

  useEffect(() => { fetch(`/api/sessions/${id}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((x: Session) => { setS(x); if (x.observation) setState("saved"); }).catch(() => setErr("Session introuvable")); }, [id]);
  useEffect(() => { if (s && !s.end_at) { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); } }, [s]);

  async function end() {
    const r = await fetch(`/api/sessions/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
    if (r.ok) setS(await r.json());
  }

  function mic() {
    const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
    const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!SR) { setErr("Dictée vocale non disponible sur ce navigateur : écrivez votre débrief."); return; }
    if (listening) { rec.current?.stop(); return; }
    const r = new SR();
    r.lang = "fr-FR"; r.interimResults = true; r.continuous = true;
    const base = text ? text + " " : "";
    r.onresult = (e) => setText(base + Array.from(e.results).map((x) => x[0].transcript).join(" "));
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r; t0.current = Date.now();
    r.start(); setListening(true);
  }

  async function analyse() {
    rec.current?.stop();
    if (text.trim().length < 3) { setObs({ ...EMPTY_OBS, duration_min: s ? durationMin(s) : null }); return; }
    setState("extracting"); setErr("");
    const r = await fetch("/api/debrief", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session_id: id, transcript: text }) });
    setState("idle");
    if (!r.ok) { setErr("Analyse impossible, remplissez la fiche à la main."); setObs({ ...EMPTY_OBS, duration_min: s ? durationMin(s) : null }); return; }
    const d: Debrief = await r.json();
    setDeb(d); setObs(d.fields);
  }

  async function save() {
    if (!obs) return;
    setState("saving");
    const r = await fetch(`/api/sessions/${id}/observations`, { method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ observation: obs, ai_confidence: deb?.confidence ?? null, voice: !!deb }) });
    if (r.ok) { setS(await r.json()); setState("saved"); } else { setState("idle"); setErr("Enregistrement impossible, réessayez."); }
  }

  if (err && !s) return <Wrap><p>{err}</p></Wrap>;
  if (!s) return <Wrap><p>Chargement…</p></Wrap>;
  const spot = spotById(s.spot_id);

  if (!s.end_at) {
    const sec = Math.floor((now - Date.parse(s.start_at)) / 1000);
    return (
      <div className="bg-sea text-foam min-h-[70dvh] flex flex-col items-center justify-center gap-6 px-4 text-center">
        <p className="text-lg opacity-80">{spot?.name}, {spot?.city}</p>
        <p className="font-display font-bold text-8xl tabular-nums" aria-live="off">{Math.floor(sec / 3600)}:{String(Math.floor(sec / 60) % 60).padStart(2, "0")}:{String(sec % 60).padStart(2, "0")}</p>
        <button onClick={end} className="rounded-2xl bg-buoy text-white text-2xl font-display font-bold px-12 py-5">Je sors</button>
        <p className="text-sm opacity-70">Conditions figées au départ : houle {s.conditions?.swell_m ?? "–"} m, eau {s.conditions?.water_c ?? "–"} °C</p>
      </div>
    );
  }

  if (state === "saved") {
    return (
      <Wrap>
        <h1 className="text-4xl font-bold">Session enregistrée</h1>
        <p className="mt-2 text-mut">{durationMin(s)} min à {spot?.name}. Merci : cette mesure rejoint les données de Surfrider.</p>
        <p className="mt-2">Dans deux jours, une seule question sur votre santé vous attendra dans le carnet.</p>
        <div className="flex gap-3 mt-6 flex-wrap">
          <Link href="/carnet" className="rounded-xl bg-sea text-foam px-5 py-3 font-semibold">Mon carnet</Link>
          <Link href="/" className="rounded-xl border border-line px-5 py-3 font-semibold">Retour au spot</Link>
        </div>
      </Wrap>
    );
  }

  if (!obs) {
    return (
      <Wrap>
        <h1 className="text-4xl font-bold">Raconte ta session</h1>
        <p className="mt-2 text-mut">Durée, monde à l&apos;eau, bateaux, produits sur la peau, pollution vue ou sentie. Parlez naturellement.</p>
        <button onClick={mic} aria-pressed={listening}
          className={`mt-6 w-full rounded-2xl py-6 text-2xl font-display font-bold text-white ${listening ? "bg-buoy animate-pulse" : "bg-sea"}`}>
          {listening ? "J'écoute… (toucher pour arrêter)" : "Parler"}
        </button>
        <label htmlFor="t" className="block mt-5 text-sm text-mut">Ou écrivez</label>
        <textarea id="t" value={text} onChange={(e) => setText(e.target.value)} rows={4}
          placeholder="Une heure et demie, une dizaine de surfeurs, deux bateaux de pêche, crème solaire, mousse marron près de l'émissaire."
          className="w-full mt-1 rounded-xl border border-line bg-zone p-3 text-base" />
        <button onClick={analyse} disabled={state === "extracting"} className="mt-4 w-full rounded-xl bg-buoy text-white py-4 text-xl font-semibold disabled:opacity-60">
          {state === "extracting" ? "Remplissage de la fiche…" : text.trim() ? "Remplir la fiche" : "Remplir à la main"}
        </button>
        {err && <p className="mt-3 text-buoy">{err}</p>}
      </Wrap>
    );
  }

  const low = (k: string) => deb?.confidence[k] === "low" && deb.engine === "claude";
  const set = (k: keyof Observation, v: unknown) => setObs({ ...obs, [k]: v } as Observation);
  const toggle = (k: "products" | "pollution", v: string) => set(k, (obs[k] as string[]).includes(v) ? (obs[k] as string[]).filter((x) => x !== v) : [...(obs[k] as string[]), v]);

  return (
    <Wrap>
      <h1 className="text-4xl font-bold">Vérifiez la fiche</h1>
      <p className="mt-1 text-mut text-sm">
        {deb ? (deb.engine === "claude" ? "Pré-remplie par l'IA à partir de votre débrief." : "Pré-remplie par l'extracteur hors ligne (moins fiable).") : "Saisie manuelle."}
        {deb && " Les champs en orange sont incertains."} Rien n&apos;est envoyé avant votre validation.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
        {COUNTERS.map(([k, label]) => {
          const v = obs[k] as number | null;
          const missing = v === null && deb?.missing.includes(k);
          return (
            <div key={k} className={`rounded-xl border p-3 ${low(k) || missing ? "border-buoy" : "border-line"} bg-zone`}>
              <div className="text-sm text-mut">{label}{missing && " : non mentionné"}</div>
              <div className="flex items-center gap-2 mt-1">
                <button aria-label={`Moins ${label}`} onClick={() => set(k, Math.max(0, (v ?? 0) - (k === "duration_min" ? 5 : 1)))} className="h-11 w-11 rounded-lg border border-line text-xl">−</button>
                <input aria-label={label} inputMode="numeric" value={v ?? ""} placeholder="?" onChange={(e) => set(k, e.target.value === "" ? null : Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-20 text-center text-2xl font-display font-bold bg-transparent" />
                <button aria-label={`Plus ${label}`} onClick={() => set(k, (v ?? 0) + (k === "duration_min" ? 5 : 1))} className="h-11 w-11 rounded-lg border border-line text-xl">+</button>
              </div>
            </div>
          );
        })}
      </div>
      <Chips title="Déchets" items={TRASH.map((t, i) => [String(i), t])} on={(v) => set("trash_level", Number(v))} active={(v) => obs.trash_level === Number(v)} warn={low("trash_level")} />
      <Chips title="Pollution visible ou sentie" items={POLLUTION.map((p) => [p, LABELS[p]])} on={(v) => toggle("pollution", v)} active={(v) => obs.pollution.includes(v as never)} warn={low("pollution")} />
      <Chips title="Produits utilisés aujourd'hui" items={PRODUCTS.map((p) => [p, LABELS[p]])} on={(v) => toggle("products", v)} active={(v) => obs.products.includes(v as never)} warn={low("products")} />
      <label htmlFor="notes" className="block mt-5 text-sm text-mut">Note</label>
      <input id="notes" value={obs.notes ?? ""} onChange={(e) => set("notes", e.target.value || null)} className="w-full mt-1 rounded-xl border border-line bg-zone p-3 text-base" />
      <button onClick={save} disabled={state === "saving"} className="mt-6 w-full rounded-xl bg-buoy text-white py-4 text-xl font-semibold disabled:opacity-60">
        {state === "saving" ? "Enregistrement…" : "Valider la session"}
      </button>
      {err && <p className="mt-3 text-buoy">{err}</p>}
    </Wrap>
  );
}

function Chips({ title, items, on, active, warn }: { title: string; items: [string, string][]; on: (v: string) => void; active: (v: string) => boolean; warn?: boolean }) {
  return (
    <fieldset className="mt-5">
      <legend className={`text-sm ${warn ? "text-buoy" : "text-mut"}`}>{title}</legend>
      <div className="flex flex-wrap gap-2 mt-2">
        {items.map(([v, l]) => (
          <button key={v} onClick={() => on(v)} aria-pressed={active(v)}
            className={`min-h-11 rounded-full px-4 border ${active(v) ? "bg-sea text-foam border-sea" : "border-line"}`}>{l}</button>
        ))}
      </div>
    </fieldset>
  );
}

const Wrap = ({ children }: { children: React.ReactNode }) => <div className="mx-auto max-w-2xl px-4 py-8">{children}</div>;

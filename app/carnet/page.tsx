"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { LABELS, SYMPTOMS, durationMin, type Session, type Symptom } from "@/lib/types";
import { spotById } from "@/lib/spots";
import { isMonitoredMonth } from "@/lib/stats";

const DAY = 86400000;

export default function Carnet() {
  const [list, setList] = useState<Session[] | null>(null);
  const [demo, setDemo] = useState(false);
  const [pick, setPick] = useState<Symptom[]>([]);

  const load = () => fetch("/api/sessions").then((r) => r.json()).then(setList);
  useEffect(() => { setDemo(new URLSearchParams(location.search).has("demo")); load(); }, []);

  if (!list) return <div className="mx-auto max-w-3xl px-4 py-8">Chargement…</div>;
  const done = list.filter((s) => s.end_at);
  // J+2 follow-up: ended at least 2 days ago (or right away with ?demo), not answered yet.
  const due = done.find((s) => !s.health && (demo || Date.now() - Date.parse(s.end_at!) >= 2 * DAY));
  const mins = done.reduce((a, s) => a + (durationMin(s) ?? 0), 0);
  const winter = done.filter((s) => !isMonitoredMonth(new Date(s.start_at).getMonth()));
  const winterH = Math.round(winter.reduce((a, s) => a + (durationMin(s) ?? 0), 0) / 6) / 10;

  async function answer() {
    if (!due || !pick.length) return;
    await fetch(`/api/sessions/${due.id}/health`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ symptoms: pick }) });
    setPick([]); load();
  }
  const toggle = (y: Symptom) => setPick(y === "none" ? ["none"] : pick.includes(y) ? pick.filter((x) => x !== y) : [...pick.filter((x) => x !== "none"), y]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-4xl font-bold">Mon carnet</h1>
      {due && (
        <section className="mt-5 rounded-2xl bg-sea text-foam p-5" aria-label="Suivi santé">
          <h2 className="text-2xl font-bold">Après votre session à {spotById(due.spot_id)?.name}, des symptômes ?</h2>
          <p className="text-sm opacity-80 mt-1">Réponse anonyme, utilisée seulement pour les statistiques de Surfrider. Vous pouvez répondre « rien ».</p>
          <div className="flex flex-wrap gap-2 mt-4">
            {SYMPTOMS.map((y) => (
              <button key={y} onClick={() => toggle(y)} aria-pressed={pick.includes(y)}
                className={`min-h-11 rounded-full px-4 border ${pick.includes(y) ? "bg-buoy border-buoy text-white" : "border-white/40"}`}>{LABELS[y]}</button>
            ))}
          </div>
          <button onClick={answer} disabled={!pick.length} className="mt-4 rounded-xl bg-white text-sea px-6 py-3 font-semibold disabled:opacity-50">Envoyer</button>
        </section>
      )}
      <div className="grid grid-cols-3 gap-4 mt-6">
        <Fig v={done.length} l="sessions" />
        <Fig v={Math.round(mins / 6) / 10} l="heures à l'eau" />
        <Fig v={winter.length} l="sessions hors saison surveillée" />
      </div>
      {winter.length > 0 && <p className="mt-4 max-w-xl">Vos {winter.length} sessions hors saison représentent {winterH} h d&apos;exposition que la surveillance européenne, uniquement estivale, ne mesure pas.</p>}
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {done.length === 0 && <li className="py-4 text-mut">Aucune session encore. <Link className="underline" href="/">Aller au spot</Link></li>}
        {done.map((s) => (
          <li key={s.id} className="py-3 flex justify-between gap-4">
            <Link href={`/session/${s.id}`} className="font-semibold">{spotById(s.spot_id)?.name}</Link>
            <span className="text-mut text-right whitespace-nowrap">{new Date(s.start_at).toLocaleDateString("fr-FR")} · {durationMin(s)} min{!s.observation && " · fiche à compléter"}{s.health && " · suivi fait"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const Fig = ({ v, l }: { v: number; l: string }) => (
  <div className="border-t-2 border-buoy pt-2"><div className="font-display font-bold text-4xl">{v}</div><div className="text-sm text-mut">{l}</div></div>
);

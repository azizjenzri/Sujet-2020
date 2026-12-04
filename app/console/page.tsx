"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SPOTS } from "@/lib/spots";
import { LABELS } from "@/lib/types";
import type { Stats } from "@/lib/stats";

const SpotMap = dynamic(() => import("./SpotMap"), { ssr: false, loading: () => <div className="h-80 rounded-xl bg-zone" /> });

export default function Console() {
  const [spot, setSpot] = useState("");
  const [st, setSt] = useState<Stats | null>(null);
  useEffect(() => { fetch(`/api/console/stats${spot ? `?spot=${spot}` : ""}`).then((r) => r.json()).then(setSt); }, [spot]);

  if (!st) return <div className="mx-auto max-w-5xl px-4 py-8">Chargement…</div>;
  const maxSym = Math.max(1, ...Object.values(st.symptomCounts));
  return (
    <div>
      <section className="bg-sea text-foam px-4 py-8">
        <div className="mx-auto max-w-5xl">
          <h1 className="text-4xl sm:text-5xl font-bold max-w-3xl">{st.offSeasonShare} % des heures d&apos;exposition ont lieu hors de la saison surveillée</h1>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
            <Fig v={st.sessions} l="sessions" />
            <Fig v={st.hours} l="heures dans l'eau" />
            <Fig v={st.health.per100 ?? "–"} l="symptômes / 100 sessions suivies" />
            <Fig v={st.health.answered} l="suivis J+2 reçus" />
          </div>
          {st.synthetic > 0 && <p className="mt-4 text-sm opacity-80">Démonstration : {st.synthetic} des {st.sessions} sessions sont synthétiques (générées), les autres sont réelles.</p>}
        </div>
      </section>
      <div className="mx-auto max-w-5xl px-4 py-6 grid gap-8">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm text-mut">Spot
            <select value={spot} onChange={(e) => setSpot(e.target.value)} className="block mt-1 rounded-lg border border-line bg-zone px-3 py-2 text-base text-ink">
              <option value="">Tous les spots</option>
              {SPOTS.map((s) => <option key={s.id} value={s.id}>{s.name}, {s.city}</option>)}
            </select>
          </label>
          <a href="/api/console/export?format=csv" className="rounded-lg bg-sea text-foam px-4 py-2 font-semibold">Export CSV</a>
          <a href="/api/console/export?format=geojson" className="rounded-lg border border-line px-4 py-2 font-semibold">Export GeoJSON</a>
        </div>

        <section>
          <h2 className="text-3xl font-bold">Heures d&apos;exposition par mois</h2>
          <p className="text-mut text-sm">Gris : mois couverts par la surveillance estivale obligatoire (juin à septembre). Bleu : mois non surveillés.</p>
          <div className="h-72 mt-3">
            <ResponsiveContainer>
              <BarChart data={st.monthly} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <XAxis dataKey="month" tick={{ fontSize: 13 }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 13 }} width={44} />
                <Tooltip formatter={(v) => [`${v} h`, "Exposition"]} />
                <Bar dataKey="hours" radius={[4, 4, 0, 0]}>
                  {st.monthly.map((m, i) => <Cell key={i} fill={m.monitored ? "#9db6c6" : "#0a6e9a"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold">Après une forte pluie</h2>
            <p className="text-mut text-sm">Symptômes déclarés à J+2, sessions avec et sans alerte pluie (≥ seuil sur 48 h). Corrélation sur échantillon volontaire, pas une preuve causale.</p>
            <Row label="Avec alerte pluie" v={st.rainAlert.per100} n={st.rainAlert.answered} hot />
            <Row label="Sans alerte" v={st.noRainAlert.per100} n={st.noRainAlert.answered} />
          </div>
          <div>
            <h2 className="text-3xl font-bold">Symptômes déclarés</h2>
            {Object.keys(st.symptomCounts).length === 0 && <p className="text-mut mt-3">Aucun pour l&apos;instant.</p>}
            {Object.entries(st.symptomCounts).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
              <div key={k} className="mt-3">
                <div className="flex justify-between text-sm"><span>{LABELS[k]}</span><span className="tabular-nums">{v}</span></div>
                <div className="h-3 rounded bg-zone mt-1"><div className="h-3 rounded bg-sea-2" style={{ width: `${(v / maxSym) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-3xl font-bold">Spots</h2>
          <p className="text-mut text-sm">Taille : heures d&apos;exposition. Couleur : symptômes pour 100 sessions suivies (bleu &lt; 12, orange 12 à 20, rouge ≥ 20).</p>
          <div className="mt-3"><SpotMap spots={st.bySpot} /></div>
        </section>
      </div>
    </div>
  );
}

const Fig = ({ v, l }: { v: number | string; l: string }) => (
  <div className="border-t-2 border-white/40 pt-2"><div className="font-display font-bold text-4xl">{v}</div><div className="text-sm opacity-80">{l}</div></div>
);

function Row({ label, v, n, hot }: { label: string; v: number | null; n: number; hot?: boolean }) {
  return (
    <div className="mt-4">
      <div className="flex justify-between"><span>{label} <span className="text-mut text-sm">({n} suivis)</span></span><b className="font-display text-2xl">{v ?? "–"} / 100</b></div>
      <div className="h-3 rounded bg-zone mt-1"><div className={`h-3 rounded ${hot ? "bg-buoy" : "bg-sea-2"}`} style={{ width: `${Math.min(100, v ?? 0)}%` }} /></div>
    </div>
  );
}

import type { Spot } from "./types";

// Public, well-known surf spots on the French Atlantic and Channel coasts (approximate coordinates).
export const SPOTS: Spot[] = [
  { id: "anglet-cavaliers", name: "Les Cavaliers", city: "Anglet", lat: 43.5196, lon: -1.5236 },
  { id: "biarritz-grande-plage", name: "Grande Plage", city: "Biarritz", lat: 43.4847, lon: -1.5596 },
  { id: "biarritz-cote-basques", name: "Côte des Basques", city: "Biarritz", lat: 43.4775, lon: -1.5677 },
  { id: "hossegor-graviere", name: "La Gravière", city: "Hossegor", lat: 43.6713, lon: -1.4443 },
  { id: "capbreton-santocha", name: "Santocha", city: "Capbreton", lat: 43.6467, lon: -1.4466 },
  { id: "lacanau-centrale", name: "Plage Centrale", city: "Lacanau", lat: 45.0011, lon: -1.2027 },
  { id: "la-torche", name: "La Torche", city: "Plomeur", lat: 47.8363, lon: -4.3497 },
  { id: "quiberon-port-blanc", name: "Port Blanc", city: "Quiberon", lat: 47.5005, lon: -3.1444 },
  { id: "siouville", name: "Siouville", city: "Siouville-Hague", lat: 49.5627, lon: -1.8468 },
  { id: "wissant", name: "Wissant", city: "Wissant", lat: 50.8869, lon: 1.6626 },
  { id: "etretat", name: "Étretat", city: "Étretat", lat: 49.7076, lon: 0.2035 },
  { id: "les-sables-tanchet", name: "Le Tanchet", city: "Les Sables-d'Olonne", lat: 46.4836, lon: -1.7586 },
];

export const spotById = (id: string) => SPOTS.find((s) => s.id === id);

export function distanceM(aLat: number, aLon: number, bLat: number, bLon: number) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (bLat - aLat) * r, dLon = (bLon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

# Écume

Compagnon de session pour surfeurs qui remonte des données à Surfrider Foundation (sujet Nuit de l'Info « Suivre l'activité des surfeurs et l'exposition à leur milieu »).

Avant : conditions du spot (houle, vent, eau, pluie 48 h, alerte pluie). Pendant : un tap « À l'eau », un tap « Je sors ». Après : débrief vocal ou écrit → fiche Surfrider pré-remplie, validée par le surfeur. J+2 : une question sur les symptômes. Console Surfrider : heures d'exposition, part hors saison surveillée, symptômes / 100 sessions, carte, export CSV / GeoJSON.

## Démarrer

```bash
npm install
npm run dev        # http://localhost:3000
```

Sans aucune variable d'environnement, l'app tourne entièrement : stockage en mémoire pré-rempli de ~400 sessions **synthétiques** (affichées comme telles dans la console) et débrief par l'extracteur à règles. Copiez `.env.example` en `.env.local` pour activer le reste.

| Variable | Effet |
|---|---|
| `ANTHROPIC_API_KEY` | Débrief par Claude (sortie structurée validée par Zod). Modèle par défaut `claude-opus-5-5` ; `CLAUDE_MODEL=claude-haiku-5-5` pour plus rapide et moins cher. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Stockage persistant. Exécutez `supabase/schema.sql`, puis insérez les spots de `lib/spots.ts` dans la table `spots`. |
| `CONSOLE_PASSWORD` | Protège `/console` et `/api/console` par mot de passe (basic auth). |
| `RAIN_ALERT_MM` | Seuil de l'alerte pluie sur 48 h (10 mm par défaut). |

**Déploiement (Vercel) : configurez Supabase.** Le stockage en mémoire n'est pas partagé entre les instances serverless et se vide à chaque redémarrage.

## Démo

- `/` : spot, conditions réelles, « À l'eau ».
- `/session/<id>` : chrono, « Je sors », débrief, fiche à corriger.
- `/carnet?demo` : affiche tout de suite la question J+2 (sinon elle apparaît 2 jours après la session).
- `/console` : vue Surfrider.

## Évaluation du débrief

```bash
npm run eval            # Claude si la clé est définie, sinon les règles
npm run eval -- rules   # règles seules
```

Mesure l'exactitude par champ et le taux d'invention sur `eval/cases.json`. Il y a 6 cas de départ ; le plan prévoit d'en écrire 30 (6 par personne, avec des pièges). Résultat actuel des règles : 27/28 champs, 0 invention. C'est un petit jeu écrit par l'équipe, pas un benchmark.

## Ce qui est quoi

| Fonction | Nature |
|---|---|
| Débrief → fiche | API Claude (`lib/debrief.ts`), repli à règles (`lib/rules.ts`) |
| Dictée | Web Speech API du navigateur (Chrome / Edge), saisie texte sinon |
| Alerte pluie | Règle heuristique sur la pluie cumulée 48 h, pas une prédiction |
| Données de la console | Synthétiques en mode mémoire (`lib/synthetic.ts`) |

## Données et vie privée

- Utilisateur identifié par un identifiant d'appareil pseudonyme (cookie `ecume_uid`). Supabase Auth (lien magique) reste à brancher ; les politiques RLS sont déjà dans `supabase/schema.sql`.
- Aucun audio n'est envoyé ni stocké ; l'appel à l'IA ne contient ni identité ni donnée de santé.
- L'export analyste ne contient ni identifiant utilisateur ni notes libres.

## Structure

```
app/                 pages (spot, session, carnet, console) et routes API
lib/types.ts         schémas Zod et types partagés (fiche Surfrider)
lib/store.ts         stockage mémoire ou Supabase
lib/conditions.ts    Open-Meteo Marine + Forecast, cache 1 h, alerte pluie
lib/debrief.ts       extraction Claude + repli
lib/stats.ts         indicateurs de la console
supabase/schema.sql  tables, vues analyste, RLS
scripts/eval.ts      évaluation du débrief
```

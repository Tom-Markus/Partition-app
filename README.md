# Partiture 🎼

Application web d'édition de partitions musicales au style « café chaleureux ».
Composez sur un grand staff (clé de sol + clé de fa), écoutez le rendu au piano,
sauvegardez dans le cloud et exportez en MIDI ou PDF.

## Fonctionnalités

- **Tableau de bord** : liste des morceaux, création et suppression.
- **Éditeur** : grand staff scrollable, palette de notes et silences, glisser-déposer
  ou clic-pour-poser, altérations (♯ / ♭ / ♮), choix de la main.
- **Tessiture complète** Do1 → Do8 (88 touches), lignes supplémentaires automatiques.
- **Lecture** au piano Salamander via [Tone.js](https://tonejs.github.io/) (repli
  automatique sur un synthé si les échantillons ne se chargent pas), avec curseur animé.
- **Sauvegarde** Supabase (PostgreSQL + Realtime) — manuelle + autosave toutes les 30 s.
- **Export MIDI** (deux pistes, main droite / main gauche) et **export PDF** A4 paysage
  (systèmes répartis sur plusieurs lignes, prêt à imprimer).

## Stack technique

React + Vite · Supabase (PostgreSQL) · Tone.js · midi-writer-js · jsPDF (+ html2canvas)

## Démarrage

### 1. Installer les dépendances

```bash
npm install
```

### 2. Créer un projet Supabase et la table `songs`

1. Rendez-vous sur [supabase.com](https://supabase.com/) et créez un projet
   (plan **gratuit** suffisant).
2. Ouvrez le **SQL Editor** et exécutez le contenu de **`supabase/schema.sql`** : cela
   crée la table `songs`, ouvre l'accès public (RLS, équivalent « mode test ») et active
   le temps réel.
3. Récupérez vos identifiants dans ⚙️ **Project Settings → Data API** :
   - **Project URL** → `VITE_SUPABASE_URL`
   - **Project API Keys → anon public** → `VITE_SUPABASE_ANON_KEY`

> ℹ️ Le schéma fourni autorise lecture/écriture par n'importe qui (clé anon).
> Pensez à durcir les règles RLS avant toute mise en production.

### 3. Renseigner les clés

Copiez `.env.example` en **`.env`** et renseignez vos deux valeurs :

```bash
cp .env.example .env
# puis éditez .env
```

```
VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

> Alternative : vous pouvez aussi remplacer directement les constantes dans
> `src/supabase.js`. L'application fonctionne sans Supabase (édition, lecture, export en
> local), mais la sauvegarde et la liste des morceaux nécessitent une configuration valide.

### 4. Lancer en développement

```bash
npm run dev
```

L'application s'ouvre sur http://localhost:5173.

### Build de production

```bash
npm run build      # génère le dossier dist/
npm run preview    # prévisualise le build
```

## Structure du projet

```
src/
  components/
    Dashboard.jsx       Liste des morceaux
    Editor.jsx          Éditeur (état, drag & drop, lecture, sauvegarde)
    StaffCanvas.jsx     Rendu SVG du grand staff
    NotesPalette.jsx    Barre du bas (durées, silences, altérations, main)
    Toolbar.jsx         Barre du haut (titre, tempo, mesure, transport…)
    PlaybackEngine.js   Logique audio Tone.js
    ExportModal.jsx     Export MIDI + PDF
  lib/
    music.js            Théorie musicale & constantes de mise en page partagées
  supabase.js           Configuration Supabase + mapping snake_case ⇄ camelCase
  App.jsx               Routes
  main.jsx              Point d'entrée
  styles.css            Thème global
index.html
supabase/
  schema.sql            Création de la table `songs` + RLS + Realtime
```

## Modèle de données (table `songs`)

| Colonne          | Type          | Description                                  |
| ---------------- | ------------- | -------------------------------------------- |
| `id`             | `uuid` (PK)   | Identifiant du morceau                       |
| `name`           | `text`        | Titre                                        |
| `bpm`            | `integer`     | Tempo                                        |
| `time_signature` | `text`        | Signature rythmique (ex. `"4/4"`)            |
| `measures`       | `jsonb`       | Mesures + notes (voir ci-dessous)            |
| `created_at`     | `timestamptz` | Date de création                             |
| `updated_at`     | `timestamptz` | Date de dernière modification                |

Contenu de la colonne `measures` (jsonb) :

```json
[
  {
    "index": 0,
    "treble": [{ "pitch": "C4", "duration": "4n", "slot": 0, "accidental": null, "rest": false }],
    "bass":   [{ "pitch": "C3", "duration": "4n", "slot": 0, "accidental": null, "rest": false }]
  }
]
```

Notes :

- L'application manipule un objet camelCase (`timeSignature`, `updatedAt`) ; `src/supabase.js`
  traduit vers/depuis les colonnes snake_case.
- `slot` est exprimé en **ticks** internes (1 ronde = 32 ticks ; 1 noire = 8 ticks).
- `accidental` vaut `"sharp"`, `"flat"` ou `null`.
- Les silences ont `rest: true` et `pitch: null`.

## Raccourcis

- **Suppr / Retour arrière** : supprime la note sélectionnée.
- **Clic sur une note** : la sélectionne.
- **Clic sur la portée (sans outil sélectionné)** : place le curseur de lecture.

## Notes techniques

- Le rendu PDF dessine la partition **directement sur un `<canvas>`** (puis l'insère via
  jsPDF) plutôt que via une capture DOM html2canvas : c'est plus net et plus fiable.
- Les clés et les silences utilisent la police **Noto Music** (chargée via Google Fonts).
- Le tempo est interprété « à la noire » (convention Tone.js).
- Testé pour fonctionner sur Chrome / ChromeOS (Chromebook), sans API non supportée.

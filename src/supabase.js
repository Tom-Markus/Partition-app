// ---------------------------------------------------------------------------
// Configuration Supabase
// ---------------------------------------------------------------------------
//
// Cette application utilise Supabase (PostgreSQL + Realtime) pour la
// persistance des morceaux. Aucune authentification : les morceaux sont
// stockés sans utilisateur, via la clé "anon" (publique) protégée par les
// règles RLS de la table (voir supabase/schema.sql).
//
// COMMENT CONFIGURER (deux options) :
//
//   OPTION A — variables d'environnement (recommandé) :
//     1. Créez un fichier `.env` à la racine (voir `.env.example`).
//     2. Renseignez :
//          VITE_SUPABASE_URL=https://xxxxxxxx.supabase.co
//          VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
//
//   OPTION B — en dur : remplacez directement les deux constantes ci-dessous.
//
// OÙ TROUVER CES VALEURS :
//   1. Allez sur https://supabase.com/ et créez un projet (plan gratuit OK).
//   2. Dans le projet : ⚙️ "Project Settings" → "Data API"
//        • "Project URL"      → VITE_SUPABASE_URL
//        • "Project API Keys" → clé "anon public" → VITE_SUPABASE_ANON_KEY
//   3. Créez la table `songs` en exécutant `supabase/schema.sql` dans le
//      "SQL Editor" de Supabase (cela crée aussi les règles RLS et le Realtime).
//
// ⚠️ La clé "anon" n'est PAS un secret : elle identifie le projet côté client.
// La vraie sécurité se gère via les règles RLS (Row Level Security). Le schéma
// fourni ouvre l'accès public (équivalent "mode test") — durcissez-le avant la
// production.
// ---------------------------------------------------------------------------

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'YOUR_SUPABASE_URL';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'YOUR_SUPABASE_ANON_KEY';

// Indique si la configuration a bien été remplie (sinon l'UI affiche un message
// d'aide plutôt que de planter sur des erreurs réseau).
export const isSupabaseConfigured =
  SUPABASE_URL !== 'YOUR_SUPABASE_URL' && SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY';

// URL de repli valide pour éviter que createClient ne lève une exception quand
// la config est absente (toutes les requêtes sont de toute façon court-circuitées
// par `isSupabaseConfigured`).
const safeUrl = isSupabaseConfigured ? SUPABASE_URL : 'https://placeholder.supabase.co';
const safeKey = isSupabaseConfigured ? SUPABASE_ANON_KEY : 'placeholder-anon-key';

export const supabase = createClient(safeUrl, safeKey, {
  auth: { persistSession: false },
});

// Nom de la table Postgres qui stocke les morceaux.
export const SONGS_TABLE = 'songs';

// --- Mapping colonnes (snake_case) ⇄ objet « song » (camelCase) -------------
// La base utilise des colonnes snake_case ; l'application manipule un objet
// camelCase. Ces helpers font la traduction dans les deux sens.

export function rowToSong(row) {
  return {
    id: row.id,
    name: row.name,
    bpm: row.bpm,
    timeSignature: row.time_signature,
    measures: row.measures,
    updatedAt: row.updated_at,
  };
}

export function songToRow(song) {
  return {
    id: song.id,
    name: song.name,
    bpm: song.bpm,
    time_signature: song.timeSignature,
    measures: song.measures,
    updated_at: new Date().toISOString(),
  };
}

export default supabase;

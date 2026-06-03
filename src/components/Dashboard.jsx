import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, SONGS_TABLE, isSupabaseConfigured } from '../supabase';

// ===========================================================================
// Dashboard — liste des morceaux sauvegardés, création et suppression.
// ===========================================================================

const dateFmt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

function formatDate(ts) {
  if (!ts) return '—';
  try {
    const d = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
    return dateFmt.format(d);
  } catch (e) {
    return '—';
  }
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);

  const fetchSongs = useCallback(async () => {
    const { data, error: err } = await supabase
      .from(SONGS_TABLE)
      .select('id, name, bpm, time_signature, updated_at')
      .order('updated_at', { ascending: false });
    if (err) {
      setError(err.message || String(err));
      setLoading(false);
      return;
    }
    setSongs(
      (data || []).map((r) => ({
        id: r.id,
        name: r.name,
        bpm: r.bpm,
        timeSignature: r.time_signature,
        updatedAt: r.updated_at,
      })),
    );
    setLoading(false);
  }, []);

  // Chargement initial + abonnement temps réel (Supabase Realtime).
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      setError('config');
      return undefined;
    }
    fetchSongs();
    const channel = supabase
      .channel('public:songs')
      .on('postgres_changes', { event: '*', schema: 'public', table: SONGS_TABLE }, () => {
        fetchSongs();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchSongs]);

  async function createSong() {
    if (!isSupabaseConfigured) {
      setError('config');
      return;
    }
    setCreating(true);
    try {
      const id = crypto.randomUUID();
      const { error: err } = await supabase.from(SONGS_TABLE).insert({
        id,
        name: 'Nouveau morceau',
        bpm: 120,
        time_signature: '4/4',
        measures: [{ index: 0, treble: [], bass: [] }],
      });
      if (err) throw err;
      navigate(`/editor/${id}`);
    } catch (e) {
      setError(e.message || String(e));
      setCreating(false);
    }
  }

  async function removeSong(e, songId, name) {
    e.stopPropagation();
    const ok = window.confirm(`Supprimer définitivement « ${name || 'Sans titre'} » ?`);
    if (!ok) return;
    try {
      const { error: err } = await supabase.from(SONGS_TABLE).delete().eq('id', songId);
      if (err) throw err;
      // Le Realtime rafraîchit la liste ; on rafraîchit aussi par sécurité.
      fetchSongs();
    } catch (err) {
      setError(err.message || String(err));
    }
  }

  return (
    <div className="dashboard">
      <header className="dashboard__header">
        <div>
          <h1 className="dashboard__title">Partiture</h1>
          <p className="dashboard__subtitle">Vos partitions, comme au café.</p>
        </div>
        <button type="button" className="btn btn--accent" onClick={createSong} disabled={creating}>
          {creating ? 'Création…' : '+ Nouveau morceau'}
        </button>
      </header>

      {error === 'config' && (
        <div className="banner banner--warn">
          Supabase n'est pas encore configuré. Renseignez vos clés dans <code>.env</code> (voir le
          README) puis exécutez <code>supabase/schema.sql</code> pour sauvegarder et lister vos
          morceaux.
        </div>
      )}
      {error && error !== 'config' && <div className="banner banner--error">Erreur : {error}</div>}

      {loading ? (
        <p className="dashboard__empty">Chargement…</p>
      ) : songs.length === 0 ? (
        <p className="dashboard__empty">
          Aucun morceau pour l'instant. Cliquez sur « Nouveau morceau » pour commencer.
        </p>
      ) : (
        <ul className="song-list">
          {songs.map((s) => (
            <li key={s.id} className="song-card" onClick={() => navigate(`/editor/${s.id}`)}>
              <div className="song-card__info">
                <span className="song-card__name">{s.name || 'Sans titre'}</span>
                <span className="song-card__meta">
                  Modifié le {formatDate(s.updatedAt)} · {s.timeSignature || '4/4'} · {s.bpm || 120} BPM
                </span>
              </div>
              <div className="song-card__actions">
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/editor/${s.id}`);
                  }}
                >
                  Ouvrir
                </button>
                <button
                  type="button"
                  className="btn btn--danger btn--small"
                  onClick={(e) => removeSong(e, s.id, s.name)}
                >
                  Supprimer
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

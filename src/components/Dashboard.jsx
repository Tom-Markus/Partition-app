import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, SONGS_TABLE, isSupabaseConfigured } from '../supabase';

const dateFmt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

function formatDate(ts) {
  if (!ts) return '—';
  try {
    const d = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
    return dateFmt.format(d);
  } catch {
    return '—';
  }
}

function EmptyState({ onCreate, creating }) {
  return (
    <div className="empty-state">
      <svg className="empty-state__icon" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect x="12" y="28" width="56" height="4" rx="2" fill="currentColor" opacity="0.25" />
        <rect x="12" y="40" width="56" height="4" rx="2" fill="currentColor" opacity="0.25" />
        <rect x="12" y="52" width="56" height="4" rx="2" fill="currentColor" opacity="0.25" />
        <rect x="12" y="16" width="56" height="4" rx="2" fill="currentColor" opacity="0.25" />
        <rect x="12" y="64" width="56" height="4" rx="2" fill="currentColor" opacity="0.25" />
        <ellipse cx="28" cy="62" rx="8" ry="6" transform="rotate(-15 28 62)" fill="currentColor" opacity="0.6" />
        <line x1="35.5" y1="62" x2="35.5" y2="28" stroke="currentColor" strokeWidth="2.5" opacity="0.6" />
        <ellipse cx="50" cy="46" rx="8" ry="6" transform="rotate(-15 50 46)" fill="currentColor" opacity="0.45" />
        <line x1="57.5" y1="46" x2="57.5" y2="12" stroke="currentColor" strokeWidth="2.5" opacity="0.45" />
      </svg>
      <p className="empty-state__text">Aucun morceau pour l'instant.</p>
      <p className="empty-state__sub">Créez votre première partition et commencez à composer.</p>
      <button type="button" className="btn btn--accent" onClick={onCreate} disabled={creating}>
        {creating ? 'Création…' : '+ Nouveau morceau'}
      </button>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const fetchSongs = useCallback(async () => {
    const { data, error: err } = await supabase
      .from(SONGS_TABLE)
      .select('id, name, bpm, time_signature, updated_at, measures')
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
        measureCount: Array.isArray(r.measures) ? r.measures.length : 1,
      })),
    );
    setLoading(false);
  }, []);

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
    if (!isSupabaseConfigured) { setError('config'); return; }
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
    if (!window.confirm(`Supprimer définitivement « ${name || 'Sans titre'} » ?`)) return;
    setDeletingId(songId);
    try {
      const { error: err } = await supabase.from(SONGS_TABLE).delete().eq('id', songId);
      if (err) throw err;
      setSongs((prev) => prev.filter((s) => s.id !== songId));
    } catch (err) {
      setError(err.message || String(err));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="dashboard">
      <header className="dashboard__header">
        <div>
          <h1 className="dashboard__title">Partiture</h1>
          <p className="dashboard__subtitle">Vos partitions, comme au café.</p>
        </div>
        {songs.length > 0 && (
          <button type="button" className="btn btn--accent" onClick={createSong} disabled={creating}>
            {creating ? 'Création…' : '+ Nouveau morceau'}
          </button>
        )}
      </header>

      {error === 'config' && (
        <div className="banner banner--warn">
          Supabase n'est pas encore configuré. Renseignez vos clés dans <code>.env</code> puis exécutez <code>supabase/schema.sql</code>.
        </div>
      )}
      {error && error !== 'config' && <div className="banner banner--error">Erreur : {error}</div>}

      {loading ? (
        <p className="dashboard__empty">Chargement…</p>
      ) : songs.length === 0 ? (
        <EmptyState onCreate={createSong} creating={creating} />
      ) : (
        <ul className="song-list">
          {songs.map((s) => (
            <li
              key={s.id}
              className="song-card"
              onClick={() => navigate(`/editor/${s.id}`)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && navigate(`/editor/${s.id}`)}
            >
              <div className="song-card__icon" aria-hidden="true">♪</div>
              <div className="song-card__info">
                <span className="song-card__name">{s.name || 'Sans titre'}</span>
                <span className="song-card__meta">
                  {s.measureCount} mesure{s.measureCount > 1 ? 's' : ''} · {s.timeSignature || '4/4'} · {s.bpm || 120} BPM · modifié le {formatDate(s.updatedAt)}
                </span>
              </div>
              <button
                type="button"
                className="btn btn--danger btn--small song-card__delete"
                onClick={(e) => removeSong(e, s.id, s.name)}
                disabled={deletingId === s.id}
                title="Supprimer ce morceau"
              >
                {deletingId === s.id ? '…' : '✕'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

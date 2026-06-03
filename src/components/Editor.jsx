import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase, SONGS_TABLE, isSupabaseConfigured, rowToSong, songToRow } from '../supabase';
import { ticksPerMeasure, durationTicks, tickToX } from '../lib/music';
import Toolbar from './Toolbar';
import StaffCanvas from './StaffCanvas';
import NotesPalette, { ToolIcon, toolKey } from './NotesPalette';
import ExportModal from './ExportModal';
import PlaybackEngine from './PlaybackEngine';

// ===========================================================================
// Editor — orchestre l'ensemble : chargement/sauvegarde Supabase, état du
// morceau, glisser-déposer depuis la palette, lecture audio et export.
// ===========================================================================

function emptySong(id) {
  return {
    id,
    name: 'Nouveau morceau',
    bpm: 120,
    timeSignature: '4/4',
    measures: [{ index: 0, treble: [], bass: [] }],
  };
}

// Garantit une structure cohérente (indices, tableaux, identifiants de notes).
function normalize(id, data) {
  const measures = (data.measures && data.measures.length ? data.measures : [{ index: 0, treble: [], bass: [] }]).map(
    (m, i) => ({
      index: typeof m.index === 'number' ? m.index : i,
      treble: (m.treble || []).map(normalizeNote),
      bass: (m.bass || []).map(normalizeNote),
    }),
  );
  return {
    id,
    name: data.name ?? 'Sans titre',
    bpm: data.bpm ?? 120,
    timeSignature: data.timeSignature ?? '4/4',
    measures,
  };
}

function normalizeNote(n) {
  return {
    id: n.id || crypto.randomUUID(),
    pitch: n.pitch ?? null,
    duration: n.duration || '4n',
    slot: n.slot || 0,
    accidental: n.accidental ?? null,
    rest: !!n.rest,
  };
}

export default function Editor() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [song, setSong] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [selectedTool, setSelectedTool] = useState(null);
  const [accidental, setAccidental] = useState(null);
  const [hand, setHand] = useState('right');
  const [selectedNoteId, setSelectedNoteId] = useState(null);

  const [cursorTick, setCursorTick] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioStatus, setAudioStatus] = useState(null);

  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [showExport, setShowExport] = useState(false);

  const [draggingTool, setDraggingTool] = useState(null);
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });

  const staffRef = useRef(null);
  const engineRef = useRef(null);
  const songRef = useRef(null);
  const dirtyRef = useRef(false);
  const playStartRef = useRef(0);

  useEffect(() => {
    songRef.current = song;
  }, [song]);

  // --- Moteur audio ---------------------------------------------------------
  useEffect(() => {
    engineRef.current = new PlaybackEngine();
    return () => {
      engineRef.current?.dispose();
    };
  }, []);

  // --- Chargement Supabase --------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    async function load() {
      if (!isSupabaseConfigured) {
        setLoadError('config');
        setSong(emptySong(id));
        setLoading(false);
        return;
      }
      try {
        const { data, error } = await supabase
          .from(SONGS_TABLE)
          .select('*')
          .eq('id', id)
          .maybeSingle();
        if (cancelled) return;
        if (error) throw error;
        setSong(data ? normalize(id, rowToSong(data)) : emptySong(id));
      } catch (e) {
        if (cancelled) return;
        setLoadError(e.message || String(e));
        setSong(emptySong(id));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // --- Mutations de l'état --------------------------------------------------
  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    setDirty(true);
  }, []);

  const updateSong = useCallback(
    (updater) => {
      setSong((prev) => (prev ? updater(prev) : prev));
      markDirty();
    },
    [markDirty],
  );

  const addNote = useCallback(
    (placement, tool) => {
      const note = {
        id: crypto.randomUUID(),
        duration: tool.duration,
        slot: placement.slot,
        rest: tool.type === 'rest',
        pitch: tool.type === 'rest' ? null : placement.pitch,
        accidental: tool.type === 'rest' ? null : accidental,
      };
      updateSong((s) => ({
        ...s,
        measures: s.measures.map((m) =>
          m.index === placement.measureIndex
            ? { ...m, [placement.clef]: [...m[placement.clef], note] }
            : m,
        ),
      }));
      setSelectedNoteId(note.id);
    },
    [accidental, updateSong],
  );

  const removeNote = useCallback(
    (noteId) => {
      if (!noteId) return;
      updateSong((s) => ({
        ...s,
        measures: s.measures.map((m) => ({
          ...m,
          treble: m.treble.filter((n) => n.id !== noteId),
          bass: m.bass.filter((n) => n.id !== noteId),
        })),
      }));
      setSelectedNoteId(null);
    },
    [updateSong],
  );

  const addMeasure = useCallback(() => {
    updateSong((s) => ({
      ...s,
      measures: [...s.measures, { index: s.measures.length, treble: [], bass: [] }],
    }));
  }, [updateSong]);

  const changeTimeSignature = useCallback(
    (newTs) => {
      const s = songRef.current;
      if (!s || newTs === s.timeSignature) return;
      const hasNotes = s.measures.some((m) => m.treble.length || m.bass.length);
      if (hasNotes) {
        const ok = window.confirm(
          'Changer la signature rythmique peut décaler les notes existantes. Continuer ?',
        );
        if (!ok) return;
      }
      const tpm = ticksPerMeasure(newTs);
      const clampNotes = (arr) =>
        arr.map((n) => ({
          ...n,
          slot: Math.max(0, Math.min(tpm - durationTicks(n.duration), n.slot)),
        }));
      updateSong((cur) => ({
        ...cur,
        timeSignature: newTs,
        measures: cur.measures.map((m) => ({
          ...m,
          treble: clampNotes(m.treble),
          bass: clampNotes(m.bass),
        })),
      }));
    },
    [updateSong],
  );

  // --- Sauvegarde -----------------------------------------------------------
  const save = useCallback(async () => {
    const s = songRef.current;
    if (!s) return;
    if (!isSupabaseConfigured) {
      setLoadError('config');
      return;
    }
    setSaving(true);
    try {
      // upsert : insère le morceau s'il n'existe pas encore, le met à jour sinon.
      const { error } = await supabase.from(SONGS_TABLE).upsert(songToRow(s));
      if (error) throw error;
      dirtyRef.current = false;
      setDirty(false);
    } catch (e) {
      setLoadError(e.message || String(e));
    } finally {
      setSaving(false);
    }
  }, []);

  // Autosave toutes les 30 s si des modifications sont en attente.
  useEffect(() => {
    const t = setInterval(() => {
      if (dirtyRef.current && isSupabaseConfigured) save();
    }, 30000);
    return () => clearInterval(t);
  }, [save]);

  // --- Lecture --------------------------------------------------------------
  const handlePlay = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || !songRef.current) return;
    setAudioStatus('loading');
    try {
      await engine.init();
    } catch (e) {
      /* le moteur bascule sur le synthé en interne */
    }
    setAudioStatus(engine.status);

    const from = cursorTick ?? 0;
    playStartRef.current = from;
    setIsPlaying(true);
    engine.play(songRef.current, from, {
      onTick: (t) => {
        setCursorTick(t);
        staffRef.current?.scrollToX(tickToX(t, songRef.current.timeSignature));
      },
      onEnd: () => {
        setIsPlaying(false);
        setCursorTick(playStartRef.current);
      },
    });
  }, [cursorTick]);

  const handleStop = useCallback(() => {
    engineRef.current?.stop();
    setIsPlaying(false);
    setCursorTick(0);
  }, []);

  // --- Glisser-déposer depuis la palette ------------------------------------
  const handleToolPointerDown = useCallback(
    (tool, e) => {
      e.preventDefault();
      const start = { x: e.clientX, y: e.clientY };
      const state = { dragging: false };

      const onMove = (ev) => {
        const dist = Math.hypot(ev.clientX - start.x, ev.clientY - start.y);
        if (!state.dragging && dist > 5) {
          state.dragging = true;
          setDraggingTool(tool);
        }
        if (state.dragging) setDragPos({ x: ev.clientX, y: ev.clientY });
      };

      const onUp = (ev) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        setDraggingTool(null);
        if (state.dragging) {
          if (staffRef.current?.isInside(ev.clientX, ev.clientY)) {
            const placement = staffRef.current.clientToPlacement(ev.clientX, ev.clientY);
            addNote(placement, tool);
          }
        } else {
          // simple clic → (dé)sélection de l'outil pour le mode clic-pour-poser
          setSelectedTool((prev) => (toolKey(prev) === toolKey(tool) ? null : tool));
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [addNote],
  );

  // --- Suppression au clavier ----------------------------------------------
  useEffect(() => {
    function onKey(e) {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNoteId) {
        e.preventDefault();
        removeNote(selectedNoteId);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedNoteId, removeNote]);

  // --- Rendu ----------------------------------------------------------------
  if (loading || !song) {
    return <div className="editor-loading">Chargement de la partition…</div>;
  }

  return (
    <div className="editor">
      <Toolbar
        name={song.name}
        bpm={song.bpm}
        timeSignature={song.timeSignature}
        isPlaying={isPlaying}
        saving={saving}
        dirty={dirty}
        audioStatus={audioStatus}
        onChangeName={(v) => updateSong((s) => ({ ...s, name: v }))}
        onChangeBpm={(v) => updateSong((s) => ({ ...s, bpm: v }))}
        onChangeTimeSignature={changeTimeSignature}
        onPlay={handlePlay}
        onStop={handleStop}
        onExport={() => setShowExport(true)}
        onSave={save}
        onBack={() => navigate('/')}
      />

      {loadError === 'config' ? (
        <div className="banner banner--warn">
          Supabase n'est pas configuré : vos modifications ne seront pas sauvegardées. Renseignez vos
          clés dans <code>.env</code> (ou <code>src/supabase.js</code>). Vous pouvez tout de même
          éditer, jouer et exporter localement.
        </div>
      ) : loadError ? (
        <div className="banner banner--error">Erreur Supabase : {loadError}</div>
      ) : null}

      <main className="editor__stage">
        <div className="editor__hint">
          Glissez une note depuis la palette, ou sélectionnez-en une puis cliquez sur la portée.
          Cliquez sur une note pour la sélectionner, puis Suppr pour l'effacer.
          {selectedNoteId && (
            <button
              type="button"
              className="btn btn--danger btn--small"
              onClick={() => removeNote(selectedNoteId)}
            >
              🗑 Supprimer la note
            </button>
          )}
        </div>
        <StaffCanvas
          ref={staffRef}
          song={song}
          hand={hand}
          selectedTool={selectedTool}
          selectedNoteId={selectedNoteId}
          cursorTick={cursorTick}
          isPlaying={isPlaying}
          onSelectNote={(id) => setSelectedNoteId(id)}
          onPlaceNote={(placement) => addNote(placement, selectedTool)}
          onSetCursor={(tick) => {
            setSelectedNoteId(null);
            setCursorTick(tick);
          }}
          onAddMeasure={addMeasure}
        />
      </main>

      <NotesPalette
        selectedTool={selectedTool}
        onToolPointerDown={handleToolPointerDown}
        accidental={accidental}
        onChangeAccidental={setAccidental}
        hand={hand}
        onChangeHand={setHand}
      />

      {draggingTool && (
        <div className="drag-preview" style={{ left: dragPos.x, top: dragPos.y }}>
          <ToolIcon tool={draggingTool} color="#2C1A0E" />
        </div>
      )}

      {showExport && <ExportModal song={song} onClose={() => setShowExport(false)} />}
    </div>
  );
}

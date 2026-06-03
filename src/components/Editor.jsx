import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase, SONGS_TABLE, isSupabaseConfigured, rowToSong, songToRow } from '../supabase';
import { DURATIONS, ticksPerMeasure, durationTicks, tickToX, pitchLabelFr } from '../lib/music';
import Toolbar from './Toolbar';
import StaffCanvas from './StaffCanvas';
import NotesPalette, { DURATION_TOOLS, REST_TOOLS, toolKey } from './NotesPalette';
import ExportModal from './ExportModal';
import PlaybackEngine from './PlaybackEngine';

function emptySong(id) {
  return {
    id,
    name: 'Nouveau morceau',
    bpm: 120,
    timeSignature: '4/4',
    measures: [{ index: 0, treble: [], bass: [] }],
  };
}

function normalize(id, data) {
  const measures = (data.measures?.length ? data.measures : [{ index: 0, treble: [], bass: [] }]).map(
    (m, i) => ({
      index: typeof m.index === 'number' ? m.index : i,
      treble: (m.treble || []).map(normalizeNote),
      bass: (m.bass || []).map(normalizeNote),
    }),
  );
  return { id, name: data.name ?? 'Sans titre', bpm: data.bpm ?? 120, timeSignature: data.timeSignature ?? '4/4', measures };
}

function normalizeNote(n) {
  return {
    id: n.id || crypto.randomUUID(),
    pitch: n.pitch ?? null,
    duration: n.duration || '4n',
    slot: n.slot ?? 0,
    accidental: n.accidental ?? null,
    rest: !!n.rest,
  };
}

const KEY_DURATION = { '1': '1n', '2': '2n', '3': '4n', '4': '8n', '5': '16n', '6': '32n' };
const HISTORY_LIMIT = 60;

export default function Editor() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [song, setSong] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [saveError, setSaveError] = useState(null);

  const [selectedTool, setSelectedTool] = useState(null);
  const [accidental, setAccidental] = useState(null);
  const [selectedNoteId, setSelectedNoteId] = useState(null);
  const [hoverPitch, setHoverPitch] = useState(null);

  const [cursorTick, setCursorTick] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioStatus, setAudioStatus] = useState(null);

  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [showExport, setShowExport] = useState(false);

  // Undo/redo
  const [historyIdx, setHistoryIdx] = useState(0);
  const [historyLen, setHistoryLen] = useState(1);
  const historyRef = useRef({ stack: [], index: 0 });

  const [draggingTool, setDraggingTool] = useState(null);
  const [dragPos, setDragPos] = useState({ x: 0, y: 0 });

  const staffRef = useRef(null);
  const engineRef = useRef(null);
  const songRef = useRef(null);
  const dirtyRef = useRef(false);
  const playStartRef = useRef(0);

  useEffect(() => { songRef.current = song; }, [song]);

  useEffect(() => {
    engineRef.current = new PlaybackEngine();
    return () => engineRef.current?.dispose();
  }, []);

  // Chargement Supabase
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setSaveError(null);

    async function load() {
      if (!isSupabaseConfigured) {
        setLoadError('config');
        const s = emptySong(id);
        setSong(s);
        historyRef.current = { stack: [s], index: 0 };
        setHistoryIdx(0);
        setHistoryLen(1);
        setLoading(false);
        return;
      }
      try {
        const { data, error } = await supabase.from(SONGS_TABLE).select('*').eq('id', id).maybeSingle();
        if (cancelled) return;
        if (error) throw error;
        const s = data ? normalize(id, rowToSong(data)) : emptySong(id);
        setSong(s);
        historyRef.current = { stack: [s], index: 0 };
        setHistoryIdx(0);
        setHistoryLen(1);
      } catch (e) {
        if (cancelled) return;
        setLoadError(e.message || String(e));
        const s = emptySong(id);
        setSong(s);
        historyRef.current = { stack: [s], index: 0 };
        setHistoryIdx(0);
        setHistoryLen(1);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [id]);

  const markDirty = useCallback(() => { dirtyRef.current = true; setDirty(true); }, []);

  const updateSong = useCallback((updater) => {
    const prev = songRef.current;
    if (!prev) return;
    const next = updater(prev);
    // Push to undo history (drops any redo future)
    const { stack, index } = historyRef.current;
    const newStack = [...stack.slice(0, index + 1), next];
    const trimmed = newStack.length > HISTORY_LIMIT ? newStack.slice(-HISTORY_LIMIT) : newStack;
    const newIndex = trimmed.length - 1;
    historyRef.current = { stack: trimmed, index: newIndex };
    setHistoryIdx(newIndex);
    setHistoryLen(trimmed.length);
    setSong(next);
    markDirty();
  }, [markDirty]);

  const undo = useCallback(() => {
    const { stack, index } = historyRef.current;
    if (index <= 0) return;
    const newIndex = index - 1;
    historyRef.current = { ...historyRef.current, index: newIndex };
    const s = stack[newIndex];
    setSong(s);
    songRef.current = s;
    setHistoryIdx(newIndex);
    markDirty();
  }, [markDirty]);

  const redo = useCallback(() => {
    const { stack, index } = historyRef.current;
    if (index >= stack.length - 1) return;
    const newIndex = index + 1;
    historyRef.current = { ...historyRef.current, index: newIndex };
    const s = stack[newIndex];
    setSong(s);
    songRef.current = s;
    setHistoryIdx(newIndex);
    markDirty();
  }, [markDirty]);

  const canUndo = historyIdx > 0;
  const canRedo = historyIdx < historyLen - 1;

  const addNote = useCallback((placement, tool) => {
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
        m.index === placement.measureIndex ? { ...m, [placement.clef]: [...m[placement.clef], note] } : m,
      ),
    }));
    setSelectedNoteId(note.id);
  }, [accidental, updateSong]);

  const removeNote = useCallback((noteId) => {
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
  }, [updateSong]);

  const addMeasure = useCallback(() => {
    updateSong((s) => ({
      ...s,
      measures: [...s.measures, { index: s.measures.length, treble: [], bass: [] }],
    }));
  }, [updateSong]);

  const changeTimeSignature = useCallback((newTs) => {
    const s = songRef.current;
    if (!s || newTs === s.timeSignature) return;
    const hasNotes = s.measures.some((m) => m.treble.length || m.bass.length);
    if (hasNotes && !window.confirm('Changer la signature rythmique peut décaler les notes existantes. Continuer ?')) return;
    const tpm = ticksPerMeasure(newTs);
    const clamp = (arr) => arr.map((n) => ({ ...n, slot: Math.max(0, Math.min(tpm - durationTicks(n.duration), n.slot)) }));
    updateSong((cur) => ({
      ...cur,
      timeSignature: newTs,
      measures: cur.measures.map((m) => ({ ...m, treble: clamp(m.treble), bass: clamp(m.bass) })),
    }));
  }, [updateSong]);

  // Sauvegarde
  const save = useCallback(async () => {
    const s = songRef.current;
    if (!s || !isSupabaseConfigured) return;
    setSaving(true);
    setSaveError(null);
    try {
      const { error } = await supabase.from(SONGS_TABLE).upsert(songToRow(s));
      if (error) throw error;
      dirtyRef.current = false;
      setDirty(false);
    } catch (e) {
      setSaveError(e.message || String(e));
    } finally {
      setSaving(false);
    }
  }, []);

  // Autosave : 3 secondes après la dernière modification
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => {
      if (dirtyRef.current && isSupabaseConfigured) save();
    }, 3000);
    return () => clearTimeout(t);
  }, [dirty, save]);

  // Lecture
  const handlePlay = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine || !songRef.current) return;
    setAudioStatus('loading');
    try { await engine.init(); } catch (e) { /* bascule interne */ }
    setAudioStatus(engine.status);
    const from = cursorTick ?? 0;
    playStartRef.current = from;
    setIsPlaying(true);
    engine.play(songRef.current, from, {
      onTick: (t) => {
        setCursorTick(t);
        staffRef.current?.scrollToX(tickToX(t, songRef.current.timeSignature));
      },
      onEnd: () => { setIsPlaying(false); setCursorTick(playStartRef.current); },
    });
  }, [cursorTick]);

  const handleStop = useCallback(() => {
    engineRef.current?.stop();
    setIsPlaying(false);
    setCursorTick(0);
  }, []);

  // Glisser-déposer depuis la palette
  const handleToolPointerDown = useCallback((tool, e) => {
    e.preventDefault();
    const start = { x: e.clientX, y: e.clientY };
    const state = { dragging: false };

    const onMove = (ev) => {
      if (!state.dragging && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 5) {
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
          addNote(staffRef.current.clientToPlacement(ev.clientX, ev.clientY), tool);
        }
      } else {
        setSelectedTool((prev) => (toolKey(prev) === toolKey(tool) ? null : tool));
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }, [addNote]);

  // Note sélectionnée (pour info dans la barre)
  const selectedNote = useMemo(() => {
    if (!song || !selectedNoteId) return null;
    for (const m of song.measures) {
      for (const clef of ['treble', 'bass']) {
        const n = m[clef].find((note) => note.id === selectedNoteId);
        if (n) return n;
      }
    }
    return null;
  }, [song, selectedNoteId]);

  // Raccourcis clavier
  useEffect(() => {
    function onKey(e) {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const { key } = e;

      // Ctrl+S : sauvegarder
      if ((e.ctrlKey || e.metaKey) && (key === 's' || key === 'S')) {
        e.preventDefault();
        save();
        return;
      }

      // Ctrl+Z : annuler
      if ((e.ctrlKey || e.metaKey) && (key === 'z' || key === 'Z') && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }

      // Ctrl+Y / Ctrl+Shift+Z : rétablir
      if ((e.ctrlKey || e.metaKey) && ((key === 'y' || key === 'Y') || ((key === 'z' || key === 'Z') && e.shiftKey))) {
        e.preventDefault();
        redo();
        return;
      }

      // Espace : play/stop
      if (key === ' ') {
        e.preventDefault();
        isPlaying ? handleStop() : handlePlay();
        return;
      }

      // 1–6 : durée de note (garde le type note/silence)
      if (KEY_DURATION[key]) {
        const dur = KEY_DURATION[key];
        setSelectedTool((prev) => {
          const type = prev?.type || 'note';
          const tools = type === 'rest' ? REST_TOOLS : DURATION_TOOLS;
          return tools.find((t) => t.duration === dur) || { type, duration: dur, label: DURATIONS[dur].label };
        });
        return;
      }

      // R : basculer note ↔ silence (même durée)
      if (key === 'r' || key === 'R') {
        setSelectedTool((prev) => {
          if (!prev) return REST_TOOLS[2];
          const newType = prev.type === 'note' ? 'rest' : 'note';
          const tools = newType === 'rest' ? REST_TOOLS : DURATION_TOOLS;
          return tools.find((t) => t.duration === prev.duration) || prev;
        });
        return;
      }

      // Altérations
      if (key === '#') { setAccidental('sharp'); return; }
      if (key === 'b') { setAccidental((prev) => prev === 'flat' ? null : 'flat'); return; }
      if (key === 'n') { setAccidental(null); return; }

      // M : ajouter une mesure
      if (key === 'm' || key === 'M') { addMeasure(); return; }

      // Échap : déselectionner l'outil
      if (key === 'Escape') { setSelectedTool(null); setSelectedNoteId(null); return; }

      // Suppr / Backspace : effacer la note sélectionnée
      if ((key === 'Delete' || key === 'Backspace') && selectedNoteId) {
        e.preventDefault();
        removeNote(selectedNoteId);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedNoteId, removeNote, isPlaying, handlePlay, handleStop, save, addMeasure, undo, redo]);

  if (loading || !song) return <div className="editor-loading"><span className="editor-loading__spinner" />Chargement de la partition…</div>;

  return (
    <div className="editor">
      <Toolbar
        name={song.name}
        bpm={song.bpm}
        timeSignature={song.timeSignature}
        isPlaying={isPlaying}
        saving={saving}
        dirty={dirty}
        saveError={saveError}
        audioStatus={audioStatus}
        canUndo={canUndo}
        canRedo={canRedo}
        onChangeName={(v) => updateSong((s) => ({ ...s, name: v }))}
        onChangeBpm={(v) => updateSong((s) => ({ ...s, bpm: v }))}
        onChangeTimeSignature={changeTimeSignature}
        onPlay={handlePlay}
        onStop={handleStop}
        onExport={() => setShowExport(true)}
        onSave={save}
        onBack={() => navigate('/')}
        onUndo={undo}
        onRedo={redo}
      />

      {loadError === 'config' && (
        <div className="banner banner--warn">
          Supabase non configuré — modifications non sauvegardées. Vous pouvez tout de même éditer, jouer et exporter.
        </div>
      )}
      {loadError && loadError !== 'config' && (
        <div className="banner banner--error">Erreur de chargement : {loadError}</div>
      )}
      {saveError && (
        <div className="banner banner--error">Erreur de sauvegarde : {saveError}</div>
      )}

      <main className="editor__stage">
        <div className="editor__hint">
          {selectedNote ? (
            <>
              <span className="editor__hint-note">
                {selectedNote.rest
                  ? `Silence — ${DURATIONS[selectedNote.duration]?.label || selectedNote.duration}`
                  : `${pitchLabelFr(selectedNote.pitch, selectedNote.accidental)} — ${DURATIONS[selectedNote.duration]?.label}`
                }
              </span>
              <button type="button" className="btn btn--danger btn--small" onClick={() => removeNote(selectedNoteId)}>
                Supprimer (⌫)
              </button>
            </>
          ) : hoverPitch && selectedTool ? (
            <span className="editor__hint-note">⟶ {hoverPitch}</span>
          ) : selectedTool ? (
            <span>{selectedTool.label} — cliquez ou glissez sur la portée · <kbd>R</kbd> silence · <kbd>Échap</kbd> désélectionner</span>
          ) : (
            <span>
              Palette ci-dessous · <kbd>1</kbd>–<kbd>6</kbd> durées · <kbd>R</kbd> silence · <kbd>#</kbd> <kbd>b</kbd> <kbd>n</kbd> altérations · <kbd>Espace</kbd> lecture · <kbd>Ctrl+Z</kbd> annuler
            </span>
          )}
        </div>

        <StaffCanvas
          ref={staffRef}
          song={song}
          selectedTool={selectedTool}
          accidental={accidental}
          selectedNoteId={selectedNoteId}
          cursorTick={cursorTick}
          isPlaying={isPlaying}
          onSelectNote={(id) => setSelectedNoteId(id)}
          onPlaceNote={(placement) => addNote(placement, selectedTool)}
          onSetCursor={(tick) => { setSelectedNoteId(null); setCursorTick(tick); }}
          onAddMeasure={addMeasure}
          onHoverPitch={setHoverPitch}
        />
      </main>

      <NotesPalette
        selectedTool={selectedTool}
        onToolPointerDown={handleToolPointerDown}
        accidental={accidental}
        onChangeAccidental={setAccidental}
      />

      {draggingTool && (
        <div className="drag-preview" style={{ left: dragPos.x, top: dragPos.y }}>
          <svg width="34" height="44" viewBox="0 0 40 48">
            {draggingTool.type === 'note' ? (
              <>
                <ellipse cx="13" cy="33" rx="7" ry="5" transform="rotate(-18 13 33)"
                  fill={draggingTool.duration === '1n' || draggingTool.duration === '2n' ? 'none' : '#2C1A0E'}
                  stroke="#2C1A0E" strokeWidth={draggingTool.duration === '1n' || draggingTool.duration === '2n' ? 2 : 1} />
                {draggingTool.duration !== '1n' && (
                  <line x1="20" y1="33" x2="20" y2="7" stroke="#2C1A0E" strokeWidth="1.7" />
                )}
              </>
            ) : (
              <text x="20" y="32" textAnchor="middle" fontFamily="'Noto Music', serif" fontSize="30" fill="#2C1A0E">
                {'\u{1D13D}'}
              </text>
            )}
          </svg>
        </div>
      )}

      {showExport && <ExportModal song={song} onClose={() => setShowExport(false)} />}
    </div>
  );
}

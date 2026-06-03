import { TIME_SIGNATURES } from '../lib/music';

export default function Toolbar({
  name,
  bpm,
  timeSignature,
  isPlaying,
  saving,
  dirty,
  saveError,
  audioStatus,
  canUndo,
  canRedo,
  onChangeName,
  onChangeBpm,
  onChangeTimeSignature,
  onPlay,
  onStop,
  onExport,
  onSave,
  onBack,
  onUndo,
  onRedo,
}) {
  function clampBpm(value) {
    const n = Math.round(Number(value) || 0);
    return Math.max(20, Math.min(300, n));
  }

  return (
    <header className="toolbar">
      <div className="toolbar__group">
        <button type="button" className="btn btn--ghost btn--small" onClick={onBack} title="Retour au tableau de bord">
          ‹ Tableau de bord
        </button>
        <input
          className="toolbar__name"
          value={name}
          onChange={(e) => onChangeName(e.target.value)}
          placeholder="Titre du morceau"
          aria-label="Nom du morceau"
        />
      </div>

      <div className="toolbar__group">
        <label className="toolbar__field">
          <span>Tempo</span>
          <input
            type="range"
            min="20"
            max="300"
            value={bpm}
            onChange={(e) => onChangeBpm(clampBpm(e.target.value))}
            className="toolbar__slider"
          />
          <input
            type="number"
            min="20"
            max="300"
            value={bpm}
            onChange={(e) => onChangeBpm(clampBpm(e.target.value))}
            className="toolbar__bpm"
          />
          <span className="toolbar__unit">BPM</span>
        </label>

        <label className="toolbar__field">
          <span>Mesure</span>
          <select
            value={timeSignature}
            onChange={(e) => onChangeTimeSignature(e.target.value)}
            className="toolbar__select"
          >
            {TIME_SIGNATURES.map((ts) => (
              <option key={ts} value={ts}>{ts}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="toolbar__group">
        <div className="toolbar__undo-redo">
          <button
            type="button"
            className="btn btn--icon"
            onClick={onUndo}
            disabled={!canUndo}
            title="Annuler (Ctrl+Z)"
            aria-label="Annuler"
          >
            ↩
          </button>
          <button
            type="button"
            className="btn btn--icon"
            onClick={onRedo}
            disabled={!canRedo}
            title="Rétablir (Ctrl+Y)"
            aria-label="Rétablir"
          >
            ↪
          </button>
        </div>

        {audioStatus === 'loading' && <span className="toolbar__status">Chargement audio…</span>}
        {audioStatus === 'fallback' && (
          <span className="toolbar__status" title="Samples piano indisponibles — synthé de repli actif">
            ♪ Synthé
          </span>
        )}

        {isPlaying ? (
          <button type="button" className="btn btn--play btn--stop" onClick={onStop} title="Stop (Espace)">
            ◼ Stop
          </button>
        ) : (
          <button type="button" className="btn btn--play" onClick={onPlay} title="Lecture (Espace)">
            ▶ Play
          </button>
        )}

        <button type="button" className="btn btn--ghost" onClick={onExport} title="Exporter MIDI / PDF">
          Exporter
        </button>

        <button
          type="button"
          className={`btn btn--save${dirty ? ' btn--save--dirty' : ''}${saveError ? ' btn--save--error' : ''}`}
          onClick={onSave}
          disabled={saving}
          title={saveError ? `Erreur : ${saveError}` : dirty ? 'Modifications non sauvegardées (Ctrl+S)' : 'Sauvegardé (Ctrl+S)'}
        >
          {saving ? 'Sauvegarde…' : saveError ? '⚠ Erreur' : dirty ? '● Sauvegarder' : '✓ Sauvegardé'}
        </button>
      </div>
    </header>
  );
}

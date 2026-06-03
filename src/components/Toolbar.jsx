import { TIME_SIGNATURES } from '../lib/music';

// ===========================================================================
// Toolbar — barre du haut de l'éditeur.
// Nom éditable, tempo (slider + champ), signature rythmique, transport
// (Play/Stop), export, sauvegarde et retour au tableau de bord.
// ===========================================================================
export default function Toolbar({
  name,
  bpm,
  timeSignature,
  isPlaying,
  saving,
  dirty,
  audioStatus,
  onChangeName,
  onChangeBpm,
  onChangeTimeSignature,
  onPlay,
  onStop,
  onExport,
  onSave,
  onBack,
}) {
  function clampBpm(value) {
    const n = Math.round(Number(value) || 0);
    return Math.max(20, Math.min(300, n));
  }

  return (
    <header className="toolbar">
      <div className="toolbar__group">
        <button type="button" className="btn btn--ghost" onClick={onBack} title="Retour">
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
              <option key={ts} value={ts}>
                {ts}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="toolbar__group">
        {audioStatus === 'loading' && <span className="toolbar__status">Chargement du piano…</span>}
        {audioStatus === 'fallback' && (
          <span className="toolbar__status" title="Samples Salamander indisponibles">
            Synthé (repli)
          </span>
        )}
        {isPlaying ? (
          <button type="button" className="btn" onClick={onStop}>
            ◼ Stop
          </button>
        ) : (
          <button type="button" className="btn" onClick={onPlay}>
            ▶ Play
          </button>
        )}
        <button type="button" className="btn btn--ghost" onClick={onExport}>
          Exporter
        </button>
        <button type="button" className="btn btn--accent" onClick={onSave} disabled={saving}>
          {saving ? 'Sauvegarde…' : dirty ? 'Sauvegarder •' : 'Sauvegarder'}
        </button>
      </div>
    </header>
  );
}

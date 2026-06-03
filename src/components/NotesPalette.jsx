import { FLAG_COUNT, REST_GLYPH } from '../lib/music';
import PianoKeyboard from './PianoKeyboard';

export const DURATION_TOOLS = [
  { type: 'note', duration: '1n',  label: 'Ronde',       shortcut: '1' },
  { type: 'note', duration: '2n',  label: 'Blanche',     shortcut: '2' },
  { type: 'note', duration: '4n',  label: 'Noire',       shortcut: '3' },
  { type: 'note', duration: '8n',  label: 'Croche',      shortcut: '4' },
  { type: 'note', duration: '16n', label: 'D. croche',   shortcut: '5' },
  { type: 'note', duration: '32n', label: 'T. croche',   shortcut: '6' },
];

export const REST_TOOLS = [
  { type: 'rest', duration: '1n',  label: 'Pause',       shortcut: '1' },
  { type: 'rest', duration: '2n',  label: 'Demi-pause',  shortcut: '2' },
  { type: 'rest', duration: '4n',  label: 'Soupir',      shortcut: '3' },
  { type: 'rest', duration: '8n',  label: 'Demi-soupir', shortcut: '4' },
  { type: 'rest', duration: '16n', label: '¼ soupir',    shortcut: '5' },
];

export function toolKey(tool) {
  return tool ? `${tool.type}-${tool.duration}` : null;
}

export function ToolIcon({ tool, color = '#F5F0E8' }) {
  if (tool.type === 'rest') {
    return (
      <svg width="40" height="48" viewBox="0 0 40 48">
        <text x="20" y="32" textAnchor="middle" fontFamily="'Noto Music', serif" fontSize="30" fill={color}>
          {REST_GLYPH[tool.duration]}
        </text>
      </svg>
    );
  }

  const hollow = tool.duration === '1n' || tool.duration === '2n';
  const hasStem = tool.duration !== '1n';
  const flags = FLAG_COUNT[tool.duration] || 0;
  const hx = 13, hy = 33, stemX = hx + 5.6, stemTop = 7;

  return (
    <svg width="40" height="48" viewBox="0 0 40 48">
      <ellipse
        cx={hx} cy={hy} rx={6.4} ry={4.7}
        transform={`rotate(-18 ${hx} ${hy})`}
        fill={hollow ? 'none' : color}
        stroke={color}
        strokeWidth={hollow ? 1.8 : 1}
      />
      {hasStem && <line x1={stemX} y1={hy} x2={stemX} y2={stemTop} stroke={color} strokeWidth="1.6" />}
      {Array.from({ length: flags }).map((_, i) => (
        <path key={i} d={`M ${stemX} ${stemTop + i * 7} c 10 4 11 13 4 21`}
          fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
      ))}
    </svg>
  );
}

function ToolBox({ tool, selected, onPointerDown }) {
  return (
    <button
      type="button"
      className={`tool-box${selected ? ' tool-box--selected' : ''}`}
      onPointerDown={(e) => onPointerDown(tool, e)}
      title={`${tool.label}${tool.shortcut ? ` (${tool.shortcut})` : ''}`}
    >
      <span className="tool-box__key">{tool.shortcut}</span>
      <ToolIcon tool={tool} />
      <span className="tool-box__label">{tool.label}</span>
    </button>
  );
}

export default function NotesPalette({
  selectedTool,
  onToolPointerDown,
  chordMode,
  onToggleChord,
  sustainMode,
  onToggleSustain,
  onPlaceRest,
  activeKeys,
  onPianoKeyDown,
  onPianoKeyUp,
}) {
  const selectedKey = toolKey(selectedTool);

  return (
    <div className="palette">
      {/* Ligne 1 : durées + silences + boutons d'action */}
      <div className="palette__controls">
        <div className="palette__group">
          <span className="palette__title">Notes</span>
          <div className="palette__row">
            {DURATION_TOOLS.map((tool) => (
              <ToolBox
                key={toolKey(tool)}
                tool={tool}
                selected={selectedKey === toolKey(tool)}
                onPointerDown={onToolPointerDown}
              />
            ))}
          </div>
        </div>

        <div className="palette__group">
          <span className="palette__title">Silences <span className="palette__hint" title="Touche R pour basculer">R</span></span>
          <div className="palette__row">
            {REST_TOOLS.map((tool) => (
              <ToolBox
                key={toolKey(tool)}
                tool={tool}
                selected={selectedKey === toolKey(tool)}
                onPointerDown={onToolPointerDown}
              />
            ))}
          </div>
        </div>

        {/* Boutons d'action piano */}
        <div className="palette__group palette__group--actions">
          <span className="palette__title">Actions piano</span>
          <div className="palette__actions">
            <button
              type="button"
              className="piano-action-btn"
              onClick={onPlaceRest}
              title="Insérer un silence à la position courante"
            >
              <span className="piano-action-btn__icon" style={{ fontFamily: "'Noto Music', serif", fontSize: '1.4rem' }}>
                {'\u{1D13D}'}
              </span>
              <span className="piano-action-btn__label">Silence</span>
            </button>

            <button
              type="button"
              className={`piano-action-btn${chordMode ? ' piano-action-btn--active' : ''}`}
              onClick={onToggleChord}
              title={chordMode ? 'Valider l\'accord et avancer (les notes suivantes seront en série)' : 'Mode accord : les prochaines notes seront au même temps'}
            >
              <span className="piano-action-btn__icon">
                {chordMode ? '✓' : '⊕'}
              </span>
              <span className="piano-action-btn__label">
                {chordMode ? 'Valider accord' : 'Accord'}
              </span>
            </button>

            <button
              type="button"
              className={`piano-action-btn${sustainMode ? ' piano-action-btn--active' : ''}`}
              onClick={onToggleSustain}
              title={sustainMode ? 'Relâcher la pédale de résonance' : 'Maintenir les notes (pédale de résonance)'}
            >
              <span className="piano-action-btn__icon">𝄽</span>
              <span className="piano-action-btn__label">
                {sustainMode ? 'Pédale ●' : 'Pédale'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Ligne 2 : clavier de piano */}
      <div className="palette__piano-row">
        <PianoKeyboard
          activeKeys={activeKeys}
          onKeyDown={onPianoKeyDown}
          onKeyUp={onPianoKeyUp}
        />
      </div>
    </div>
  );
}

// ===========================================================================
// NotesPalette — barre fixe en bas de page.
// Deux groupes (Durées / Silences), un toggle d'altération et un toggle de
// main. Chaque "box" peut être glissée (drag) ou cliquée (sélection) pour
// poser ensuite la note sur la portée.
// ===========================================================================

const FLAG_COUNT = { '8n': 1, '16n': 2, '32n': 3 };
const REST_GLYPH = {
  '1n': '\u{1D13B}',
  '2n': '\u{1D13C}',
  '4n': '\u{1D13D}',
  '8n': '\u{1D13E}',
  '16n': '\u{1D13F}',
};

export const DURATION_TOOLS = [
  { type: 'note', duration: '1n', label: 'Ronde' },
  { type: 'note', duration: '2n', label: 'Blanche' },
  { type: 'note', duration: '4n', label: 'Noire' },
  { type: 'note', duration: '8n', label: 'Croche' },
  { type: 'note', duration: '16n', label: 'Double croche' },
  { type: 'note', duration: '32n', label: 'Triple croche' },
];

export const REST_TOOLS = [
  { type: 'rest', duration: '1n', label: 'Pause' },
  { type: 'rest', duration: '2n', label: 'Demi-pause' },
  { type: 'rest', duration: '4n', label: 'Soupir' },
  { type: 'rest', duration: '8n', label: 'Demi-soupir' },
  { type: 'rest', duration: '16n', label: 'Quart de soupir' },
];

export function toolKey(tool) {
  return tool ? `${tool.type}-${tool.duration}` : null;
}

// Icône réutilisable (palette + aperçu de glisser-déposer).
export function ToolIcon({ tool, color = '#F5F0E8' }) {
  if (tool.type === 'rest') {
    return (
      <svg width="40" height="48" viewBox="0 0 40 48">
        <text
          x="20"
          y="32"
          textAnchor="middle"
          fontFamily="'Noto Music', serif"
          fontSize="30"
          fill={color}
        >
          {REST_GLYPH[tool.duration]}
        </text>
      </svg>
    );
  }

  const hollow = tool.duration === '1n' || tool.duration === '2n';
  const hasStem = tool.duration !== '1n';
  const flags = FLAG_COUNT[tool.duration] || 0;
  const hx = 13;
  const hy = 33;
  const stemX = hx + 5.6;
  const stemTop = 7;

  const flagPaths = [];
  for (let i = 0; i < flags; i += 1) {
    flagPaths.push(`M ${stemX} ${stemTop + i * 7} c 10 4 11 13 4 21`);
  }

  return (
    <svg width="40" height="48" viewBox="0 0 40 48">
      <ellipse
        cx={hx}
        cy={hy}
        rx={6.4}
        ry={4.7}
        transform={`rotate(-18 ${hx} ${hy})`}
        fill={hollow ? 'none' : color}
        stroke={color}
        strokeWidth={hollow ? 1.8 : 1}
      />
      {hasStem && (
        <line x1={stemX} y1={hy} x2={stemX} y2={stemTop} stroke={color} strokeWidth="1.6" />
      )}
      {flagPaths.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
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
      title={tool.label}
    >
      <ToolIcon tool={tool} />
      <span className="tool-box__label">{tool.label}</span>
    </button>
  );
}

export default function NotesPalette({
  selectedTool,
  onToolPointerDown,
  accidental,
  onChangeAccidental,
  hand,
  onChangeHand,
}) {
  const selectedKey = toolKey(selectedTool);

  return (
    <div className="palette">
      <div className="palette__group">
        <span className="palette__title">Durées</span>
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
        <span className="palette__title">Silences</span>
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

      <div className="palette__group palette__group--toggles">
        <span className="palette__title">Altération</span>
        <div className="toggle-set">
          <button
            type="button"
            className={`toggle${accidental === 'sharp' ? ' toggle--active' : ''}`}
            onClick={() => onChangeAccidental('sharp')}
            title="Dièse"
          >
            &#9839;
          </button>
          <button
            type="button"
            className={`toggle${accidental == null ? ' toggle--active' : ''}`}
            onClick={() => onChangeAccidental(null)}
            title="Naturel (aucune altération)"
          >
            &#9838;
          </button>
          <button
            type="button"
            className={`toggle${accidental === 'flat' ? ' toggle--active' : ''}`}
            onClick={() => onChangeAccidental('flat')}
            title="Bémol"
          >
            &#9837;
          </button>
        </div>

        <span className="palette__title palette__title--spaced">Main</span>
        <div className="toggle-set">
          <button
            type="button"
            className={`toggle toggle--wide${hand === 'right' ? ' toggle--active' : ''}`}
            onClick={() => onChangeHand('right')}
          >
            Main droite
          </button>
          <button
            type="button"
            className={`toggle toggle--wide${hand === 'left' ? ' toggle--active' : ''}`}
            onClick={() => onChangeHand('left')}
          >
            Main gauche
          </button>
        </div>
      </div>
    </div>
  );
}

const FLAG_COUNT = { '8n': 1, '16n': 2, '32n': 3 };
const REST_GLYPH = {
  '1n': '\u{1D13B}',
  '2n': '\u{1D13C}',
  '4n': '\u{1D13D}',
  '8n': '\u{1D13E}',
  '16n': '\u{1D13F}',
};

export const DURATION_TOOLS = [
  { type: 'note', duration: '1n', label: 'Ronde',         shortcut: '1' },
  { type: 'note', duration: '2n', label: 'Blanche',       shortcut: '2' },
  { type: 'note', duration: '4n', label: 'Noire',         shortcut: '3' },
  { type: 'note', duration: '8n', label: 'Croche',        shortcut: '4' },
  { type: 'note', duration: '16n', label: 'Double',       shortcut: '5' },
  { type: 'note', duration: '32n', label: 'Triple',       shortcut: '6' },
];

export const REST_TOOLS = [
  { type: 'rest', duration: '1n', label: 'Pause',         shortcut: 'R+1' },
  { type: 'rest', duration: '2n', label: 'Demi-pause',    shortcut: 'R+2' },
  { type: 'rest', duration: '4n', label: 'Soupir',        shortcut: 'R+3' },
  { type: 'rest', duration: '8n', label: 'Demi-soupir',   shortcut: 'R+4' },
  { type: 'rest', duration: '16n', label: '¼ soupir',     shortcut: 'R+5' },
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
  accidental,
  onChangeAccidental,
}) {
  const selectedKey = toolKey(selectedTool);

  return (
    <div className="palette">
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
        <span className="palette__title">Silences <span className="palette__hint">R</span></span>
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
            onClick={() => onChangeAccidental(accidental === 'sharp' ? null : 'sharp')}
            title="Dièse (#)"
          >
            ♯
          </button>
          <button
            type="button"
            className={`toggle${accidental == null ? ' toggle--active' : ''}`}
            onClick={() => onChangeAccidental(null)}
            title="Naturel (n)"
          >
            ♮
          </button>
          <button
            type="button"
            className={`toggle${accidental === 'flat' ? ' toggle--active' : ''}`}
            onClick={() => onChangeAccidental(accidental === 'flat' ? null : 'flat')}
            title="Bémol (b)"
          >
            ♭
          </button>
        </div>
      </div>
    </div>
  );
}

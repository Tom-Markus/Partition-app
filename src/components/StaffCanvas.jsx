import { forwardRef, useImperativeHandle, useRef } from 'react';
import {
  LAYOUT,
  durationTicks,
  ticksPerMeasure,
  pitchY,
  yToDiatonic,
  diatonicToPitch,
  clampDiatonic,
  measureStartX,
  slotX,
  usableWidth,
  tickToX,
  totalWidth,
  staffTop,
  parseTimeSignature,
} from '../lib/music';

// ===========================================================================
// StaffCanvas — rendu SVG du grand staff (clé de sol + clé de fa).
// Gère aussi les clics : sélection d'une note, pose au clic, déplacement du
// curseur de lecture. Le glisser-déposer depuis la palette est piloté par
// l'Editor, qui appelle la méthode exposée `clientToPlacement`.
// ===========================================================================

const TREBLE_CLEF = '\u{1D11E}'; // 𝄞
const BASS_CLEF = '\u{1D122}'; // 𝄢

const REST_GLYPH = {
  '1n': '\u{1D13B}', // 𝄻 pause (ronde)
  '2n': '\u{1D13C}', // 𝄼 demi-pause
  '4n': '\u{1D13D}', // 𝄽 soupir
  '8n': '\u{1D13E}', // 𝄾 demi-soupir
  '16n': '\u{1D13F}', // 𝄿 quart de soupir
};

const FLAG_COUNT = { '8n': 1, '16n': 2, '32n': 3 };

const INK = '#1c1208';
const PAPER = '#FFFDF7';
const ACCENT = '#8B5230';

// --- Altérations (dessinées en formes SVG pour un rendu net) ---------------
function Accidental({ ax, ay, type, color }) {
  if (type === 'sharp') {
    return (
      <g stroke={color} strokeLinecap="round">
        <line x1={ax - 3} y1={ay - 8} x2={ax - 3} y2={ay + 6} strokeWidth="1.3" />
        <line x1={ax + 3} y1={ay - 6} x2={ax + 3} y2={ay + 8} strokeWidth="1.3" />
        <line x1={ax - 6} y1={ay - 1} x2={ax + 6} y2={ay - 3} strokeWidth="2.4" />
        <line x1={ax - 6} y1={ay + 5} x2={ax + 6} y2={ay + 3} strokeWidth="2.4" />
      </g>
    );
  }
  if (type === 'flat') {
    return (
      <g stroke={color} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <line x1={ax - 3} y1={ay - 11} x2={ax - 3} y2={ay + 5} strokeWidth="1.4" />
        <path
          d={`M ${ax - 3} ${ay - 1} C ${ax + 6} ${ay - 3}, ${ax + 6} ${ay + 5}, ${ax - 3} ${ay + 5}`}
          strokeWidth="1.6"
        />
      </g>
    );
  }
  if (type === 'natural') {
    return (
      <g stroke={color} strokeLinecap="round">
        <line x1={ax - 3} y1={ay - 9} x2={ax - 3} y2={ay + 3} strokeWidth="1.3" />
        <line x1={ax + 3} y1={ay - 3} x2={ax + 3} y2={ay + 9} strokeWidth="1.3" />
        <line x1={ax - 3} y1={ay - 2} x2={ax + 3} y2={ay - 4} strokeWidth="2" />
        <line x1={ax - 3} y1={ay + 4} x2={ax + 3} y2={ay + 2} strokeWidth="2" />
      </g>
    );
  }
  return null;
}

// --- Lignes supplémentaires (ledger lines) ---------------------------------
function LedgerLines({ x, y, clef }) {
  const top = staffTop(clef);
  const bottom = top + 40;
  const lines = [];
  for (let ly = top - 10; ly >= y; ly -= 10) lines.push(ly);
  for (let ly = bottom + 10; ly <= y; ly += 10) lines.push(ly);
  return (
    <>
      {lines.map((ly) => (
        <line
          key={ly}
          x1={x - 9}
          y1={ly}
          x2={x + 9}
          y2={ly}
          stroke={INK}
          strokeWidth="1.2"
        />
      ))}
    </>
  );
}

// --- Une note (tête + hampe + crochets + altération) ------------------------
function Note({ note, clef, x, selected, onSelect }) {
  const y = pitchY(note.pitch, clef);
  const color = selected ? ACCENT : INK;
  const hollow = note.duration === '1n' || note.duration === '2n';
  const hasStem = note.duration !== '1n';

  // Direction de hampe : vers le haut si la note est sous la ligne médiane.
  const middleY = staffTop(clef) + 20;
  const stemUp = y > middleY;
  const stemLen = 34;
  const stemX = stemUp ? x + 5.6 : x - 5.6;
  const stemEndY = stemUp ? y - stemLen : y + stemLen;

  const flags = FLAG_COUNT[note.duration] || 0;
  const flagPaths = [];
  for (let i = 0; i < flags; i += 1) {
    const ey = stemUp ? stemEndY + i * 7 : stemEndY - i * 7;
    const d = stemUp
      ? `M ${stemX} ${ey} c 10 4 11 13 4 21`
      : `M ${stemX} ${ey} c 10 -4 11 -13 4 -21`;
    flagPaths.push(d);
  }

  return (
    <g
      data-note-id={note.id}
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect(note.id);
      }}
      style={{ cursor: 'pointer' }}
    >
      {/* zone de clic élargie */}
      <rect x={x - 12} y={y - 8} width="24" height="16" fill="transparent" />
      <LedgerLines x={x} y={y} clef={clef} />
      {note.accidental && note.accidental !== 'natural' ? (
        <Accidental ax={x - 14} ay={y} type={note.accidental} color={color} />
      ) : note.accidental === 'natural' ? (
        <Accidental ax={x - 14} ay={y} type="natural" color={color} />
      ) : null}

      <ellipse
        cx={x}
        cy={y}
        rx={6.2}
        ry={4.5}
        transform={`rotate(-18 ${x} ${y})`}
        fill={hollow ? PAPER : color}
        stroke={color}
        strokeWidth={hollow ? 1.8 : 1}
      />
      {hasStem && (
        <line x1={stemX} y1={y} x2={stemX} y2={stemEndY} stroke={color} strokeWidth="1.6" />
      )}
      {flagPaths.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
      ))}
    </g>
  );
}

// --- Un silence -------------------------------------------------------------
function Rest({ note, clef, x, selected, onSelect }) {
  const color = selected ? ACCENT : INK;
  const y = staffTop(clef) + 20;
  return (
    <g
      data-note-id={note.id}
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect(note.id);
      }}
      style={{ cursor: 'pointer' }}
    >
      <rect x={x - 10} y={y - 18} width="20" height="34" fill="transparent" />
      <text
        x={x}
        y={y + 6}
        textAnchor="middle"
        fontFamily="'Noto Music', serif"
        fontSize="30"
        fill={color}
      >
        {REST_GLYPH[note.duration] || REST_GLYPH['4n']}
      </text>
    </g>
  );
}

// --- Composant principal ----------------------------------------------------
const StaffCanvas = forwardRef(function StaffCanvas(props, ref) {
  const {
    song,
    hand,
    selectedTool,
    selectedNoteId,
    cursorTick,
    isPlaying,
    onSelectNote,
    onPlaceNote,
    onSetCursor,
    onAddMeasure,
  } = props;

  const svgRef = useRef(null);
  const scrollRef = useRef(null);

  const measureCount = song.measures.length;
  const tpm = ticksPerMeasure(song.timeSignature);
  const width = totalWidth(measureCount);
  const height = LAYOUT.height;
  const { num, den } = parseTimeSignature(song.timeSignature);

  // Convertit des coordonnées écran en placement musical (clé, hauteur, mesure,
  // slot). Exposé à l'Editor pour le glisser-déposer.
  useImperativeHandle(
    ref,
    () => ({
      clientToPlacement(clientX, clientY) {
        const rect = svgRef.current.getBoundingClientRect();
        const localX = clientX - rect.left;
        const localY = clientY - rect.top;

        const clef = hand === 'left' ? 'bass' : 'treble';
        const pitch = diatonicToPitch(clampDiatonic(yToDiatonic(localY, clef)));

        let measureIndex = Math.floor((localX - LAYOUT.marginLeft) / LAYOUT.measureWidth);
        measureIndex = Math.max(0, Math.min(measureCount - 1, measureIndex));

        const durTk = selectedTool ? durationTicks(selectedTool.duration) : 8;
        const startX = measureStartX(measureIndex) + LAYOUT.noteStartPad;
        const frac = (localX - startX) / usableWidth();
        let slot = Math.round((frac * tpm) / durTk) * durTk;
        slot = Math.max(0, Math.min(tpm - durTk, slot));

        return { clef, pitch, measureIndex, slot, globalTick: measureIndex * tpm + slot };
      },
      scrollToX(x) {
        const el = scrollRef.current;
        if (!el) return;
        const target = x - el.clientWidth / 2;
        if (x < el.scrollLeft + 60 || x > el.scrollLeft + el.clientWidth - 60) {
          el.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
        }
      },
      // Le point (écran) est-il au-dessus de la zone visible de la portée ?
      isInside(clientX, clientY) {
        const rect = scrollRef.current?.getBoundingClientRect();
        if (!rect) return false;
        return (
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        );
      },
    }),
    [hand, selectedTool, measureCount, tpm],
  );

  // Clic sur une zone vide de la portée : pose une note (si un outil est
  // sélectionné) ou déplace le curseur de lecture.
  function handleSvgPointerDown(e) {
    const placement = ref?.current?.clientToPlacement
      ? ref.current.clientToPlacement(e.clientX, e.clientY)
      : null;
    if (!placement) return;
    if (selectedTool) {
      onPlaceNote(placement);
    } else {
      onSetCursor(placement.globalTick);
    }
  }

  // Lignes d'une portée (5 lignes espacées de lineGap).
  function staffLines(top) {
    const lines = [];
    for (let i = 0; i < 5; i += 1) {
      const y = top + i * LAYOUT.lineGap;
      lines.push(
        <line
          key={i}
          x1={LAYOUT.staffLeft}
          y1={y}
          x2={width - 50}
          y2={y}
          stroke={INK}
          strokeWidth="1"
        />,
      );
    }
    return lines;
  }

  const trebleTop = LAYOUT.trebleTop;
  const bassTop = LAYOUT.bassTop;
  const bassBottom = bassTop + 40;

  // Accolade (approximation en deux courbes de Bézier).
  const braceTop = trebleTop - 4;
  const braceBottom = bassBottom + 4;
  const braceMid = (braceTop + braceBottom) / 2;
  const bracePath =
    `M ${LAYOUT.braceX + 7} ${braceTop} ` +
    `C ${LAYOUT.braceX - 4} ${braceTop + 14}, ${LAYOUT.braceX + 9} ${braceMid - 12}, ${LAYOUT.braceX} ${braceMid} ` +
    `C ${LAYOUT.braceX + 9} ${braceMid + 12}, ${LAYOUT.braceX - 4} ${braceBottom - 14}, ${LAYOUT.braceX + 7} ${braceBottom}`;

  const cursorX = cursorTick != null ? tickToX(cursorTick, song.timeSignature) : null;

  return (
    <div className="staff-scroll" ref={scrollRef}>
      <svg
        ref={svgRef}
        className="staff-svg"
        width={width}
        height={height}
        onPointerDown={handleSvgPointerDown}
      >
        {/* fond papier crème */}
        <rect x="0" y="0" width={width} height={height} fill={PAPER} />

        {/* accolade + barre de liaison gauche */}
        <path d={bracePath} fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <line
          x1={LAYOUT.staffLeft}
          y1={trebleTop}
          x2={LAYOUT.staffLeft}
          y2={bassBottom}
          stroke={INK}
          strokeWidth="1.4"
        />

        {/* lignes des deux portées */}
        {staffLines(trebleTop)}
        {staffLines(bassTop)}

        {/* clés */}
        <text
          x={LAYOUT.clefX}
          y={trebleTop + 41}
          textAnchor="middle"
          fontFamily="'Noto Music', serif"
          fontSize="58"
          fill={INK}
        >
          {TREBLE_CLEF}
        </text>
        <text
          x={LAYOUT.clefX}
          y={bassTop + 28}
          textAnchor="middle"
          fontFamily="'Noto Music', serif"
          fontSize="46"
          fill={INK}
        >
          {BASS_CLEF}
        </text>

        {/* signature rythmique (numérateur / dénominateur, sur chaque portée) */}
        {[trebleTop, bassTop].map((top) => (
          <g key={top} fontFamily="'Playfair Display', serif" fontWeight="700" fill={INK}>
            <text x={LAYOUT.timeSigX} y={top + 16} textAnchor="middle" fontSize="22">
              {num}
            </text>
            <text x={LAYOUT.timeSigX} y={top + 36} textAnchor="middle" fontSize="22">
              {den}
            </text>
          </g>
        ))}

        {/* barres de mesure (début + fin de chaque mesure) */}
        {Array.from({ length: measureCount + 1 }).map((_, i) => {
          const x = measureStartX(i);
          const isFinal = i === measureCount;
          return (
            <line
              key={`bar-${i}`}
              x1={x}
              y1={trebleTop}
              x2={x}
              y2={bassBottom}
              stroke={INK}
              strokeWidth={isFinal ? 2.4 : 1.2}
            />
          );
        })}

        {/* notes & silences */}
        {song.measures.map((measure) =>
          ['treble', 'bass'].map((clef) =>
            measure[clef].map((note) => {
              const x = slotX(measure.index, note.slot, song.timeSignature);
              const selected = note.id === selectedNoteId;
              return note.rest ? (
                <Rest
                  key={note.id}
                  note={note}
                  clef={clef}
                  x={x}
                  selected={selected}
                  onSelect={onSelectNote}
                />
              ) : (
                <Note
                  key={note.id}
                  note={note}
                  clef={clef}
                  x={x}
                  selected={selected}
                  onSelect={onSelectNote}
                />
              );
            }),
          ),
        )}

        {/* curseur de lecture / position */}
        {cursorX != null && (
          <line
            x1={cursorX}
            y1={trebleTop - 12}
            x2={cursorX}
            y2={bassBottom + 12}
            stroke={isPlaying ? ACCENT : '#B9A78F'}
            strokeWidth={isPlaying ? 2 : 1.4}
          />
        )}

        {/* bouton "+" pour ajouter une mesure */}
        <g
          onPointerDown={(e) => {
            e.stopPropagation();
            onAddMeasure();
          }}
          style={{ cursor: 'pointer' }}
        >
          <title>Ajouter une mesure</title>
          <circle
            cx={measureStartX(measureCount) + 26}
            cy={(trebleTop + bassBottom) / 2}
            r="15"
            fill="#EDE6D6"
            stroke={ACCENT}
            strokeWidth="1.6"
          />
          <line
            x1={measureStartX(measureCount) + 26}
            y1={(trebleTop + bassBottom) / 2 - 7}
            x2={measureStartX(measureCount) + 26}
            y2={(trebleTop + bassBottom) / 2 + 7}
            stroke={ACCENT}
            strokeWidth="2"
          />
          <line
            x1={measureStartX(measureCount) + 26 - 7}
            y1={(trebleTop + bassBottom) / 2}
            x2={measureStartX(measureCount) + 26 + 7}
            y2={(trebleTop + bassBottom) / 2}
            stroke={ACCENT}
            strokeWidth="2"
          />
        </g>
      </svg>
    </div>
  );
});

export default StaffCanvas;

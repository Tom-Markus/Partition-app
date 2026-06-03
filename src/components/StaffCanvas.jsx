import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import {
  FLAG_COUNT,
  REST_GLYPH,
  TREBLE_CLEF,
  BASS_CLEF,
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
  pitchLabelFr,
} from '../lib/music';
const INK = '#1c1208';
const PAPER = '#FFFDF7';
const ACCENT = '#8B5230';
const GHOST_COLOR = '#4a7fc1';

function Accidental({ ax, ay, type, color }) {
  if (type === 'sharp') {
    return (
      <g stroke={color} strokeLinecap="round">
        <line x1={ax - 3} y1={ay - 9} x2={ax - 3} y2={ay + 7} strokeWidth="1.4" />
        <line x1={ax + 3} y1={ay - 7} x2={ax + 3} y2={ay + 9} strokeWidth="1.4" />
        <line x1={ax - 7} y1={ay - 1} x2={ax + 7} y2={ay - 4} strokeWidth="2.6" />
        <line x1={ax - 7} y1={ay + 5} x2={ax + 7} y2={ay + 2} strokeWidth="2.6" />
      </g>
    );
  }
  if (type === 'flat') {
    return (
      <g stroke={color} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <line x1={ax - 3} y1={ay - 13} x2={ax - 3} y2={ay + 6} strokeWidth="1.5" />
        <path
          d={`M ${ax - 3} ${ay - 1} C ${ax + 7} ${ay - 3}, ${ax + 7} ${ay + 6}, ${ax - 3} ${ay + 6}`}
          strokeWidth="1.7"
        />
      </g>
    );
  }
  if (type === 'natural') {
    return (
      <g stroke={color} strokeLinecap="round">
        <line x1={ax - 3} y1={ay - 10} x2={ax - 3} y2={ay + 4} strokeWidth="1.4" />
        <line x1={ax + 3} y1={ay - 4} x2={ax + 3} y2={ay + 10} strokeWidth="1.4" />
        <line x1={ax - 3} y1={ay - 2} x2={ax + 3} y2={ay - 4} strokeWidth="2.2" />
        <line x1={ax - 3} y1={ay + 4} x2={ax + 3} y2={ay + 2} strokeWidth="2.2" />
      </g>
    );
  }
  return null;
}

function LedgerLines({ x, y, clef, color = INK }) {
  const top = staffTop(clef);
  const bottom = top + LAYOUT.lineGap * 4;
  const lines = [];
  for (let ly = top - LAYOUT.lineGap; ly >= y; ly -= LAYOUT.lineGap) lines.push(ly);
  for (let ly = bottom + LAYOUT.lineGap; ly <= y; ly += LAYOUT.lineGap) lines.push(ly);
  return (
    <>
      {lines.map((ly) => (
        <line key={ly} x1={x - 11} y1={ly} x2={x + 11} y2={ly} stroke={color} strokeWidth="1.3" />
      ))}
    </>
  );
}

function Note({ note, clef, x, selected, onSelect, ghost = false }) {
  const y = pitchY(note.pitch, clef);
  const color = ghost ? GHOST_COLOR : selected ? ACCENT : INK;
  const hollow = note.duration === '1n' || note.duration === '2n';
  const hasStem = note.duration !== '1n';
  const middleY = staffTop(clef) + 2 * LAYOUT.lineGap;
  const stemUp = y > middleY;
  const stemLen = 42;
  const stemX = stemUp ? x + 7 : x - 7;
  const stemEndY = stemUp ? y - stemLen : y + stemLen;

  const flags = FLAG_COUNT[note.duration] || 0;
  const flagPaths = [];
  for (let i = 0; i < flags; i += 1) {
    const ey = stemUp ? stemEndY + i * 9 : stemEndY - i * 9;
    const d = stemUp
      ? `M ${stemX} ${ey} c 12 5 13 16 5 25`
      : `M ${stemX} ${ey} c 12 -5 13 -16 5 -25`;
    flagPaths.push(d);
  }

  const interactProps = ghost
    ? {}
    : { onPointerDown: (e) => { e.stopPropagation(); onSelect(note.id); }, style: { cursor: 'pointer' } };

  return (
    <g data-note-id={note.id} {...interactProps}>
      {!ghost && <rect x={x - 13} y={y - 9} width="26" height="18" fill="transparent" />}
      <LedgerLines x={x} y={y} clef={clef} color={color} />
      {note.accidental && note.accidental !== 'natural' && (
        <Accidental ax={x - 16} ay={y} type={note.accidental} color={color} />
      )}
      {note.accidental === 'natural' && (
        <Accidental ax={x - 16} ay={y} type="natural" color={color} />
      )}
      <ellipse
        cx={x}
        cy={y}
        rx={7}
        ry={5}
        transform={`rotate(-18 ${x} ${y})`}
        fill={hollow ? PAPER : color}
        stroke={color}
        strokeWidth={hollow ? 2 : 1}
      />
      {hasStem && (
        <line x1={stemX} y1={y} x2={stemX} y2={stemEndY} stroke={color} strokeWidth="1.7" />
      )}
      {flagPaths.map((d, i) => (
        <path key={i} d={d} fill="none" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
      ))}
    </g>
  );
}

function Rest({ note, clef, x, selected, onSelect, ghost = false }) {
  const color = ghost ? GHOST_COLOR : selected ? ACCENT : INK;
  const y = staffTop(clef) + 2 * LAYOUT.lineGap;
  const interactProps = ghost
    ? {}
    : { onPointerDown: (e) => { e.stopPropagation(); onSelect(note.id); }, style: { cursor: 'pointer' } };
  return (
    <g data-note-id={note.id} {...interactProps}>
      {!ghost && <rect x={x - 12} y={y - 20} width="24" height="38" fill="transparent" />}
      <text
        x={x}
        y={y + 7}
        textAnchor="middle"
        fontFamily="'Noto Music', serif"
        fontSize="32"
        fill={color}
      >
        {REST_GLYPH[note.duration] || REST_GLYPH['4n']}
      </text>
    </g>
  );
}

const StaffCanvas = forwardRef(function StaffCanvas(props, ref) {
  const {
    song,
    selectedTool,
    accidental,
    selectedNoteId,
    cursorTick,
    isPlaying,
    onSelectNote,
    onPlaceNote,
    onSetCursor,
    onAddMeasure,
    onHoverPitch,
    insertionPoint,
    chordMode,
  } = props;

  const svgRef = useRef(null);
  const scrollRef = useRef(null);
  const placementRef = useRef(null);
  const [ghostInfo, setGhostInfo] = useState(null);
  const [hoverMeasure, setHoverMeasure] = useState(null);

  const measureCount = song.measures.length;
  const tpm = ticksPerMeasure(song.timeSignature);
  const width = totalWidth(measureCount);
  const height = LAYOUT.height;
  const { num, den } = parseTimeSignature(song.timeSignature);
  const trebleTop = LAYOUT.trebleTop;
  const bassTop = LAYOUT.bassTop;
  const bassBottom = bassTop + LAYOUT.lineGap * 4;

  // Always up-to-date placement function (ref avoids stale closures in imperative handle).
  placementRef.current = (localX, localY) => {
    const trebleMid = trebleTop + 2 * LAYOUT.lineGap;
    const bassMid = bassTop + 2 * LAYOUT.lineGap;
    const clef = Math.abs(localY - trebleMid) <= Math.abs(localY - bassMid) ? 'treble' : 'bass';
    const pitch = diatonicToPitch(clampDiatonic(yToDiatonic(localY, clef)));
    let measureIndex = Math.floor((localX - LAYOUT.marginLeft) / LAYOUT.measureWidth);
    measureIndex = Math.max(0, Math.min(measureCount - 1, measureIndex));
    const durTk = selectedTool ? durationTicks(selectedTool.duration) : 8;
    const startX = measureStartX(measureIndex) + LAYOUT.noteStartPad;
    const frac = (localX - startX) / usableWidth();
    let slot = Math.round((frac * tpm) / durTk) * durTk;
    slot = Math.max(0, Math.min(tpm - durTk, slot));
    return { clef, pitch, measureIndex, slot, globalTick: measureIndex * tpm + slot };
  };

  useImperativeHandle(ref, () => ({
    clientToPlacement(clientX, clientY) {
      const rect = svgRef.current.getBoundingClientRect();
      return placementRef.current(clientX - rect.left, clientY - rect.top);
    },
    scrollToX(x) {
      const el = scrollRef.current;
      if (!el) return;
      if (x < el.scrollLeft + 60 || x > el.scrollLeft + el.clientWidth - 60) {
        el.scrollTo({ left: Math.max(0, x - el.clientWidth / 2), behavior: 'smooth' });
      }
    },
    isInside(clientX, clientY) {
      const rect = scrollRef.current?.getBoundingClientRect();
      if (!rect) return false;
      return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
    },
  }), []);

  function handleSvgPointerDown(e) {
    const rect = svgRef.current.getBoundingClientRect();
    const placement = placementRef.current(e.clientX - rect.left, e.clientY - rect.top);
    if (selectedTool) {
      onPlaceNote(placement);
    } else {
      onSetCursor(placement.globalTick);
    }
  }

  function handleSvgPointerMove(e) {
    const rect = svgRef.current.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    const mi = Math.max(0, Math.min(measureCount - 1,
      Math.floor((localX - LAYOUT.marginLeft) / LAYOUT.measureWidth)));
    setHoverMeasure(mi);

    if (!selectedTool) {
      setGhostInfo(null);
      onHoverPitch?.(null);
      return;
    }

    const placement = placementRef.current(localX, localY);
    const ghostX = slotX(placement.measureIndex, placement.slot, song.timeSignature);
    setGhostInfo({ clef: placement.clef, pitch: placement.pitch, x: ghostX });

    if (selectedTool.type === 'note') {
      onHoverPitch?.(pitchLabelFr(placement.pitch, accidental));
    } else {
      onHoverPitch?.(null);
    }
  }

  function handleSvgPointerLeave() {
    setGhostInfo(null);
    setHoverMeasure(null);
    onHoverPitch?.(null);
  }

  function staffLines(top) {
    return Array.from({ length: 5 }).map((_, i) => (
      <line
        key={i}
        x1={LAYOUT.staffLeft}
        y1={top + i * LAYOUT.lineGap}
        x2={width - 50}
        y2={top + i * LAYOUT.lineGap}
        stroke={INK}
        strokeWidth="1"
      />
    ));
  }

  const braceTop = trebleTop - 4;
  const braceBottom = bassBottom + 4;
  const braceMid = (braceTop + braceBottom) / 2;
  const bracePath =
    `M ${LAYOUT.braceX + 7} ${braceTop} ` +
    `C ${LAYOUT.braceX - 4} ${braceTop + 14}, ${LAYOUT.braceX + 9} ${braceMid - 12}, ${LAYOUT.braceX} ${braceMid} ` +
    `C ${LAYOUT.braceX + 9} ${braceMid + 12}, ${LAYOUT.braceX - 4} ${braceBottom - 14}, ${LAYOUT.braceX + 7} ${braceBottom}`;

  const cursorX = cursorTick != null ? tickToX(cursorTick, song.timeSignature) : null;
  const beatTicks = tpm / num;
  const addBtnCy = (trebleTop + bassBottom) / 2;

  return (
    <div className="staff-scroll" ref={scrollRef}>
      <svg
        ref={svgRef}
        className="staff-svg"
        width={width}
        height={height}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerLeave={handleSvgPointerLeave}
      >
        {/* fond */}
        <rect x="0" y="0" width={width} height={height} fill={PAPER} />

        {/* surbrillance de la mesure survolée */}
        {hoverMeasure != null && (
          <rect
            x={measureStartX(hoverMeasure)}
            y={trebleTop - 6}
            width={LAYOUT.measureWidth}
            height={bassBottom - trebleTop + 12}
            fill="rgba(139, 82, 48, 0.045)"
            pointerEvents="none"
          />
        )}

        {/* grille de temps (pointillés par temps) */}
        {Array.from({ length: measureCount }).map((_, mi) =>
          Array.from({ length: num - 1 }).map((_, bi) => {
            const bx = slotX(mi, (bi + 1) * beatTicks, song.timeSignature);
            return (
              <line
                key={`b-${mi}-${bi}`}
                x1={bx} y1={trebleTop} x2={bx} y2={bassBottom}
                stroke={INK} strokeWidth="0.5" strokeDasharray="3 5" opacity="0.18"
                pointerEvents="none"
              />
            );
          }),
        )}

        {/* numéros de mesure */}
        {Array.from({ length: measureCount }).map((_, mi) => (
          <text
            key={`mn-${mi}`}
            x={measureStartX(mi) + 4}
            y={trebleTop - 9}
            fontSize="10"
            fontFamily="'Inter', sans-serif"
            fill={INK}
            opacity="0.45"
          >
            {mi + 1}
          </text>
        ))}

        {/* accolade + barre gauche */}
        <path d={bracePath} fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <line x1={LAYOUT.staffLeft} y1={trebleTop} x2={LAYOUT.staffLeft} y2={bassBottom} stroke={INK} strokeWidth="1.4" />

        {staffLines(trebleTop)}
        {staffLines(bassTop)}

        {/* clé de sol */}
        <text x={LAYOUT.clefX} y={trebleTop + 49} textAnchor="middle" fontFamily="'Noto Music', serif" fontSize="60" fill={INK}>
          {TREBLE_CLEF}
        </text>
        {/* clé de fa */}
        <text x={LAYOUT.clefX} y={bassTop + 33} textAnchor="middle" fontFamily="'Noto Music', serif" fontSize="48" fill={INK}>
          {BASS_CLEF}
        </text>

        {/* signature rythmique */}
        {[trebleTop, bassTop].map((top) => (
          <g key={top} fontFamily="'Playfair Display', serif" fontWeight="700" fill={INK}>
            <text x={LAYOUT.timeSigX} y={top + 19} textAnchor="middle" fontSize="24">{num}</text>
            <text x={LAYOUT.timeSigX} y={top + 43} textAnchor="middle" fontSize="24">{den}</text>
          </g>
        ))}

        {/* barres de mesure */}
        {Array.from({ length: measureCount + 1 }).map((_, i) => (
          <line
            key={`bar-${i}`}
            x1={measureStartX(i)} y1={trebleTop}
            x2={measureStartX(i)} y2={bassBottom}
            stroke={INK} strokeWidth={i === measureCount ? 2.4 : 1.2}
          />
        ))}

        {/* notes & silences */}
        {song.measures.map((measure) =>
          ['treble', 'bass'].map((clef) =>
            measure[clef].map((note) => {
              const x = slotX(measure.index, note.slot, song.timeSignature);
              const selected = note.id === selectedNoteId;
              return note.rest ? (
                <Rest key={note.id} note={note} clef={clef} x={x} selected={selected} onSelect={onSelectNote} />
              ) : (
                <Note key={note.id} note={note} clef={clef} x={x} selected={selected} onSelect={onSelectNote} />
              );
            }),
          ),
        )}

        {/* note fantôme (aperçu de placement) */}
        {ghostInfo && selectedTool && (
          <g opacity="0.42" pointerEvents="none">
            {selectedTool.type === 'rest' ? (
              <Rest
                note={{ id: 'ghost', duration: selectedTool.duration, rest: true }}
                clef={ghostInfo.clef} x={ghostInfo.x}
                selected={false} onSelect={() => {}} ghost
              />
            ) : (
              <Note
                note={{ id: 'ghost', pitch: ghostInfo.pitch, duration: selectedTool.duration, accidental, rest: false }}
                clef={ghostInfo.clef} x={ghostInfo.x}
                selected={false} onSelect={() => {}} ghost
              />
            )}
          </g>
        )}

        {/* curseur de lecture */}
        {cursorX != null && (
          <line
            x1={cursorX} y1={trebleTop - 12} x2={cursorX} y2={bassBottom + 12}
            stroke={isPlaying ? ACCENT : '#B9A78F'}
            strokeWidth={isPlaying ? 2 : 1.4}
          />
        )}

        {/* point d'insertion piano (marqueur bleu) */}
        {insertionPoint != null && (() => {
          const ip = insertionPoint;
          if (ip.measureIndex > measureCount - 1) return null;
          const ix = slotX(ip.measureIndex, ip.slot, song.timeSignature);
          const color = chordMode ? '#c47e1a' : '#4a7fc1';
          return (
            <g pointerEvents="none">
              <line
                x1={ix} y1={trebleTop - 8} x2={ix} y2={bassBottom + 8}
                stroke={color} strokeWidth={1.6}
                strokeDasharray="4 3" opacity={0.75}
              />
              <polygon
                points={`${ix},${trebleTop - 16} ${ix - 5},${trebleTop - 8} ${ix + 5},${trebleTop - 8}`}
                fill={color} opacity={0.9}
              />
            </g>
          );
        })()}

        {/* bouton + ajouter mesure */}
        <g onPointerDown={(e) => { e.stopPropagation(); onAddMeasure(); }} style={{ cursor: 'pointer' }}>
          <title>Ajouter une mesure (M)</title>
          <circle cx={measureStartX(measureCount) + 28} cy={addBtnCy} r="16" fill="#EDE6D6" stroke={ACCENT} strokeWidth="1.6" />
          <text x={measureStartX(measureCount) + 28} y={addBtnCy + 7} textAnchor="middle" fontSize="22" fill={ACCENT} fontWeight="300">+</text>
        </g>
      </svg>
    </div>
  );
});

export default StaffCanvas;

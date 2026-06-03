import { useCallback, useRef } from 'react';

const WHITE_W = 28;
const WHITE_H = 90;
const BLACK_W = 17;
const BLACK_H = 56;
const GAP = 1;
const OCT_W = 7 * (WHITE_W + GAP); // 203 px par octave

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
// Indices des touches blanches (dans l'octave) qui ont une touche noire à droite
const BLACK_AFTER = new Set([0, 1, 3, 4, 5]); // C# D# F# G# A#

const MIN_OCT = 2;
const MAX_OCT = 6; // de C2 à C6 inclus

function buildPiano() {
  const whites = [];
  const blacks = [];

  for (let oct = MIN_OCT; oct <= MAX_OCT; oct++) {
    const octX = (oct - MIN_OCT) * OCT_W;
    const isLast = oct === MAX_OCT;
    const count = isLast ? 1 : 7;

    for (let li = 0; li < count; li++) {
      const letter = LETTERS[li];
      const pitch = `${letter}${oct}`;
      const wx = octX + li * (WHITE_W + GAP);
      whites.push({ pitch, accidental: null, wx, letter, oct, id: `W${pitch}` });

      if (!isLast && BLACK_AFTER.has(li)) {
        // Centre de la touche noire à 65 % de la largeur de la blanche
        const cx = wx + WHITE_W * 0.65;
        const bx = cx - BLACK_W / 2;
        blacks.push({ pitch, accidental: 'sharp', bx, letter, oct, id: `B${pitch}` });
      }
    }
  }

  const whiteCount = (MAX_OCT - MIN_OCT) * 7 + 1; // 29
  const totalWidth = whiteCount * (WHITE_W + GAP);
  return { whites, blacks, totalWidth };
}

const PIANO = buildPiano();
const SVG_H = WHITE_H + 18; // touches + étiquettes d'octave

export default function PianoKeyboard({ activeKeys = [], onKeyDown, onKeyUp }) {
  const pressed = useRef(new Set());
  const active = new Set(activeKeys);

  const handleDown = useCallback((key, e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    if (!pressed.current.has(key.id)) {
      pressed.current.add(key.id);
      onKeyDown(key);
    }
  }, [onKeyDown]);

  const handleUp = useCallback((key, e) => {
    e.preventDefault();
    if (pressed.current.has(key.id)) {
      pressed.current.delete(key.id);
      onKeyUp(key);
    }
  }, [onKeyUp]);

  return (
    <div className="piano-scroll">
      <svg
        width={PIANO.totalWidth}
        height={SVG_H}
        style={{ display: 'block', userSelect: 'none', touchAction: 'none' }}
      >
        {/* Touches blanches */}
        {PIANO.whites.map((k) => (
          <g key={k.id}>
            <rect
              x={k.wx} y={0}
              width={WHITE_W} height={WHITE_H}
              rx={3}
              fill={active.has(k.id) ? '#c9a87a' : '#FFFDF7'}
              stroke="#9b7b5a"
              strokeWidth="1"
              style={{ cursor: 'pointer' }}
              onPointerDown={(e) => handleDown(k, e)}
              onPointerUp={(e) => handleUp(k, e)}
              onPointerCancel={(e) => handleUp(k, e)}
            />
            {k.letter === 'C' && (
              <text
                x={k.wx + WHITE_W / 2} y={WHITE_H + 14}
                textAnchor="middle" fontSize="9"
                fill="rgba(44,26,14,0.4)"
                fontFamily="Inter, sans-serif"
                style={{ pointerEvents: 'none' }}
              >
                C{k.oct}
              </text>
            )}
          </g>
        ))}
        {/* Touches noires (au-dessus) */}
        {PIANO.blacks.map((k) => (
          <rect
            key={k.id}
            x={k.bx} y={0}
            width={BLACK_W} height={BLACK_H}
            rx={2}
            fill={active.has(k.id) ? '#8b5230' : '#1c1208'}
            stroke="#0a0604"
            strokeWidth="1"
            style={{ cursor: 'pointer' }}
            onPointerDown={(e) => handleDown(k, e)}
            onPointerUp={(e) => handleUp(k, e)}
            onPointerCancel={(e) => handleUp(k, e)}
          />
        ))}
      </svg>
    </div>
  );
}

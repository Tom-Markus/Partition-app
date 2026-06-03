// ---------------------------------------------------------------------------
// Théorie musicale + constantes de mise en page partagées
// ---------------------------------------------------------------------------
// Ce module centralise toute l'arithmétique "musicale" (hauteurs, durées,
// conversions ticks ⇄ secondes) ainsi que les coordonnées de rendu de la
// portée. Il est importé par StaffCanvas, Editor, PlaybackEngine et ExportModal
// afin d'éviter toute duplication et de garantir un rendu cohérent partout.
// ---------------------------------------------------------------------------

export const TREBLE_CLEF = '\u{1D11E}';
export const BASS_CLEF = '\u{1D122}';

export const REST_GLYPH = {
  '1n': '\u{1D13B}',
  '2n': '\u{1D13C}',
  '4n': '\u{1D13D}',
  '8n': '\u{1D13E}',
  '16n': '\u{1D13F}',
};

export const FLAG_COUNT = { '8n': 1, '16n': 2, '32n': 3 };

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_INDEX = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const LETTER_SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// --- Durées -----------------------------------------------------------------
// `ticks` est exprimé en 1/32 de ronde (la ronde = 32 ticks). C'est notre
// unité de temps interne, suffisamment fine pour la triple croche.
export const DURATIONS = {
  '1n': { tone: '1n', midi: '1', ticks: 32, label: 'Ronde' },
  '2n': { tone: '2n', midi: '2', ticks: 16, label: 'Blanche' },
  '4n': { tone: '4n', midi: '4', ticks: 8, label: 'Noire' },
  '8n': { tone: '8n', midi: '8', ticks: 4, label: 'Croche' },
  '16n': { tone: '16n', midi: '16', ticks: 2, label: 'Double croche' },
  '32n': { tone: '32n', midi: '32', ticks: 1, label: 'Triple croche' },
};

export function durationTicks(duration) {
  return (DURATIONS[duration] || DURATIONS['4n']).ticks;
}

// --- Hauteurs ---------------------------------------------------------------
// On stocke la hauteur comme lettre + octave naturelle (ex. "C4"), l'altération
// (#, b, bécarre) étant conservée séparément dans `accidental`.

export function parsePitch(pitch) {
  const m = /^([A-G])(-?\d+)$/.exec(pitch || '');
  if (!m) return { letter: 'C', octave: 4 };
  return { letter: m[1], octave: parseInt(m[2], 10) };
}

// Position diatonique : C0 = 0, D0 = 1, … B0 = 6, C1 = 7, … (ignore l'altération)
export function diatonicValue(pitch) {
  const { letter, octave } = parsePitch(pitch);
  return octave * 7 + LETTER_INDEX[letter];
}

export function diatonicToPitch(value) {
  const v = Math.round(value);
  const octave = Math.floor(v / 7);
  const letter = LETTERS[((v % 7) + 7) % 7];
  return `${letter}${octave}`;
}

export function accidentalShift(accidental) {
  if (accidental === 'sharp') return 1;
  if (accidental === 'flat') return -1;
  return 0; // null ou "natural"
}

// Numéro MIDI standard (C4 = 60, A4 = 69 = 440 Hz).
export function pitchToMidi(pitch, accidental) {
  const { letter, octave } = parsePitch(pitch);
  return (octave + 1) * 12 + LETTER_SEMITONE[letter] + accidentalShift(accidental);
}

// Nom de note "sonnant" pour Tone.js, ex. "C#4" / "Bb3".
export function soundingName(pitch, accidental) {
  const { letter, octave } = parsePitch(pitch);
  const acc = accidental === 'sharp' ? '#' : accidental === 'flat' ? 'b' : '';
  return `${letter}${acc}${octave}`;
}

// Tessiture supportée : Do1 → Do8 (couvre le clavier 88 touches du CLP-625).
export const MIN_DIATONIC = diatonicValue('C1'); // 7
export const MAX_DIATONIC = diatonicValue('C8'); // 56

export function clampDiatonic(value) {
  return Math.max(MIN_DIATONIC, Math.min(MAX_DIATONIC, Math.round(value)));
}

// --- Signatures rythmiques --------------------------------------------------
export const TIME_SIGNATURES = ['2/4', '3/4', '4/4', '6/8', '9/8', '12/8'];

export function parseTimeSignature(ts) {
  const [num, den] = (ts || '4/4').split('/').map(Number);
  return { num: num || 4, den: den || 4 };
}

// Nombre de ticks (1/32 de ronde) contenus dans une mesure.
export function ticksPerMeasure(timeSignature) {
  const { num, den } = parseTimeSignature(timeSignature);
  return num * (32 / den);
}

// --- Conversion temps -------------------------------------------------------
// On considère le BPM comme un tempo "à la noire" (convention Tone.js).
// 1 noire = 8 ticks → 1 tick = (60 / bpm) / 8 secondes.
export function secondsPerTick(bpm) {
  return 60 / bpm / 8;
}

// ===========================================================================
// MISE EN PAGE DE LA PORTÉE (coordonnées SVG, partagées avec l'export PDF)
// ===========================================================================
export const LAYOUT = {
  lineGap: 12,
  stepPx: 6,

  trebleTop: 65,
  bassTop: 215,

  height: 390,

  braceX: 18,
  staffLeft: 30,
  clefX: 52,
  timeSigX: 86,
  marginLeft: 104,

  measureWidth: 280,
  noteStartPad: 28,
  noteEndPad: 22,
};

// Valeurs diatoniques de référence pour chaque clé (ligne supérieure).
export const TREBLE_TOP_DIATONIC = diatonicValue('F5'); // 38
export const BASS_TOP_DIATONIC = diatonicValue('A3'); // 26

export function staffTop(clef) {
  return clef === 'bass' ? LAYOUT.bassTop : LAYOUT.trebleTop;
}

// y (au sein du SVG) du CENTRE de la tête de note pour une hauteur donnée.
export function pitchY(pitch, clef) {
  const v = diatonicValue(pitch);
  const ref = clef === 'bass' ? BASS_TOP_DIATONIC : TREBLE_TOP_DIATONIC;
  return staffTop(clef) + (ref - v) * LAYOUT.stepPx;
}

// Inverse : depuis un y, la valeur diatonique la plus proche dans la clé.
export function yToDiatonic(y, clef) {
  const ref = clef === 'bass' ? BASS_TOP_DIATONIC : TREBLE_TOP_DIATONIC;
  return Math.round(ref - (y - staffTop(clef)) / LAYOUT.stepPx);
}

// Largeur utile (zone réellement occupée par les temps) d'une mesure.
export function usableWidth() {
  return LAYOUT.measureWidth - LAYOUT.noteStartPad - LAYOUT.noteEndPad;
}

export function measureStartX(measureIndex) {
  return LAYOUT.marginLeft + measureIndex * LAYOUT.measureWidth;
}

// x du centre d'une note placée sur `slot` (en ticks) dans une mesure.
export function slotX(measureIndex, slot, timeSignature) {
  const tpm = ticksPerMeasure(timeSignature);
  return measureStartX(measureIndex) + LAYOUT.noteStartPad + (slot / tpm) * usableWidth();
}

// x d'un tick "global" (mesure + slot fondus), utilisé pour le curseur de lecture.
export function tickToX(globalTick, timeSignature) {
  const tpm = ticksPerMeasure(timeSignature);
  const measureIndex = Math.floor(globalTick / tpm);
  const slot = globalTick - measureIndex * tpm;
  return slotX(measureIndex, slot, timeSignature);
}

// Largeur totale du SVG en fonction du nombre de mesures.
export function totalWidth(measureCount) {
  return measureStartX(measureCount) + 70; // +70 pour le bouton "+"
}

export function clefForY(y) {
  const middle = (LAYOUT.trebleTop + LAYOUT.lineGap * 4 + LAYOUT.bassTop) / 2;
  return y < middle ? 'treble' : 'bass';
}

// Nom de note en français avec altération, ex. "Sol♯4", "Ré♭3".
const FR_NAMES = { C: 'Do', D: 'Ré', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
export function pitchLabelFr(pitch, accidental) {
  const { letter, octave } = parsePitch(pitch);
  const acc = accidental === 'sharp' ? '♯' : accidental === 'flat' ? '♭' : '';
  return `${FR_NAMES[letter] || letter}${acc}${octave}`;
}

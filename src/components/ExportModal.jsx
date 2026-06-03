import { useState } from 'react';
import MidiWriter from 'midi-writer-js';
import { jsPDF } from 'jspdf';
import {
  DURATIONS,
  ticksPerMeasure,
  pitchToMidi,
  diatonicValue,
  TREBLE_TOP_DIATONIC,
  BASS_TOP_DIATONIC,
  parseTimeSignature,
} from '../lib/music';

// ===========================================================================
// ExportModal — export MIDI (midi-writer-js) et PDF (rendu Canvas + jsPDF).
//
// Note : la spécification mentionne jspdf + html2canvas. Nous dessinons la
// partition directement sur un <canvas> (« Rend la partition complète sur un
// canvas »), ce qui est plus fiable et plus net que la capture DOM via
// html2canvas, puis nous l'insérons dans le PDF avec jsPDF.
// ===========================================================================

const FLAG_COUNT = { '8n': 1, '16n': 2, '32n': 3 };
const REST_GLYPH = {
  '1n': '\u{1D13B}',
  '2n': '\u{1D13C}',
  '4n': '\u{1D13D}',
  '8n': '\u{1D13E}',
  '16n': '\u{1D13F}',
};
const TREBLE_CLEF = '\u{1D11E}';
const BASS_CLEF = '\u{1D122}';

function safeName(name) {
  return (name || 'partiture').trim().replace(/[^\w\-]+/g, '_').replace(/^_+|_+$/g, '') || 'partiture';
}

function triggerDownload(filename, href) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

// --------------------------------------------------------------------------
// EXPORT MIDI
// --------------------------------------------------------------------------
function exportMidi(song) {
  const trebleTrack = new MidiWriter.Track();
  const bassTrack = new MidiWriter.Track();
  trebleTrack.addTrackName('Main droite');
  bassTrack.addTrackName('Main gauche');
  trebleTrack.setTempo(song.bpm);
  bassTrack.setTempo(song.bpm);

  const tpm = ticksPerMeasure(song.timeSignature);
  // 1 tick interne = 1/32 de ronde ; midi-writer-js utilise 128 ticks/noire,
  // soit 16 ticks MIDI par tick interne.
  const MIDI_PER_TICK = 16;

  for (const measure of song.measures) {
    const base = measure.index * tpm;
    [
      ['treble', trebleTrack],
      ['bass', bassTrack],
    ].forEach(([clef, track]) => {
      for (const note of measure[clef]) {
        if (note.rest) continue;
        const startTick = (base + note.slot) * MIDI_PER_TICK;
        track.addEvent(
          new MidiWriter.NoteEvent({
            pitch: [pitchToMidi(note.pitch, note.accidental)],
            duration: DURATIONS[note.duration].midi,
            startTick,
          }),
        );
      }
    });
  }

  const writer = new MidiWriter.Writer([trebleTrack, bassTrack]);
  triggerDownload(`${safeName(song.name)}.mid`, writer.dataUri());
}

// --------------------------------------------------------------------------
// EXPORT PDF (dessin Canvas par système, puis jsPDF)
// --------------------------------------------------------------------------

// Constantes de mise en page propres au rendu PDF (indépendantes de l'écran).
const PDF_L = {
  step: 4,
  lineGap: 8,
  trebleTop: 46,
  bassTop: 94,
  clefStart: 8,
  clefX: 30,
  timeSigX: 64,
  firstBar: 86,
  systemHeight: 172,
  startPad: 18,
  endPad: 16,
};

function noteYCanvas(pitch, clef) {
  const v = diatonicValue(pitch);
  const ref = clef === 'bass' ? BASS_TOP_DIATONIC : TREBLE_TOP_DIATONIC;
  const top = clef === 'bass' ? PDF_L.bassTop : PDF_L.trebleTop;
  return top + (ref - v) * PDF_L.step;
}

function drawAccidentalCanvas(ctx, ax, ay, type) {
  ctx.strokeStyle = '#000';
  ctx.lineCap = 'round';
  if (type === 'sharp') {
    ctx.lineWidth = 1.2;
    line(ctx, ax - 3, ay - 8, ax - 3, ay + 6);
    line(ctx, ax + 3, ay - 6, ax + 3, ay + 8);
    ctx.lineWidth = 2.2;
    line(ctx, ax - 6, ay - 1, ax + 6, ay - 3);
    line(ctx, ax - 6, ay + 5, ax + 6, ay + 3);
  } else if (type === 'flat') {
    ctx.lineWidth = 1.3;
    line(ctx, ax - 3, ay - 11, ax - 3, ay + 5);
    ctx.beginPath();
    ctx.moveTo(ax - 3, ay - 1);
    ctx.bezierCurveTo(ax + 6, ay - 3, ax + 6, ay + 5, ax - 3, ay + 5);
    ctx.stroke();
  } else if (type === 'natural') {
    ctx.lineWidth = 1.2;
    line(ctx, ax - 3, ay - 9, ax - 3, ay + 3);
    line(ctx, ax + 3, ay - 3, ax + 3, ay + 9);
    ctx.lineWidth = 1.8;
    line(ctx, ax - 3, ay - 2, ax + 3, ay - 4);
    line(ctx, ax - 3, ay + 4, ax + 3, ay + 2);
  }
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawNoteCanvas(ctx, x, note, clef) {
  ctx.fillStyle = '#000';
  ctx.strokeStyle = '#000';
  const y = noteYCanvas(note.pitch, clef);
  const top = clef === 'bass' ? PDF_L.bassTop : PDF_L.trebleTop;
  const bottom = top + PDF_L.lineGap * 4;
  const hollow = note.duration === '1n' || note.duration === '2n';
  const hasStem = note.duration !== '1n';

  // lignes supplémentaires
  ctx.lineWidth = 1;
  for (let ly = top - PDF_L.lineGap; ly >= y - 0.1; ly -= PDF_L.lineGap) line(ctx, x - 8, ly, x + 8, ly);
  for (let ly = bottom + PDF_L.lineGap; ly <= y + 0.1; ly += PDF_L.lineGap) line(ctx, x - 8, ly, x + 8, ly);

  if (note.accidental) drawAccidentalCanvas(ctx, x - 12, y, note.accidental);

  // tête
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((-18 * Math.PI) / 180);
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.6, 4.1, 0, 0, Math.PI * 2);
  if (hollow) {
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    ctx.fill();
  }
  ctx.restore();

  // hampe + crochets
  const middleY = top + PDF_L.lineGap * 2;
  const stemUp = y > middleY;
  if (hasStem) {
    const sx = stemUp ? x + 5 : x - 5;
    const ey = stemUp ? y - 30 : y + 30;
    ctx.lineWidth = 1.4;
    line(ctx, sx, y, sx, ey);
    const flags = FLAG_COUNT[note.duration] || 0;
    ctx.lineWidth = 2.2;
    for (let i = 0; i < flags; i += 1) {
      const fy = stemUp ? ey + i * 6 : ey - i * 6;
      ctx.beginPath();
      ctx.moveTo(sx, fy);
      if (stemUp) ctx.quadraticCurveTo(sx + 10, fy + 6, sx + 5, fy + 16);
      else ctx.quadraticCurveTo(sx + 10, fy - 6, sx + 5, fy - 16);
      ctx.stroke();
    }
  }
}

function drawRestCanvas(ctx, x, clef, note) {
  const top = clef === 'bass' ? PDF_L.bassTop : PDF_L.trebleTop;
  ctx.fillStyle = '#000';
  ctx.font = "26px 'Noto Music', serif";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(REST_GLYPH[note.duration] || REST_GLYPH['4n'], x, top + PDF_L.lineGap * 2 + 8);
}

function drawStaffCanvas(ctx, top, x1, x2) {
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i += 1) {
    const y = top + i * PDF_L.lineGap;
    line(ctx, x1, y, x2, y);
  }
}

// Rend un « système » (une ligne de mesures) sur son propre canvas.
function renderSystemCanvas(song, measures, canvasW) {
  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = PDF_L.systemHeight;
  const ctx = canvas.getContext('2d');

  // fond blanc
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvasW, PDF_L.systemHeight);

  const trebleTop = PDF_L.trebleTop;
  const bassTop = PDF_L.bassTop;
  const bassBottom = bassTop + PDF_L.lineGap * 4;
  const n = measures.length;
  const measureW = (canvasW - PDF_L.firstBar - 10) / n;
  const usable = measureW - PDF_L.startPad - PDF_L.endPad;
  const tpm = ticksPerMeasure(song.timeSignature);
  const { num, den } = parseTimeSignature(song.timeSignature);

  // portées
  drawStaffCanvas(ctx, trebleTop, PDF_L.clefStart, canvasW - 6);
  drawStaffCanvas(ctx, bassTop, PDF_L.clefStart, canvasW - 6);

  // barre + accolade gauche
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1.4;
  line(ctx, PDF_L.clefStart, trebleTop, PDF_L.clefStart, bassBottom);

  // clés (Noto Music)
  ctx.fillStyle = '#000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = "46px 'Noto Music', serif";
  ctx.fillText(TREBLE_CLEF, PDF_L.clefX, trebleTop + 33);
  ctx.font = "36px 'Noto Music', serif";
  ctx.fillText(BASS_CLEF, PDF_L.clefX, bassTop + 22);

  // signature rythmique
  ctx.font = "bold 17px Georgia, 'Times New Roman', serif";
  [trebleTop, bassTop].forEach((top) => {
    ctx.fillText(String(num), PDF_L.timeSigX, top + 14);
    ctx.fillText(String(den), PDF_L.timeSigX, top + 30);
  });

  // barres de mesure
  ctx.lineWidth = 1;
  for (let i = 0; i <= n; i += 1) {
    const x = PDF_L.firstBar + i * measureW;
    ctx.lineWidth = i === n ? 2.2 : 1;
    line(ctx, x, trebleTop, x, bassBottom);
  }

  // notes & silences
  measures.forEach((measure, i) => {
    const measureLeft = PDF_L.firstBar + i * measureW + PDF_L.startPad;
    ['treble', 'bass'].forEach((clef) => {
      for (const note of measure[clef]) {
        const x = measureLeft + (note.slot / tpm) * usable;
        if (note.rest) drawRestCanvas(ctx, x, clef, note);
        else drawNoteCanvas(ctx, x, note, clef);
      }
    });
  });

  return canvas;
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

async function exportPdf(song) {
  // S'assure que la police des glyphes musicaux est chargée avant le rendu.
  try {
    await document.fonts.load("30px 'Noto Music'");
    await document.fonts.ready;
  } catch (e) {
    /* ignore */
  }

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const marginX = 12;
  const marginTop = 14;
  const contentW = pageW - marginX * 2;

  // En-tête
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(20);
  pdf.text(song.name || 'Sans titre', marginX, marginTop + 4);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(11);
  pdf.text(`Tempo ${song.bpm} BPM    •    Mesure ${song.timeSignature}`, marginX, marginTop + 11);

  let y = marginTop + 18;

  const pxPerMm = 4;
  const canvasW = Math.round(contentW * pxPerMm);
  const systemHeightMm = PDF_L.systemHeight / pxPerMm;

  const measuresPerSystem = Math.max(1, Math.min(4, Math.floor((canvasW - PDF_L.firstBar - 10) / 300)));
  const systems = chunk(song.measures, measuresPerSystem);

  for (const sys of systems) {
    if (y + systemHeightMm > pageH - marginTop) {
      pdf.addPage();
      y = marginTop;
    }
    const canvas = renderSystemCanvas(song, sys, canvasW);
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', marginX, y, contentW, systemHeightMm);
    y += systemHeightMm + 6;
  }

  pdf.save(`${safeName(song.name)}.pdf`);
}

// --------------------------------------------------------------------------
// Composant modal
// --------------------------------------------------------------------------
export default function ExportModal({ song, onClose }) {
  const [busy, setBusy] = useState(null); // 'midi' | 'pdf' | null
  const [error, setError] = useState(null);

  async function handle(kind) {
    setError(null);
    setBusy(kind);
    try {
      if (kind === 'midi') exportMidi(song);
      else await exportPdf(song);
    } catch (e) {
      console.error(e);
      setError(`Échec de l'export : ${e.message || e}`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal__title">Exporter « {song.name || 'Sans titre'} »</h2>
        <p className="modal__sub">Choisissez un format d'export.</p>

        <div className="modal__actions">
          <button
            type="button"
            className="export-card"
            onClick={() => handle('midi')}
            disabled={busy != null}
          >
            <span className="export-card__icon">♪</span>
            <span className="export-card__name">MIDI</span>
            <span className="export-card__desc">Deux pistes (mains droite/gauche), tempo et durées préservés.</span>
            {busy === 'midi' && <span className="export-card__busy">Génération…</span>}
          </button>

          <button
            type="button"
            className="export-card"
            onClick={() => handle('pdf')}
            disabled={busy != null}
          >
            <span className="export-card__icon">⎙</span>
            <span className="export-card__name">PDF</span>
            <span className="export-card__desc">A4 paysage, systèmes répartis sur plusieurs lignes, prêt à imprimer.</span>
            {busy === 'pdf' && <span className="export-card__busy">Génération…</span>}
          </button>
        </div>

        {error && <p className="modal__error">{error}</p>}

        <div className="modal__footer">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy != null}>
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}

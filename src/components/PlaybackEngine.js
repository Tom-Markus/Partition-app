import * as Tone from 'tone';
import { DURATIONS, ticksPerMeasure, secondsPerTick, soundingName } from '../lib/music';

// ===========================================================================
// PlaybackEngine — lecture audio via Tone.js.
// Charge le piano Salamander (Tone.Sampler) ; en cas d'échec réseau, bascule
// automatiquement sur un Tone.PolySynth « piano-like ».
// Le curseur visuel est piloté par une boucle requestAnimationFrame qui
// rapporte la position courante (en ticks) au composant Editor.
// ===========================================================================

const SALAMANDER_BASE = 'https://tonejs.github.io/audio/salamander/';

// Sous-ensemble d'échantillons Salamander (les notes intermédiaires sont
// interpolées par le Sampler).
const SALAMANDER_URLS = {
  A0: 'A0.mp3', C1: 'C1.mp3', 'D#1': 'Ds1.mp3', 'F#1': 'Fs1.mp3', A1: 'A1.mp3',
  C2: 'C2.mp3', 'D#2': 'Ds2.mp3', 'F#2': 'Fs2.mp3', A2: 'A2.mp3',
  C3: 'C3.mp3', 'D#3': 'Ds3.mp3', 'F#3': 'Fs3.mp3', A3: 'A3.mp3',
  C4: 'C4.mp3', 'D#4': 'Ds4.mp3', 'F#4': 'Fs4.mp3', A4: 'A4.mp3',
  C5: 'C5.mp3', 'D#5': 'Ds5.mp3', 'F#5': 'Fs5.mp3', A5: 'A5.mp3',
  C6: 'C6.mp3', 'D#6': 'Ds6.mp3', 'F#6': 'Fs6.mp3', A6: 'A6.mp3',
  C7: 'C7.mp3', 'D#7': 'Ds7.mp3', 'F#7': 'Fs7.mp3', A7: 'A7.mp3',
  C8: 'C8.mp3',
};

export default class PlaybackEngine {
  constructor() {
    this.instrument = null;
    this.ready = false;
    this.usingFallback = false;
    this.isPlaying = false;
    this._raf = null;
  }

  // Statut affiché dans la barre d'outils.
  get status() {
    if (!this.ready) return 'loading';
    return this.usingFallback ? 'fallback' : 'ready';
  }

  async init() {
    if (this.ready) return;
    await Tone.start(); // débloque l'AudioContext (requiert un geste utilisateur)
    const sampled = await this._tryLoadSampler();
    if (!sampled) this._loadFallback();
    this.ready = true;
  }

  _tryLoadSampler() {
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };
      // Si le réseau est trop lent, on bascule sur le synthé au bout de 12 s.
      const timeout = setTimeout(() => done(false), 12000);
      try {
        this.instrument = new Tone.Sampler({
          urls: SALAMANDER_URLS,
          baseUrl: SALAMANDER_BASE,
          release: 1,
          onload: () => {
            clearTimeout(timeout);
            done(true);
          },
          onerror: () => {
            clearTimeout(timeout);
            done(false);
          },
        }).toDestination();
      } catch (e) {
        clearTimeout(timeout);
        done(false);
      }
    });
  }

  _loadFallback() {
    this.usingFallback = true;
    if (this.instrument) {
      try {
        this.instrument.dispose();
      } catch (e) {
        /* ignore */
      }
    }
    // PolySynth avec une enveloppe douce pour imiter un piano.
    this.instrument = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.005, decay: 0.4, sustain: 0.25, release: 1.1 },
    }).toDestination();
    this.instrument.volume.value = -8;
  }

  // Construit la liste des notes (les deux portées) à jouer à partir de
  // `fromTick`, et renvoie aussi le dernier tick du morceau.
  _collect(song, fromTick) {
    const tpm = ticksPerMeasure(song.timeSignature);
    const events = [];
    let endTick = 0;
    for (const measure of song.measures) {
      const base = measure.index * tpm;
      for (const clef of ['treble', 'bass']) {
        for (const note of measure[clef]) {
          const startTick = base + note.slot;
          const durTk = DURATIONS[note.duration] ? DURATIONS[note.duration].ticks : 8;
          endTick = Math.max(endTick, startTick + durTk);
          if (note.rest) continue;
          if (startTick < fromTick) continue;
          events.push({ startTick, durTk, name: soundingName(note.pitch, note.accidental) });
        }
      }
    }
    return { events, endTick };
  }

  // Lance la lecture. `onTick(currentTick)` met à jour le curseur ; `onEnd()`
  // est appelé à la fin du morceau.
  async play(song, fromTick, { onTick, onEnd } = {}) {
    await this.init();
    this.stop();

    const secPerTick = secondsPerTick(song.bpm);
    const { events, endTick } = this._collect(song, fromTick);

    const startAt = Tone.now() + 0.12;
    const originSec = fromTick * secPerTick;

    for (const ev of events) {
      const when = startAt + (ev.startTick * secPerTick - originSec);
      const dur = Math.max(0.06, ev.durTk * secPerTick * 0.95);
      try {
        this.instrument.triggerAttackRelease(ev.name, dur, when);
      } catch (e) {
        /* note hors tessiture du sampler : ignorée */
      }
    }

    // Boucle d'animation du curseur, calée sur l'horloge réelle.
    this.isPlaying = true;
    const totalSec = Math.max(0, (endTick - fromTick) * secPerTick);
    const startPerf = performance.now();

    const loop = () => {
      const elapsed = (performance.now() - startPerf) / 1000;
      const currentTick = fromTick + elapsed / secPerTick;
      if (onTick) onTick(currentTick);
      if (elapsed >= totalSec + 0.15) {
        this.isPlaying = false;
        this._raf = null;
        if (onEnd) onEnd();
        return;
      }
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
    this.isPlaying = false;
    if (this.instrument) {
      try {
        this.instrument.releaseAll();
      } catch (e) {
        /* PolySynth/Sampler : releaseAll non critique */
      }
    }
  }

  // --- Aperçu immédiat (clavier piano) ---

  previewAttack(name) {
    if (!this.ready || !this.instrument) return;
    try { this.instrument.triggerAttack(name, '+0.01'); } catch {}
  }

  previewRelease(name) {
    if (!this.ready || !this.instrument) return;
    try { this.instrument.triggerRelease(name, '+0.05'); } catch {}
  }

  previewReleaseAll() {
    if (!this.ready || !this.instrument) return;
    try { this.instrument.releaseAll?.(); } catch {}
  }

  dispose() {
    this.stop();
    if (this.instrument) {
      try {
        this.instrument.dispose();
      } catch (e) {
        /* ignore */
      }
    }
    this.instrument = null;
    this.ready = false;
  }
}

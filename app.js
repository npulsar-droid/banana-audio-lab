/**
 * Sample-Locked Zero-Latency Multi-Stem Web Audio Player
 * Supports instant 0ms gapless switching across stems, live 3ch stem mixing,
 * synchronized spectrogram playhead, click-to-seek, and interactive wipe compare.
 */

class SyncStemDeck {
  constructor(rootEl, config) {
    this.root = rootEl;
    this.config = config;
    this.ctx = null;
    this.masterGain = null;
    this.analyser = null;
    this.buffers = {};
    this.sources = {};
    this.gains = {};
    this.duration = 10.0;
    this.isLoaded = false;
    this.isPlaying = false;
    this.startCtxTime = 0;
    this.offsetSec = 0;
    this.activePreset = config.defaultPreset;
    this.customMix = { ...(config.defaultCustomMix || { vocals: 1.0, drums: 1.0, synth: 1.0 }) };
    this.rafId = null;

    this.playBtn = rootEl.querySelector('[data-action="toggle-play"]');
    this.playLabel = rootEl.querySelector('.play-label');
    this.curTimeEl = rootEl.querySelector('.cur-time');
    this.durTimeEl = rootEl.querySelector('.dur-time');
    this.loopCb = rootEl.querySelector('.loop-checkbox');
    this.loadStatusEl = rootEl.querySelector('.load-status');
    this.meterCanvas = rootEl.querySelector('.meter-canvas');
    this.meterCtx = this.meterCanvas ? this.meterCanvas.getContext('2d') : null;
    this.playheadEl = rootEl.querySelector('.playhead');
    this.viewportEl = rootEl.querySelector('.spec-viewport');
    this.baseSelect = rootEl.querySelector('.spec-base-select');
    this.overlaySelect = rootEl.querySelector('.spec-overlay-select');
    this.autoSpecCb = rootEl.querySelector('.auto-spec-checkbox');
    this.baseImg = rootEl.querySelector('.spec-base');
    this.overlayImg = rootEl.querySelector('.spec-overlay');
    this.overlayClip = rootEl.querySelector('.spec-overlay-clip');
    this.wipeDivider = rootEl.querySelector('.wipe-divider');
    this.wipeRange = rootEl.querySelector('.wipe-range');
    this.modeBtns = Array.from(rootEl.querySelectorAll('.mode-btn'));
    this.faders = Array.from(rootEl.querySelectorAll('.mixer-panel input[type="range"]'));

    this.bindUI();
    this.preload();
  }

  bindUI() {
    this.playBtn.addEventListener('click', () => this.togglePlay());

    this.modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.preset;
        this.selectPreset(preset);
      });
    });

    this.faders.forEach((inp) => {
      inp.addEventListener('input', () => {
        const stem = inp.dataset.stem;
        const pct = Number(inp.value);
        this.customMix[stem] = pct / 100;
        const valEl = this.root.querySelector(`[data-val="${stem}"]`);
        if (valEl) valEl.textContent = `${pct}%`;
        this.activePreset = '__custom__';
        this.modeBtns.forEach((b) => b.classList.remove('active'));
        this.applyGains();
      });
    });

    const resetBtn = this.root.querySelector('[data-action="reset-mixer"]');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.faders.forEach((inp) => {
          inp.value = 100;
          const stem = inp.dataset.stem;
          this.customMix[stem] = 1.0;
          const valEl = this.root.querySelector(`[data-val="${stem}"]`);
          if (valEl) valEl.textContent = '100%';
        });
        this.activePreset = '__custom__';
        this.modeBtns.forEach((b) => b.classList.remove('active'));
        this.applyGains();
      });
    }

    if (this.baseSelect) {
      this.baseSelect.addEventListener('change', () => {
        this.baseImg.src = this.baseSelect.value;
      });
    }
    if (this.overlaySelect) {
      this.overlaySelect.addEventListener('change', () => {
        this.overlayImg.src = this.overlaySelect.value;
      });
    }
    if (this.wipeRange) {
      this.wipeRange.addEventListener('input', () => this.setWipe(Number(this.wipeRange.value)));
    }

    // Click spectrogram viewport to seek
    this.viewportEl.addEventListener('click', (e) => {
      const rect = this.viewportEl.getBoundingClientRect();
      const frac = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      this.seek(frac * this.duration);
    });
  }

  setWipe(pct) {
    this.overlayClip.style.clipPath = `inset(0 0 0 ${pct}%)`;
    this.wipeDivider.style.left = `${pct}%`;
    if (this.wipeRange) this.wipeRange.value = String(pct);
  }

  async ensureAudioContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.95;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  async preload() {
    this.playBtn.disabled = true;
    this.loadStatusEl.textContent = '音声データ読込中...';
    try {
      const entries = Object.entries(this.config.tracks);
      const rawBuffers = {};
      await Promise.all(
        entries.map(async ([key, url]) => {
          const resp = await fetch(url);
          if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${url}`);
          rawBuffers[key] = await resp.arrayBuffer();
        })
      );
      this.rawBuffers = rawBuffers;
      this.isLoaded = true;
      this.playBtn.disabled = false;
      this.loadStatusEl.textContent = `✓ ${entries.length}トラック準備完了（0ms同期）`;
    } catch (err) {
      this.loadStatusEl.style.color = '#fb7185';
      this.loadStatusEl.textContent = '読込エラー（HTTPサーバ経由で開いてください）';
      console.error(err);
    }
  }

  async decodeIfNeeded() {
    await this.ensureAudioContext();
    if (Object.keys(this.buffers).length > 0) return;
    this.loadStatusEl.textContent = 'デコード中...';
    const entries = Object.entries(this.rawBuffers);
    await Promise.all(
      entries.map(async ([key, ab]) => {
        // Slice to preserve reusable ArrayBuffer
        this.buffers[key] = await this.ctx.decodeAudioData(ab.slice(0));
      })
    );
    const firstKey = Object.keys(this.buffers)[0];
    this.duration = this.buffers[firstKey].duration;
    this.durTimeEl.textContent = this.duration.toFixed(2);
    this.loadStatusEl.textContent = `✓ サンプル同期スタンバイ (${this.duration.toFixed(2)}s)`;
  }

  selectPreset(preset) {
    this.activePreset = preset;
    this.modeBtns.forEach((b) => b.classList.toggle('active', b.dataset.preset === preset));

    // Sync faders if mixer exists
    if (this.faders.length > 0 && this.config.faderDisplay?.[preset]) {
      const weights = this.config.faderDisplay[preset];
      this.faders.forEach((inp) => {
        const stem = inp.dataset.stem;
        const w = weights[stem] ?? 0;
        const pct = Math.round(w * 100);
        inp.value = pct;
        this.customMix[stem] = w;
        const valEl = this.root.querySelector(`[data-val="${stem}"]`);
        if (valEl) valEl.textContent = `${pct}%`;
      });
    }

    // Auto-switch right comparison spectrogram if enabled
    if (this.autoSpecCb && this.autoSpecCb.checked && this.config.presetSpecs?.[preset]) {
      const specPath = this.config.presetSpecs[preset];
      this.overlayImg.src = specPath;
      if (this.overlaySelect) this.overlaySelect.value = specPath;
    }

    this.applyGains();
  }

  getTargetGains() {
    if (this.activePreset === '__custom__') {
      const map = {};
      Object.keys(this.config.tracks).forEach((k) => {
        map[k] = this.customMix[k] ?? 0;
      });
      return map;
    }
    return this.config.presets[this.activePreset] || {};
  }

  applyGains() {
    if (!this.ctx || Object.keys(this.gains).length === 0) return;
    const now = this.ctx.currentTime;
    const targets = this.getTargetGains();
    for (const [key, gainNode] of Object.entries(this.gains)) {
      const target = targets[key] ?? 0;
      gainNode.gain.cancelScheduledValues(now);
      gainNode.gain.setTargetAtTime(target, now, 0.015); // 15ms click-free crossfade
    }
  }

  async startAt(offsetSec) {
    await this.decodeIfNeeded();
    // Pause any other active deck
    window.__allDecks.forEach((d) => {
      if (d !== this && d.isPlaying) d.stop(false);
    });
    this.stopSourcesOnly();

    const startAtCtx = this.ctx.currentTime + 0.025;
    const safeOffset = ((offsetSec % this.duration) + this.duration) % this.duration;
    const loop = this.loopCb ? this.loopCb.checked : true;
    const targets = this.getTargetGains();

    this.sources = {};
    this.gains = {};

    for (const [key, buf] of Object.entries(this.buffers)) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = loop;
      src.loopStart = 0;
      src.loopEnd = this.duration;

      const gn = this.ctx.createGain();
      gn.gain.setValueAtTime(targets[key] ?? 0, startAtCtx);

      src.connect(gn);
      gn.connect(this.masterGain);
      src.start(startAtCtx, safeOffset);

      this.sources[key] = src;
      this.gains[key] = gn;
    }

    this.startCtxTime = startAtCtx - safeOffset;
    this.offsetSec = safeOffset;
    this.isPlaying = true;
    this.playBtn.classList.add('playing');
    this.playLabel.textContent = 'PAUSE';
    this.tick();
  }

  stopSourcesOnly() {
    for (const src of Object.values(this.sources)) {
      try { src.stop(); } catch (_) {}
      try { src.disconnect(); } catch (_) {}
    }
    this.sources = {};
    this.gains = {};
  }

  stop(resetToZero = false) {
    if (this.isPlaying && this.ctx) {
      const elapsed = this.ctx.currentTime - this.startCtxTime;
      this.offsetSec = resetToZero ? 0 : (elapsed % this.duration);
    } else if (resetToZero) {
      this.offsetSec = 0;
    }
    this.stopSourcesOnly();
    this.isPlaying = false;
    this.playBtn.classList.remove('playing');
    this.playLabel.textContent = 'PLAY';
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.updateVisualPos(this.offsetSec);
  }

  async togglePlay() {
    if (!this.isLoaded) return;
    if (this.isPlaying) {
      this.stop(false);
    } else {
      await this.startAt(this.offsetSec);
    }
  }

  seek(sec) {
    this.offsetSec = Math.max(0, Math.min(this.duration, sec));
    this.updateVisualPos(this.offsetSec);
    if (this.isPlaying) {
      this.startAt(this.offsetSec);
    }
  }

  updateVisualPos(sec) {
    const clamped = Math.max(0, Math.min(this.duration, sec));
    this.curTimeEl.textContent = clamped.toFixed(2).padStart(5, '0');
    const pct = (clamped / this.duration) * 100;
    this.playheadEl.style.left = `${pct}%`;
  }

  drawMeter() {
    if (!this.meterCtx || !this.analyser) return;
    const w = this.meterCanvas.width;
    const h = this.meterCanvas.height;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(data);

    this.meterCtx.clearRect(0, 0, w, h);
    const barCount = 32;
    const step = Math.max(1, Math.floor(data.length / barCount));
    const bw = w / barCount;
    for (let i = 0; i < barCount; i++) {
      const v = data[i * step] / 255;
      const bh = Math.max(2, v * (h - 4));
      const grad = this.meterCtx.createLinearGradient(0, h, 0, 0);
      grad.addColorStop(0, '#22d3ee');
      grad.addColorStop(0.65, '#f43f97');
      grad.addColorStop(1, '#fde047');
      this.meterCtx.fillStyle = grad;
      this.meterCtx.fillRect(i * bw + 1, h - bh - 2, bw - 2, bh);
    }
  }

  tick() {
    if (!this.isPlaying) return;
    const elapsed = this.ctx.currentTime - this.startCtxTime;
    const loop = this.loopCb ? this.loopCb.checked : true;
    if (!loop && elapsed >= this.duration) {
      this.stop(true);
      return;
    }
    const pos = ((elapsed % this.duration) + this.duration) % this.duration;
    this.updateVisualPos(pos);
    this.drawMeter();
    this.rafId = requestAnimationFrame(() => this.tick());
  }
}

// ==================== INITIALIZATION ====================
window.__allDecks = [];

const lyriaDeck = new SyncStemDeck(document.getElementById('deck-lyria'), {
  defaultPreset: 'full',
  tracks: {
    full: 'assets/audio/lyria_mix_full.mp3',
    band: 'assets/audio/lyria_mix_5502hz.mp3',
    vocals: 'assets/audio/lyria_vocals.mp3',
    drums: 'assets/audio/lyria_drums.mp3',
    synth: 'assets/audio/lyria_synth.mp3',
    karaoke: 'assets/audio/lyria_karaoke.mp3',
  },
  presets: {
    full: { full: 1 },
    band: { band: 1 },
    vocals: { vocals: 1 },
    drums: { drums: 1 },
    synth: { synth: 1 },
    karaoke: { drums: 1, synth: 1 },
  },
  faderDisplay: {
    full: { vocals: 1, drums: 1, synth: 1 },
    band: { vocals: 1, drums: 1, synth: 1 },
    vocals: { vocals: 1, drums: 0, synth: 0 },
    drums: { vocals: 0, drums: 1, synth: 0 },
    synth: { vocals: 0, drums: 0, synth: 1 },
    karaoke: { vocals: 0, drums: 1, synth: 1 },
  },
  presetSpecs: {
    full: 'assets/img/lyria_stage1.jpg',
    band: 'assets/img/lyria_stage1.jpg',
    vocals: 'assets/img/lyria_vocals.jpg',
    drums: 'assets/img/lyria_drums.jpg',
    synth: 'assets/img/lyria_synth.jpg',
    karaoke: 'assets/img/lyria_drums.jpg',
  },
});

const balladDeck = new SyncStemDeck(document.getElementById('deck-ballad'), {
  defaultPreset: 'full',
  defaultCustomMix: { vocals: 1.0, piano: 1.0 },
  tracks: {
    full: 'assets/audio/ballad_mix_full.mp3',
    band: 'assets/audio/ballad_mix_5502hz.mp3',
    vocals: 'assets/audio/ballad_vocals.mp3',
    piano: 'assets/audio/ballad_piano.mp3',
  },
  presets: {
    full: { full: 1 },
    band: { band: 1 },
    vocals: { vocals: 1 },
    piano: { piano: 1 },
  },
  faderDisplay: {
    full: { vocals: 1, piano: 1 },
    band: { vocals: 1, piano: 1 },
    vocals: { vocals: 1, piano: 0 },
    piano: { vocals: 0, piano: 1 },
  },
  presetSpecs: {
    full: 'assets/img/ballad_stage1.jpg',
    band: 'assets/img/ballad_stage1.jpg',
    vocals: 'assets/img/ballad_vocals.jpg',
    piano: 'assets/img/ballad_piano.jpg',
  },
});

const synthDeck = new SyncStemDeck(document.getElementById('deck-synth'), {
  defaultPreset: 'mix',
  tracks: {
    mix: 'assets/audio/synth_mix.mp3',
    nb3_drums: 'assets/audio/synth_nb3_drums.mp3',
    gt_drums: 'assets/audio/synth_gt_drums.mp3',
    nb3_chords: 'assets/audio/synth_nb3_chords.mp3',
    gt_chords: 'assets/audio/synth_gt_chords.mp3',
    nb3_lead: 'assets/audio/synth_nb3_lead.mp3',
    gt_lead: 'assets/audio/synth_gt_lead.mp3',
  },
  presets: {
    mix: { mix: 1 },
    nb3_drums: { nb3_drums: 1 },
    gt_drums: { gt_drums: 1 },
    nb3_chords: { nb3_chords: 1 },
    gt_chords: { gt_chords: 1 },
    nb3_lead: { nb3_lead: 1 },
    gt_lead: { gt_lead: 1 },
  },
  presetSpecs: {
    mix: 'assets/img/synth_stage1.jpg',
    nb3_drums: 'assets/img/synth_drums.jpg',
    gt_drums: 'assets/img/synth_drums.jpg',
    nb3_chords: 'assets/img/synth_chords.jpg',
    gt_chords: 'assets/img/synth_chords.jpg',
    nb3_lead: 'assets/img/synth_lead.jpg',
    gt_lead: 'assets/img/synth_lead.jpg',
  },
});

window.__allDecks.push(lyriaDeck, balladDeck, synthDeck);

// Tabs
const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
const tabPanels = Array.from(document.querySelectorAll('.tab-panel'));
let currentTab = 'lyria';

tabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    currentTab = btn.dataset.tab;
    tabBtns.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    tabPanels.forEach((p) => {
      p.classList.toggle('active', p.id === `panel-${currentTab}`);
    });
    window.__allDecks.forEach((d) => { if (d.isPlaying) d.stop(false); });
  });
});

// Static Before/After Wipe Sliders (Tab 3)
document.querySelectorAll('[data-wipe]').forEach((wrap) => {
  const range = wrap.querySelector('.wipe-range');
  const clip = wrap.querySelector('.spec-overlay-clip');
  const divider = wrap.querySelector('.wipe-divider');
  const vp = wrap.querySelector('.spec-viewport');
  const setPct = (pct) => {
    const c = Math.max(0, Math.min(100, pct));
    clip.style.clipPath = `inset(0 0 0 ${c}%)`;
    divider.style.left = `${c}%`;
    range.value = String(c);
  };
  range.addEventListener('input', () => setPct(Number(range.value)));
  let dragging = false;
  const moveFromEvent = (e) => {
    const rect = vp.getBoundingClientRect();
    const x = e.touches ? e.touches[0].clientX : e.clientX;
    setPct(((x - rect.left) / rect.width) * 100);
  };
  vp.addEventListener('mousedown', (e) => { dragging = true; moveFromEvent(e); });
  window.addEventListener('mousemove', (e) => { if (dragging) moveFromEvent(e); });
  window.addEventListener('mouseup', () => { dragging = false; });
  vp.addEventListener('touchstart', (e) => { dragging = true; moveFromEvent(e); }, { passive: true });
  window.addEventListener('touchmove', (e) => { if (dragging) moveFromEvent(e); }, { passive: true });
  window.addEventListener('touchend', () => { dragging = false; });
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const deck =
    currentTab === 'lyria' ? lyriaDeck :
    currentTab === 'ballad' ? balladDeck :
    currentTab === 'synth' ? synthDeck : null;
  if (!deck) return;
  if (e.code === 'Space') {
    e.preventDefault();
    deck.togglePlay();
  } else if (currentTab === 'lyria') {
    const keys = { '1': 'full', '2': 'band', '3': 'vocals', '4': 'drums', '5': 'synth', '6': 'karaoke' };
    if (keys[e.key]) deck.selectPreset(keys[e.key]);
  } else if (currentTab === 'ballad') {
    const keys = { '1': 'full', '2': 'band', '3': 'vocals', '4': 'piano' };
    if (keys[e.key]) deck.selectPreset(keys[e.key]);
  } else if (currentTab === 'synth') {
    const keys = { '1': 'mix', '2': 'nb3_drums', '3': 'nb3_chords', '4': 'nb3_lead' };
    if (keys[e.key]) deck.selectPreset(keys[e.key]);
  }
});

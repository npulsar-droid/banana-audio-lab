/**
 * Instant JA / EN Language Switcher (zero-reload, audio stays playing)
 * Priority: ?lang=en|ja URL param > localStorage > browser navigator.language
 */
(() => {
  const EN_HTML = {
    'h1': 'Seeing Sound, Painting Stems.<br><span class="grad-text">Nano Banana 3 Zero-Shot Audio Separation &amp; Visual Pitch Lab</span>',
    '.hero-sub':
      'No audio model. No training data. Just feed linear STFT spectrograms as plain images to Google\'s <strong>Nano Banana 3</strong>: <strong>Stage 1 (Semantic Color Map) → Stage 2 (Dual-Image Isolation) → Generalized Wiener Mask (p=2)</strong> splits original <em>LYRIA JAM</em> tracks into studio-clean Vocals, Drums, Synth &amp; Piano stems.',
    '#panel-lyria .panel-desc':
      'Switch stems on the fly during playback with <strong>sample-locked 0 ms gapless crossfading</strong>: compare <strong>Full Mix / Acapella Vocals / Drums / Synth &amp; Bass / Karaoke</strong>. Shortcuts: <kbd>Space</kbd> Play/Pause · <kbd>1</kbd>–<kbd>6</kbd> Stems',
    '#panel-ballad .panel-desc':
      '<em>"Oh, the light is building now... Can you feel the pulse begin..."</em> — Lush vibrato vocals and flat horizontal grand piano chords separated cleanly via <strong>Stage 1 (NCC 0.9722) → Stage 2</strong>. Toggle instantly between pure acapella and solo piano karaoke.',
    '#panel-synth .panel-desc':
      'Synthesized 3-stem mix with exact ground truth (<code>gt_drums + gt_chords + gt_lead == mix</code>). Compare <strong>Nano Banana 3 zero-shot extractions</strong> directly against true <strong>Ground Truth (GT)</strong> stems at 0 ms latency.',
    '#panel-pitch .panel-desc':
      'Completely unlabeled black-and-white linear spectrograms (zero ticks, zero axis text) fed to Nano Banana 3 to visually measure exact frequencies (Hz) and recognize musical chords directly onto the image.',
    '#panel-synth .data-card .card-note':
      '* Naive RGB splitting of Stage 1 reaches +11.06 dB, but overlapping pixels (where vibrato lead crosses vertical snare pillars) punch holes in one stem. <strong>Stage 2 dual-image extraction</strong> inpaints occluded crossings, adding <strong>+2.0–+2.2 dB</strong> across every single stem.',
    '#panel-pitch .data-card:first-of-type .card-note':
      'Non-standard off-pitch frequencies avoiding A440/round numbers (173 / 619 / 2147 Hz + simultaneous 337 &amp; 1289 Hz dyad). Hits <strong>2147 Hz → 2150 Hz (+3 Hz, 0.05% of image height!)</strong> and <strong>1289 Hz → 1295 Hz (+6 Hz)</strong> purely by eye.',
    '#panel-pitch .data-card:last-of-type .card-note':
      'Across full <code>0–5502 Hz</code> (<code>7.28 Hz/px</code>), semitone gaps like E3 (165 Hz) vs F3 (175 Hz) span only <strong>1.3 px</strong> — yet Nano Banana 3 nailed <strong>Chord 1 (Am7) and Chord 3 (Cmaj7)</strong> down to all 4 constituent notes, with the other 2 within the 1.4–2.7 px quantization floor.',
  };

  // Exact string replacement dictionary (Japanese -> English)
  const TEXT_MAP = new Map([
    // KPI labels
    ['3パート平均 SDR（原曲比 Δ+16.39 dB）', '3-Stem Avg SDR (Δ+16.39 dB vs. Mix)'],
    ['Stage 1単体 → 2段階デュアル入力の改善幅', 'Stage 2 Dual-Image Gain over Stage 1'],
    ['目盛りなし純音ピッチ最小誤差（2147→2150 Hz）', 'Blind Off-Pitch Min Error (2147→2150 Hz)'],
    ['周波数軸ドリフト（99.98% エネルギー保存）', 'Frequency Drift (99.98% Energy Preserved)'],

    // Tab titles
    ['実曲①：クラブ系 3パート分離', 'Real Song 1: Club 3-Stem Split'],
    ['実曲②：バラード 歌＆ピアノ分離', 'Real Song 2: Ballad Vocal & Piano'],
    ['定量SDR検証：合成3パート vs 正解', 'Quantitative SDR: Synth vs. GT'],
    ['目盛りなし視覚ピッチ＆和音耳コピ', 'Blind Visual Pitch & Chords'],

    // Section Headings
    ['LYRIA JAM オリジナル楽曲（0:14〜0:24）ゼロショット3パート分離', 'LYRIA JAM Original Track (0:14–0:24) — Zero-Shot 3-Stem Separation'],
    ['LYRIA JAM バラード（0:15.5〜0:27.5）歌詞ありボーカル ⇄ ピアノ分離', 'LYRIA JAM Ballad (0:15.5–0:27.5) — Acapella Vocals ⇄ Solo Piano'],
    ['Python合成 3パートミックス：厳密SDR（dB）定量ベンチマーク', 'Python 3-Stem Mix: Strict Ground-Truth SDR (dB) Benchmark'],
    ['目盛りなし視覚ピッチ当て＆和音耳コピ検証（反暗記コントロール）', 'Blind Visual Pitch & Chord Recognition (Anti-Memorization)'],

    // Pills
    ['STFT往復誤差 -155.26 dB', 'STFT Roundtrip -155.26 dB'],
    ['加算保存率 99.98%', '99.98% Energy Preserved'],
    ['エネルギー保存 100.0%', '100.0% Energy Preserved'],
    ['平均SDR +13.15 dB', 'Avg SDR +13.15 dB'],
    ['オラクル比 77.5%', '77.5% of Oracle Ceiling'],

    // Mode Buttons
    ['Full Mix（原曲）', 'Full Mix (Original)'],
    ['オリジナル 22.05kHz', 'Original 22.05 kHz'],
    ['画像入力帯域の基準音', 'Image-band reference'],
    ['画像帯域リファレンス', 'Image-band reference'],
    ['NB3 ゼロショット抽出', 'NB3 Zero-Shot Stem'],
    ['4つ打ちキック＆クラップ', '4-on-the-Floor Kicks & Claps'],
    ['プラック和音＆低域', 'Pluck Chords & Bass'],
    ['Drums + Synth（声抜き）', 'Drums + Synth (No Vocals)'],
    ['NB3抽出・純ボーカル', 'NB3 Isolated Acapella'],
    ['NB3抽出・純伴奏カラオケ', 'NB3 Solo Piano Karaoke'],
    ['Mix（3パート合成）', 'Mix (3-Stem Sum)'],
    ['平均 -3.24 dB', 'Avg -3.24 dB'],
    ['正解 GT Drums', 'Ground Truth Drums'],
    ['正解 GT Chords', 'Ground Truth Chords'],
    ['正解 GT Lead', 'Ground Truth Lead'],
    ['リファレンス比較用', 'True Reference Stem'],

    // Mixer
    ['🎛️ リアルタイム 3ch ステムミキサー（フェーダーを動かすと自動でカスタムミックスへ切替）', '🎛️ Live 3-Ch Stem Mixer (Drag any fader for instant custom remix)'],
    ['🎛️ リアルタイム 2ch バランスミキサー（ボーカル／ピアノの配合をライブ調整）', '🎛️ Live 2-Ch Balance Mixer (Blend Vocals & Piano in real time)'],
    ['100% 均等リセット', 'Reset 100%'],
    ['🎤 Vocals（歌唱）', '🎤 Vocals'],
    ['🎹 Piano & Pad（伴奏）', '🎹 Piano & Pad'],

    // Spectrogram controls
    ['左（ベース画像）:', 'Left (Base):'],
    ['右（比較ワイプ画像）:', 'Right (Overlay):'],
    ['ボタン連動で右画像を自動切替', 'Auto-sync right image with stem'],
    ['ワイプ位置', 'Wipe'],
    ['原曲グレースケール (Mix)', 'Original Mix (Grayscale)'],
    ['Stage 1: NB3色分けマップ', 'Stage 1: NB3 Color Map'],
    ['Stage 1: NB3色分け図', 'Stage 1: NB3 Color Map'],
    ['Stage 1: NB3色分け (NCC 0.972)', 'Stage 1: Color Map (NCC 0.972)'],
    ['Stage 2: Vocals単体', 'Stage 2: Vocals Isolated'],
    ['Stage 2: Drums単体', 'Stage 2: Drums Isolated'],
    ['Stage 2: Synth & Bass単体', 'Stage 2: Synth & Bass Isolated'],
    ['合成ミックス (Mix)', 'Synthetic Mix (Grayscale)'],

    // Pipeline thumbnails
    ['原曲ミックス (0–5502 Hz)', 'Input Mix (0–5502 Hz)'],
    ['NB3 ブラインド色分け図', 'Stage 1 Color Map'],
    ['ボーカル単体（dx=0, dy=0）', 'Vocals Stem (dx=0, dy=0)'],
    ['ドラム単体（dx=0, dy=0）', 'Drums Stem (dx=0, dy=0)'],
    ['シンセ＆ベース単体（dy=0）', 'Synth & Bass (dy=0)'],
    ['原曲 (0:15.5–0:27.5)', 'Input (0:15.5–0:27.5)'],
    ['色分け（NCC 0.9722）', 'Color Map (NCC 0.9722)'],
    ['純アカペラ（dx=0, dy=0）', 'Acapella (dx=0, dy=0)'],
    ['純ピアノ伴奏（dx=0, dy=0）', 'Solo Piano (dx=0, dy=0)'],

    // Tables & Charts
    ['📊 厳密 SDR / SI-SDR 定量評価テーブル', '📊 Strict Ground-Truth SDR / SI-SDR Benchmark'],
    ['📈 Stage 1単体 vs 2段階デュアル抽出 vs 理論上限', '📈 Stage 1 RGB vs. NB3 2-Stage vs. Oracle Ceiling'],
    ['パート', 'Stem'],
    ['未処理Mix', 'Raw Mix'],
    ['Stage 1単体', 'Stage 1 Only'],
    ['(RGB分離)', '(RGB Mask)'],
    ['NB3 2-Stage', 'NB3 2-Stage'],
    ['(2枚同時入力)', '(Dual-Image)'],
    ['改善幅', 'Gain'],
    ['(ΔSDR)', '(ΔSDR)'],
    ['Stage 2', 'Stage 2'],
    ['純増効果', 'Net Lift'],
    ['理論上限', 'Oracle'],
    ['(Oracle)', 'Ceiling'],
    ['3パート平均', '3-Stem Avg'],
    ['Drums（ドラム）', 'Drums'],
    ['Chords（エレピ和音）', 'Chords (Electric Piano)'],
    ['Lead（ビブラート・リード）', 'Lead (Vibrato Formant)'],
    ['Oracle上限: +17.01 dB', 'Oracle Ceiling: +17.01 dB'],
    ['Oracle上限: +17.48 dB', 'Oracle Ceiling: +17.48 dB'],
    ['Oracle上限: +16.38 dB', 'Oracle Ceiling: +16.38 dB'],

    // Pitch & Chord section
    ['🎯 実験 1A-1：非標準・半端周波数ピュアサイン波（目盛り完全なし）', '🎯 EXP 1A-1: Unlabeled Off-Pitch Pure Sine Waves (Zero Ticks)'],
    ['🎹 実験 1A-2：4和音コード進行のブラインド視覚耳コピ（Am7 → Fmaj7 → Cmaj7 → E7）', '🎹 EXP 1A-2: Blind 4-Chord Recognition (Am7 → Fmaj7 → Cmaj7 → E7)'],
    ['← 入力（完全無ラベル画像）', '← Input (Unlabeled Raw Spectrogram)'],
    ['Nano Banana 3 視覚計測結果 →', 'Nano Banana 3 Visual Readout →'],
    ['Nano Banana 3 和音耳コピ出力 →', 'Nano Banana 3 Chord Recognition →'],
    ['テスト区間', 'Segment'],
    ['正解周波数', 'Ground Truth'],
    ['NB3 視覚推定', 'NB3 Estimate'],
    ['絶対誤差', 'Error'],
    ['画像全高比（5502 Hz基準）', '% of Full Height'],
    ['1152px換算誤差', 'Error @ 1152px'],
    ['Tone 1（単音・低域）', 'Tone 1 (Low Single)'],
    ['Tone 2（単音・中低域）', 'Tone 2 (Low-Mid Single)'],
    ['Tone 3（単音・中高域）', 'Tone 3 (Upper-Mid Single)'],
    ['Dyad 4 下音（同時2音）', 'Dyad 4 Lower (2-Tone)'],
    ['Dyad 4 上音（同時2音）', 'Dyad 4 Upper (2-Tone)'],
    ['小節', 'Bar'],
    ['正解コード＆構成音', 'Ground Truth Chord & Notes'],
    ['NB3 視覚推定（0–5502 Hz）', 'NB3 Readout (0–5502 Hz)'],
    ['判定＆物理ピクセル考察', 'Verdict & Pixel Analysis'],
    ['完全的中（4音すべて一致！）', 'Exact Match (All 4 notes!)'],
    ['+21 Hz ズレ（756px高で 2.9 px 差）', '+21 Hz shift (2.9 px @ 756px)'],
    ['わずか半音（+10 Hz = 1.4 px）差', '1 semitone (+10 Hz = 1.4 px)'],

    // Status strings
    ['音声データ読込中...', 'Loading audio stems...'],
    ['デコード中...', 'Decoding audio...'],
    ['読込エラー（HTTPサーバ経由で開いてください）', 'Load error (please serve over HTTP)'],
  ]);

  const origHtml = new Map();
  const textNodeOriginals = [];

  // Capture original Japanese HTML & text nodes on boot
  Object.keys(EN_HTML).forEach((sel) => {
    const el = document.querySelector(sel);
    if (el) origHtml.set(sel, el.innerHTML);
  });

  function walkTextNodes(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const trimmed = node.nodeValue.trim();
      if (!trimmed) continue;
      if (TEXT_MAP.has(trimmed)) {
        textNodeOriginals.push({ node, ja: node.nodeValue, trimmed });
      }
    }
  }
  walkTextNodes(document.body);

  // Also translate dynamic load-status lines
  function translateDynamicStatuses(lang) {
    document.querySelectorAll('.load-status').forEach((el) => {
      const t = el.textContent.trim();
      if (lang === 'en') {
        if (t.includes('トラック準備完了')) {
          el.textContent = t.replace(/✓\s*(\d+)トラック準備完了（0ms同期）/, '✓ $1 stems ready (0 ms sync)');
        } else if (t.includes('サンプル同期スタンバイ')) {
          el.textContent = t.replace(/✓\s*サンプル同期スタンバイ\s*\((.+)\)/, '✓ Sample-locked standby ($1)');
        } else if (TEXT_MAP.has(t)) {
          el.textContent = TEXT_MAP.get(t);
        }
      } else {
        if (t.includes('stems ready')) {
          el.textContent = t.replace(/✓\s*(\d+) stems ready \(0 ms sync\)/, '✓ $1トラック準備完了（0ms同期）');
        } else if (t.includes('Sample-locked standby')) {
          el.textContent = t.replace(/✓\s*Sample-locked standby\s*\((.+)\)/, '✓ サンプル同期スタンバイ ($1)');
        } else {
          for (const [ja, en] of TEXT_MAP.entries()) {
            if (t === en) { el.textContent = ja; break; }
          }
        }
      }
    });
  }

  function applyLang(lang) {
    const isEn = lang === 'en';
    document.documentElement.lang = isEn ? 'en' : 'ja';

    // Rich HTML blocks
    for (const [sel, enHtml] of Object.entries(EN_HTML)) {
      const el = document.querySelector(sel);
      if (el) el.innerHTML = isEn ? enHtml : (origHtml.get(sel) || el.innerHTML);
    }

    // Exact text nodes (buttons, table cells, select options, headers, KPIs)
    for (const item of textNodeOriginals) {
      if (isEn) {
        const en = TEXT_MAP.get(item.trimmed);
        item.node.nodeValue = item.ja.replace(item.trimmed, en);
      } else {
        item.node.nodeValue = item.ja;
      }
    }

    // Seek tooltip
    document.querySelectorAll('.spec-viewport[title]').forEach((el) => {
      el.title = isEn ? 'Click anywhere to seek' : 'クリックでシーク再生';
    });

    translateDynamicStatuses(lang);

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === lang);
    });
    try { localStorage.setItem('banana_audio_lang', lang); } catch (_) {}
  }

  // Observe dynamic load-status updates from app.js so they stay translated
  const statusObserver = new MutationObserver(() => {
    const lang = document.documentElement.lang === 'en' ? 'en' : 'ja';
    if (lang === 'en') translateDynamicStatuses('en');
  });
  document.querySelectorAll('.load-status').forEach((el) => {
    statusObserver.observe(el, { childList: true, characterData: true, subtree: true });
  });

  // Bind buttons
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyLang(btn.dataset.lang));
  });

  // Determine initial language: ?lang= > localStorage > navigator.language
  const urlLang = new URLSearchParams(window.location.search).get('lang');
  let savedLang = null;
  try { savedLang = localStorage.getItem('banana_audio_lang'); } catch (_) {}
  const browserLang = (navigator.language || 'ja').toLowerCase().startsWith('ja') ? 'ja' : 'en';
  const initial = (urlLang === 'en' || urlLang === 'ja') ? urlLang
                : (savedLang === 'en' || savedLang === 'ja') ? savedLang
                : browserLang;
  applyLang(initial);
})();

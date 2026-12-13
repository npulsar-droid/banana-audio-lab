# 🍌 Nano Banana 3 × Lyria — Zero-Shot Audio Stem Separation Lab

**Interactive Web Audio Demo (Live on GitHub Pages):**  
👉 **https://npulsar-droid.github.io/banana-audio-lab/**

Zero audio models. Zero training data. Zero backend servers.  
This project explores **zero-shot audio source separation** and **blind visual pitch/chord recognition** using only **Nano Banana 3** (image generation/editing) on linear `0–5502 Hz` STFT spectrograms (`1344×756`), reconstructed via **Generalized Wiener Masking (`p = 2`)** with original STFT phase.

Created by **Pulsar-K** · Inspired by [@anion_ex / banana-audio](https://github.com/Anionex/banana-audio).

---

## ✨ What's Inside the Live Demo

All separated audio stems and spectrograms are pre-rendered as a **100% static site** (zero API keys, zero CDN dependencies, zero running cost). Playback uses the **Web Audio API** for sample-locked **0 ms gapless switching** and real-time multi-channel stem mixing:

- **EXP 02-A — Real Song 3-Stem Separation (Club / Future Bass):**  
  An original *LYRIA JAM* track (`0:14–0:24`) separated into **Vocals**, **Drums**, **Synth & Bass**, and **Karaoke** (`99.98%` additive energy preserved, `0.0 px` drift) with a live 3-channel mixer.
- **EXP 02-B — Real Song Acapella & Piano Separation (Ballad):**  
  An original *LYRIA JAM* vocal-and-piano ballad (`0:15.5–0:27.5`) separated into **Acapella Vocals** and **Solo Piano & Pad** (`Stage 1 NCC = 0.9722`, `100.0%` energy preserved, `0.0 px` drift) with a live 2-channel mixer.
- **EXP 01-B — Quantitative Ground-Truth SDR Benchmark (Python Synthetic):**  
  Strict evaluation against exact ground-truth stems (`gt_drums + gt_chords + gt_lead == mix`), plus an ablation proving why **Stage 2 dual-image extraction** outperforms naive Stage 1 RGB color masking by **`+2.09 dB`** across all stems.
- **EXP 01-A — Blind Visual Pitch & Chord Recognition (Anti-Memorization):**  
  Unlabeled off-pitch pure sine waves (`2147 Hz → 2150 Hz`, only **`+3 Hz` / `0.6 px`** error; `1289 Hz → 1295 Hz`, **`+6 Hz`** error) and a blind 4-chord progression readout (`Am7` and `Cmaj7` exact match).

## 📊 Quantitative SDR Results (EXP 01-B)

| Stem | Unprocessed Mix | Stage 1 Only (RGB Mask) | **NB3 2-Stage (Dual-Image)** | **Gain vs. Mix (ΔSDR)** | **Stage 2 Gain** | Oracle Wiener Ceiling |
|---|---:|---:|---:|---:|---:|---:|
| **Drums** | `-2.51 dB` | `+11.29 dB` | **`+13.26 dB`** | **`+15.77 dB`** | `+1.97 dB` | `+17.01 dB` |
| **Chords** | `-0.87 dB` | `+11.45 dB` | **`+13.56 dB`** | **`+14.43 dB`** | `+2.11 dB` | `+17.48 dB` |
| **Lead** | `-6.34 dB` | `+10.45 dB` | **`+12.64 dB`** | **`+18.98 dB`** | `+2.18 dB` | `+16.38 dB` |
| **Average** | **`-3.24 dB`** | **`+11.06 dB`** | **`+13.15 dB`** | **`+16.39 dB`** | **`+2.09 dB`** | **`+16.96 dB`** |

## 🔧 Pipeline Summary

1. **STFT Encoding:** `22,050 Hz`, `N_FFT = 2048`, `HOP = 204`, linear `0–5501.73 Hz` (`512` bins), `-88 dB` to `-21 dB`, resized to Nano Banana 3's native `1344×756` (16:9) grid (`-155` to `-161 dB` STFT roundtrip RMSE).
2. **Stage 1 (Semantic Color Map):** Prompt Nano Banana 3 to annotate all visible stems on the grayscale spectrogram in translucent neon colors with an upper-right legend.
3. **Stage 2 (Dual-Image Isolation):** Pass `[Original Grayscale, Stage 1 Color Map]` concurrently per stem so Nano Banana 3 extracts true grayscale energy onto `#000000` black while inpainting occluded intersections.
4. **Reconstruction:** Combine extracted stem magnitudes via Generalized Wiener Mask (`p = 2`) with the original mix's complex STFT phase.

## 💻 Run Locally

```bash
python3 -m http.server 8765
# Open http://localhost:8765
```

---

## 🇯🇵 日本語概要 (Japanese Summary)

👉 **ブラウザ聴き比べデモ（GitHub Pages）：** https://npulsar-droid.github.io/banana-audio-lab/

音声特化モデルも学習データも一切使わず、**画像生成AI（Nano Banana 3）に STFT スペクトログラム画像（`0〜5502 Hz` リニア・`1344×756`）を見せるだけ**で「ゼロショット音源分離」と「目盛りなし視覚ピッチ＆和音耳コピ」を検証したインタラクティブデモです。

### 主な収録実験
* **EXP 02-A（実曲①・クラブ系3パート分離）：** 自作アプリ *LYRIA JAM* 生成曲（`0:14〜0:24`）を **Vocals / Drums / Synth & Bass / Karaoke** に分離（エネルギー保存率 `99.98%`・ズレ `0.0 px`）。再生を止めずに0ms切替＆3chフェーダーでライブ・リミックス可能。
* **EXP 02-B（実曲②・バラード歌＆ピアノ分離）：** *LYRIA JAM* 生成バラード（`0:15.5〜0:27.5`）を **純アカペラ ⇄ 純グランドピアノ伴奏** に分離（Stage 1 `NCC = 0.9722`・保存率 `100.0%`・ズレ `0.0 px`）。
* **EXP 01-B（定量SDR検証）：** 正解ステム付き3パート合成ミックスで **平均 `+13.15 dB`（Mix比 `Δ+16.39 dB`・オラクル理論上限の 77.5%）** を記録。Stage 1単体（単純RGBマスク）に対し、Stage 2（2枚同時入力）が一律 **`+2.09 dB`** 向上することを数値実証。
* **EXP 01-A（目盛りなし視覚ピッチ＆和音耳コピ）：** 無ラベル非標準サイン波で **`2147 Hz → 2150 Hz`（誤差 `+3 Hz`＝`0.6 px`）**、4和音テストで `Am7`・`Cmaj7` を構成音ごと完全的中。

### 謝辞・クレジット
* Author: **Pulsar-K**
* Inspired by: [@anion_ex / banana-audio](https://github.com/Anionex/banana-audio)
* 外部API・バックエンド・CDN依存ゼロの完全静的構成（Web Audio API でブラウザ内ローカル処理）

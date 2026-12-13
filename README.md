# Nano Banana 3 × Lyria — Zero-Shot Audio Stem Separation Lab

Interactive static Web Audio API stem-comparison player by **Pulsar-K**.

Zero backend servers, zero external API calls, zero CDN dependencies — 100% static HTML/CSS/JS + pre-separated MP3 stems and 1344×756 linear STFT spectrograms (`0–5502 Hz`).

## Experiments Included
- **EXP 02-A (Real Song — Club 3-Stem):** Zero-shot separation of an original *LYRIA JAM* track (`0:14–0:24`) into Vocals, Drums, Synth & Bass, and Karaoke (`99.98%` energy preserved, `0.0 px` drift) with a sample-locked 0ms switcher and live 3-channel mixer.
- **EXP 02-B (Real Song — Vocal & Piano Ballad):** Zero-shot separation of an original *LYRIA JAM* ballad (`0:15.5–0:27.5`) into Acapella Vocals and Solo Piano & Pad (`Stage 1 NCC 0.9722`, `100.0%` energy preserved, `0.0 px` drift) with a live 2-channel mixer.
- **EXP 01-B (Quantitative Ground-Truth SDR):** Python-synthesized 3-stem mix achieving **`+13.15 dB` avg SDR (`Δ+16.39 dB` vs. mix)** and proving a **`+2.09 dB`** gain from Stage 2 dual-image inpainting over Stage 1 RGB masking.
- **EXP 01-A (Blind Visual Pitch & Chord Recognition):** Unlabeled off-pitch pure sines (`2147 Hz → 2150 Hz`, `+3 Hz` error) and 4-chord progression readout (`Am7` and `Cmaj7` exact match).

## Acknowledgements
Inspired by [@anion_ex / banana-audio](https://github.com/Anionex/banana-audio).

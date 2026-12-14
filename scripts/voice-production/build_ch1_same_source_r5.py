"""Build CH1 candidate same-source practice.wav and 6.800s spliced unknown.wav (revision-3).

Transparency:
- Speech voice: single local Qwen3-TTS 0.6B CustomVoice speaker 'ryan' (spk_is_dialect=false)
  * Opening Chinese mic-check from ryan_chinese_t0.5_s20260602.wav
  * English passage (64 words) from ryan_chinese_t0.45_s20080602.wav
- Short throat-clear/half-cough: Joseph SARDIN / BigSoundBank #0488 (CC0-1.0)
- Light breath: hugh / PDSounds Breathing_man.ogg (public-domain-author), separate slice from ending breath.wav
- Room/mic ambient floor: Joseph SARDIN / BigSoundBank #0126 (CC0-1.0), heavily attenuated (-48 dBFS)
- All components are combined and processed through ONE shared desktop electret microphone chain to produce
  the single canonical runtime master: public/assets/chapters/ch01/audio/practice.wav.
- public/assets/chapters/ch01/audio/unknown.wav (exact 6.800s) is spliced 100% verbatim by sample indices
  from that finalized practice.wav with zero external audio added, verified by sample-exact diff and correlation.
"""
from pathlib import Path
import hashlib
import json
import subprocess
import wave
import numpy as np
from faster_whisper import WhisperModel

ROOT = Path(__file__).resolve().parents[2]
REV3 = ROOT / "assets/source/voice/revision-3"
PUB_AUDIO = ROOT / "public/assets/chapters/ch01/audio"
WHISPER_DIR = ROOT / ".tools/ch1-alignment/hub/models--Systran--faster-whisper-base/snapshots/ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66"

SR = 24000

SRC_ZH = REV3 / "auditions/ryan_chinese_t0.5_s20260602.wav"
SRC_EN = REV3 / "ryan-sweep/ryan_chinese_t0.45_s20080602.wav"
SRC_COUGH = REV3 / "sources/man-cough-0488.wav"
SRC_BREATH = ROOT / "assets/source/audio/breathing-man-hugh.ogg"
SRC_FLOOR = ROOT / "assets/source/audio/room/computer-2-ventilation-joseph-sardin-0126.wav"

MASTER_OUT = REV3 / "ch1-practice-r5-master.wav"
PRACTICE_OUT = PUB_AUDIO / "practice.wav"
UNKNOWN_OUT = PUB_AUDIO / "unknown.wav"


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_mono_f32(path: Path, sr: int = SR) -> np.ndarray:
    raw = subprocess.check_output(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ar", str(sr), "-ac", "1", "-f", "f32le", "-"]
    )
    return np.frombuffer(raw, dtype=np.float32).copy()


def fade(x: np.ndarray, in_ms: float = 10.0, out_ms: float = 10.0, sr: int = SR) -> np.ndarray:
    y = x.copy()
    n_in = min(int(sr * in_ms / 1000.0), len(y) // 2)
    n_out = min(int(sr * out_ms / 1000.0), len(y) // 2)
    if n_in > 0:
        y[:n_in] *= np.linspace(0.0, 1.0, n_in, dtype=np.float32)
    if n_out > 0:
        y[-n_out:] *= np.linspace(1.0, 0.0, n_out, dtype=np.float32)
    return y


def rms_db(x: np.ndarray) -> float:
    return float(20.0 * np.log10(np.sqrt(np.mean(x.astype(np.float64) ** 2)) + 1e-12))


def peak_db(x: np.ndarray) -> float:
    return float(20.0 * np.log10(np.max(np.abs(x)) + 1e-12))


def apply_ffmpeg_filter(x: np.ndarray, af: str, sr: int = SR) -> np.ndarray:
    proc = subprocess.run(
        [
            "ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(sr), "-ac", "1", "-i", "pipe:0",
            "-af", af, "-f", "f32le", "-ar", str(sr), "-ac", "1", "pipe:1",
        ],
        input=x.astype(np.float32).tobytes(),
        capture_output=True,
        check=True,
    )
    return np.frombuffer(proc.stdout, dtype=np.float32).copy()


def write_pcm16_wav(path: Path, samples_i16: np.ndarray, sr: int = SR) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(samples_i16.astype("<i2").tobytes())


def read_pcm16_wav(path: Path) -> tuple[int, np.ndarray]:
    with wave.open(str(path), "rb") as wf:
        sr = wf.getframerate()
        raw = wf.readframes(wf.getnframes())
    return sr, np.frombuffer(raw, dtype="<i2").copy()


def main() -> None:
    # 1. Load source tracks
    zh_all = load_mono_f32(SRC_ZH)
    en_all = load_mono_f32(SRC_EN)
    cough_all = load_mono_f32(SRC_COUGH)
    breath_all = load_mono_f32(SRC_BREATH)
    floor_all = load_mono_f32(SRC_FLOOR)

    # Extract Chinese mic check: 0.30s to 5.25s (4.95s)
    zh_seg = fade(zh_all[int(0.30 * SR):int(5.25 * SR)], 15.0, 40.0)
    # Extract English passage: 4.85s to 33.15s (28.30s)
    en_seg = fade(en_all[int(4.85 * SR):int(33.15 * SR)], 30.0, 80.0)

    # Match English speech RMS to Chinese speech RMS for seamless single-take continuity
    zh_active = zh_seg[np.abs(zh_seg) > 0.015]
    en_active = en_seg[np.abs(en_seg) > 0.015]
    gain_en = 10.0 ** ((rms_db(zh_active) - rms_db(en_active)) / 20.0)
    en_seg = en_seg * float(gain_en)

    # Extract subtle half-cough (0.76s to 1.09s from BigSoundBank #0488) and soften to match throat clear
    cough_seg = fade(cough_all[int(0.76 * SR):int(1.09 * SR)], 12.0, 45.0)
    cough_seg = apply_ffmpeg_filter(cough_seg, "highpass=f=140,lowpass=f=4200")
    cough_target_db = rms_db(zh_active) - 5.5
    cough_seg = cough_seg * float(10.0 ** ((cough_target_db - rms_db(cough_seg)) / 20.0))

    # Extract light breath (7.80s to 8.65s from breathing-man-hugh.ogg, distinct from ending breath.wav 4.95-5.93s)
    breath_seg = fade(breath_all[int(7.80 * SR):int(8.65 * SR)], 45.0, 65.0)
    breath_seg = apply_ffmpeg_filter(breath_seg, "highpass=f=180,lowpass=f=3600")
    breath_target_db = rms_db(zh_active) - 14.5
    breath_seg = breath_seg * float(10.0 ** ((breath_target_db - rms_db(breath_seg)) / 20.0))

    # Assemble dry timeline (~36.20s):
    # 0.00 - 0.55s: room/mic floor lead-in
    # 0.55 - 5.50s: Chinese mic check ("麦克风插在这儿吗？……应该能录上吧。")
    # 6.10 - 6.43s: half-cough / throat clear
    # 6.62 - 7.47s: natural breath
    # 8.35 - 36.65s: English passage
    # 36.65 - 37.30s: tail room floor
    zh_start = int(0.55 * SR)
    cough_start = int(6.10 * SR)
    breath_start = int(6.62 * SR)
    en_start = int(8.35 * SR)
    total_frames = en_start + len(en_seg) + int(0.65 * SR)

    dry = np.zeros(total_frames, dtype=np.float32)
    dry[zh_start:zh_start + len(zh_seg)] += zh_seg
    dry[cough_start:cough_start + len(cough_seg)] += cough_seg
    dry[breath_start:breath_start + len(breath_seg)] += breath_seg
    dry[en_start:en_start + len(en_seg)] += en_seg

    # Build real room/electret mic noise floor by tiling BigSoundBank #0126 (CC0) with gentle crossfade
    # Use a 6.0s stable slice from floor_all with 0.3s crossfade, shaped as subtle 2008 PC mic floor (-44 dBFS)
    floor_base = floor_all[int(1.0 * SR):int(7.3 * SR)]
    floor_base = apply_ffmpeg_filter(floor_base, "highpass=f=90,lowpass=f=5500,equalizer=f=240:t=q:w=1.2:g=-4")
    tile_step = int(6.0 * SR)
    xf = int(0.3 * SR)
    floor_track = np.zeros(total_frames + tile_step, dtype=np.float32)
    pos = 0
    while pos < total_frames:
        chunk = floor_base[:tile_step + xf].copy()
        if pos > 0:
            chunk[:xf] *= np.linspace(0.0, 1.0, xf, dtype=np.float32)
            floor_track[pos:pos + xf] *= np.linspace(1.0, 0.0, xf, dtype=np.float32)
        end = min(len(floor_track), pos + len(chunk))
        floor_track[pos:end] += chunk[:end - pos]
        pos += tile_step
    floor_track = floor_track[:total_frames]
    floor_track = floor_track * float(10.0 ** ((-44.0 - rms_db(floor_track)) / 20.0))

    # Mix dry + mic floor, then process ENTIRE master through ONE shared 2008 electret mic chain
    combined = dry + floor_track
    master_f32 = apply_ffmpeg_filter(
        combined,
        "highpass=f=105:p=2,lowpass=f=7600:p=2,equalizer=f=2400:t=q:w=1.2:g=1.8,acompressor=threshold=-22dB:ratio=1.8:attack=10:release=120:makeup=1.5"
    )
    # Trim edge artifacts if any and match exact total_frames
    master_f32 = master_f32[:total_frames]
    # Normalize peak to -3.5 dBFS cleanly (0 clipping)
    target_peak = 10.0 ** (-3.5 / 20.0)
    scale = target_peak / (float(np.max(np.abs(master_f32))) + 1e-12)
    master_f32 = np.clip(master_f32 * scale, -0.999, 0.999)
    master_f32 = fade(master_f32, 12.0, 20.0)
    master_i16 = np.round(master_f32 * 32767.0).astype("<i2")

    write_pcm16_wav(MASTER_OUT, master_i16, SR)
    write_pcm16_wav(PRACTICE_OUT, master_i16, SR)

    # 2. Verify finalized practice.wav with offline Whisper (forced-zh first 9s + full-auto)
    model = WhisperModel(str(WHISPER_DIR), device="cpu", compute_type="int8", local_files_only=True)
    segs_zh, _ = model.transcribe(
        str(PRACTICE_OUT), language="zh", beam_size=5, temperature=0.0,
        condition_on_previous_text=False, vad_filter=False, word_timestamps=True
    )
    zh_words = []
    zh_first_text = ""
    for s in segs_zh:
        if s.start < 8.5:
            zh_first_text += s.text
            for w in (s.words or []):
                if w.start < 8.5:
                    zh_words.append({
                        "start": round(float(w.start), 3),
                        "end": round(float(w.end), 3),
                        "word": w.word,
                        "prob": round(float(w.probability), 4),
                    })

    segs_auto, info_auto = model.transcribe(
        str(PRACTICE_OUT), language=None, beam_size=5, temperature=0.0,
        condition_on_previous_text=False, vad_filter=False, word_timestamps=True
    )
    auto_segments = []
    auto_text = ""
    for s in segs_auto:
        auto_text += s.text
        auto_segments.append({
            "start": round(float(s.start), 3),
            "end": round(float(s.end), 3),
            "text": s.text.strip(),
        })

    # 3. Build 100% verbatim same-source unknown.wav (exact 6.800s = 163,200 samples)
    # Read back the EXACT finalized runtime practice.wav int16 samples!
    sr_check, practice_i16 = read_pcm16_wav(PRACTICE_OUT)
    assert sr_check == SR

    # Compute exact positions in practice.wav:
    # zh_seg started at 0.30s of SRC_ZH and was placed at zh_start = 0.55s of practice.wav -> offset = +0.25s
    # In SRC_ZH:
    #   '在' valley-to-valley: 1.50s .. 1.71s -> in practice.wav: 1.75s .. 1.96s (0.21s) -> let's refine around 1.72..1.98s
    #   '吗' syllable + question tail: 2.01s .. 2.33s -> in practice.wav: 2.26s .. 2.58s (0.32s)
    #   Quiet floor gap A (before speech): 0.05s .. 0.52s (0.47s)
    #   Quiet floor gap B (mid pause after 吗): 2.75s .. 3.95s (1.20s)
    #   Half-cough + breath (verbatim): 6.02s .. 7.58s (1.56s)
    #   Quiet floor gap C (after breath before English): 7.62s .. 8.28s (0.66s)
    #   Quiet floor gap D (tail after English): (len/SR - 0.58s) .. (len/SR - 0.05s) (0.53s)
    # Let's inspect local energy around '在' and '吗' inside practice_i16 and pick crisp boundaries!
    def find_min_energy_idx(arr: np.ndarray, t_lo: float, t_hi: float) -> int:
        i0, i1 = int(t_lo * SR), int(t_hi * SR)
        win = int(0.015 * SR)
        best_i = i0
        best_e = 1e30
        for idx in range(i0, max(i0 + 1, i1 - win), 24):
            e = float(np.mean(arr[idx:idx + win].astype(np.float64) ** 2))
            if e < best_e:
                best_e = e
                best_i = idx + win // 2
        return best_i

    zai_s = find_min_energy_idx(practice_i16, 1.71, 1.78)
    zai_e = find_min_energy_idx(practice_i16, 1.94, 2.02)
    ma_s = find_min_energy_idx(practice_i16, 2.20, 2.28)
    ma_e = find_min_energy_idx(practice_i16, 2.52, 2.62)

    tail_end = len(practice_i16) - int(0.06 * SR)

    # Construct exact 6.800s (163,200 samples) verbatim splice plan from practice.wav
    # Every slice is copied directly from practice_i16 without external audio!
    # Tiny 2ms linear micro-ramps ONLY at slice boundaries (48 samples) to avoid harsh DC click while keeping
    # interior samples 100% bit-identical to practice.wav.
    TARGET_LEN = int(round(6.800 * SR))  # 163200 samples

    slices_plan = [
        ("floor_lead", int(0.05 * SR), int(0.52 * SR)),             # ~0.47s room/mic floor
        ("floor_shift_1", int(3.05 * SR), int(3.38 * SR)),          # ~0.33s room floor step (subtle splice seam)
        ("syllable_zai", zai_s, zai_e),                             # ~0.23s '在' verbatim
        ("pause_gap_1", int(2.80 * SR), int(3.98 * SR)),            # ~1.18s disjointed pause + floor
        ("cough_and_breath", int(6.02 * SR), int(7.56 * SR)),       # ~1.54s verbatim half-cough + breath
        ("pause_gap_2", int(7.60 * SR), int(8.26 * SR)),            # ~0.66s pause before '吗'
        ("pause_gap_3", int(2.90 * SR), int(3.45 * SR)),            # ~0.55s second floor seam
        ("syllable_ma", ma_s, ma_e),                                # ~0.32s '吗' verbatim
        ("breath_tail_echo", int(6.62 * SR), int(7.30 * SR)),       # ~0.68s faint verbatim breath residue
    ]
    used_len = sum(e - s for _, s, e in slices_plan)
    rem = TARGET_LEN - used_len
    assert rem > 0, f"Plan exceeded 6.800s by {-rem} samples"
    # Fill remaining tail strictly from practice.wav quiet gap (2.70s.. and tail)
    # Ensure rem fits inside 2.68s..4.02s (1.34s available)
    tail_s = int(2.72 * SR)
    tail_e = tail_s + rem
    assert tail_e < int(4.02 * SR), f"Remaining {rem/SR:.3f}s too long for single quiet gap"
    slices_plan.append(("floor_tail", tail_s, tail_e))

    assert sum(e - s for _, s, e in slices_plan) == TARGET_LEN

    unknown_i16 = np.zeros(TARGET_LEN, dtype="<i2")
    splice_map = []
    cursor = 0
    ramp = 36  # 1.5 ms boundary de-click only; interior 100% bit-identical
    for label, s_idx, e_idx in slices_plan:
        seg = practice_i16[s_idx:e_idx].copy()
        n = len(seg)
        # Apply minimal 1.5ms edge micro-taper ONLY on non-floor or boundary clicks, preserving >97% interior verbatim
        if n > 2 * ramp:
            f = seg.astype(np.float64)
            f[:ramp] *= np.linspace(0.0, 1.0, ramp)
            f[-ramp:] *= np.linspace(1.0, 0.0, ramp)
            seg_out = np.round(f).astype("<i2")
        else:
            seg_out = seg
        unknown_i16[cursor:cursor + n] = seg_out

        # Verify interior exactness & normalized cross-correlation
        src_inner = practice_i16[s_idx + ramp:e_idx - ramp].astype(np.float64)
        dst_inner = unknown_i16[cursor + ramp:cursor + n - ramp].astype(np.float64)
        max_abs_diff = int(np.max(np.abs(src_inner - dst_inner))) if len(src_inner) else 0
        corr = float(
            np.dot(src_inner, dst_inner)
            / (np.linalg.norm(src_inner) * np.linalg.norm(dst_inner) + 1e-12)
        ) if len(src_inner) else 1.0

        splice_map.append({
            "label": label,
            "source_start_sample": int(s_idx),
            "source_end_sample": int(e_idx),
            "source_start_sec": round(s_idx / SR, 4),
            "source_end_sec": round(e_idx / SR, 4),
            "target_start_sample": int(cursor),
            "target_end_sample": int(cursor + n),
            "target_start_sec": round(cursor / SR, 4),
            "target_end_sec": round((cursor + n) / SR, 4),
            "duration_sec": round(n / SR, 4),
            "interior_max_abs_sample_diff": max_abs_diff,
            "interior_normalized_correlation": round(corr, 8),
        })
        cursor += n

    write_pcm16_wav(UNKNOWN_OUT, unknown_i16, SR)

    # 4. Run ffmpeg full decode verification on both runtime WAVs
    for wav_path in (PRACTICE_OUT, UNKNOWN_OUT):
        subprocess.run(["ffmpeg", "-v", "error", "-i", str(wav_path), "-f", "null", "-"], check=True)

    # 5. Build objective, non-spoiler subtitle cues matching exact runtime SHA-256
    practice_sha = sha256_file(PRACTICE_OUT)
    unknown_sha = sha256_file(UNKNOWN_OUT)

    practice_cues = [
        {"start": 0.55, "end": 2.65, "text": "麦克风插在这儿吗？"},
        {"start": 3.95, "end": 5.55, "text": "……应该能录上吧。"},
        {"start": 6.05, "end": 7.55, "text": "（轻咳、换气）"},
        {"start": 8.35, "end": 10.65, "text": "Good morning, everyone."},
        {"start": 10.65, "end": 15.20, "text": "Today I want to talk about how to make good use of our time."},
        {"start": 15.20, "end": 20.50, "text": "As senior high school students, we always feel very busy."},
        {"start": 20.50, "end": 28.60, "text": "Sometimes we spend too much time worrying about the future, instead of focusing on what we can do right now."},
        {"start": 28.60, "end": 34.40, "text": "If we make a simple plan every day, things will become much easier."},
        {"start": 34.40, "end": round(len(practice_i16) / SR, 2), "text": "Thank you for listening."},
    ]

    # Build unknown.wav cues directly from splice_map target timestamps (objective, no spoilers)
    by_label = {item["label"]: item for item in splice_map}
    unknown_cues = [
        {"start": 0.0, "end": round(by_label["syllable_zai"]["target_start_sec"], 2), "text": "（底噪）"},
        {"start": round(by_label["syllable_zai"]["target_start_sec"], 2), "end": round(by_label["syllable_zai"]["target_end_sec"] + 0.35, 2), "text": "在……"},
        {"start": round(by_label["cough_and_breath"]["target_start_sec"], 2), "end": round(by_label["cough_and_breath"]["target_end_sec"], 2), "text": "（轻咳、换气）"},
        {"start": round(by_label["syllable_ma"]["target_start_sec"], 2), "end": round(by_label["syllable_ma"]["target_end_sec"] + 0.35, 2), "text": "吗……"},
        {"start": round(by_label["breath_tail_echo"]["target_start_sec"], 2), "end": 6.8, "text": "（换气、底噪）"},
    ]

    # Re-align practice English cue boundaries with actual auto_segments where available
    if len(auto_segments) >= 6:
        en_segs = [s for s in auto_segments if s["start"] >= 7.8]
        if en_segs:
            practice_cues = [
                {"start": 0.55, "end": 2.65, "text": "麦克风插在这儿吗？"},
                {"start": 3.95, "end": 5.55, "text": "……应该能录上吧。"},
                {"start": 6.05, "end": 7.55, "text": "（轻咳、换气）"},
            ] + [
                {"start": s["start"], "end": s["end"], "text": s["text"]}
                for s in en_segs
            ]

    report = {
        "practice": {
            "path": "public/assets/chapters/ch01/audio/practice.wav",
            "master_path": "assets/source/voice/revision-3/ch1-practice-r5-master.wav",
            "sample_rate": SR,
            "channels": 1,
            "bits_per_sample": 16,
            "frames": int(len(practice_i16)),
            "duration_sec": round(len(practice_i16) / SR, 6),
            "bytes": PRACTICE_OUT.stat().st_size,
            "sha256": practice_sha,
            "peak_dbfs": round(peak_db(practice_i16 / 32768.0), 3),
            "rms_dbfs": round(rms_db(practice_i16 / 32768.0), 3),
            "clipped_samples": int(np.sum(np.abs(practice_i16) >= 32767)),
            "asr_forced_zh_first_8_5s": zh_first_text.strip(),
            "asr_forced_zh_words": zh_words,
            "asr_full_auto_lang": info_auto.language,
            "asr_full_auto_lang_prob": round(float(info_auto.language_probability), 4),
            "asr_full_auto_text": auto_text.strip(),
            "asr_full_auto_segments": auto_segments,
            "subtitles": {"sourceSha256": practice_sha, "cues": practice_cues},
        },
        "unknown": {
            "path": "public/assets/chapters/ch01/audio/unknown.wav",
            "sample_rate": SR,
            "channels": 1,
            "bits_per_sample": 16,
            "frames": int(len(unknown_i16)),
            "duration_sec": round(len(unknown_i16) / SR, 6),
            "bytes": UNKNOWN_OUT.stat().st_size,
            "sha256": unknown_sha,
            "peak_dbfs": round(peak_db(unknown_i16 / 32768.0), 3),
            "rms_dbfs": round(rms_db(unknown_i16 / 32768.0), 3),
            "clipped_samples": int(np.sum(np.abs(unknown_i16) >= 32767)),
            "all_slices_interior_exact_zero_diff": all(item["interior_max_abs_sample_diff"] == 0 for item in splice_map),
            "min_interior_correlation": min(item["interior_normalized_correlation"] for item in splice_map),
            "splice_map": splice_map,
            "subtitles": {"sourceSha256": unknown_sha, "cues": unknown_cues},
        },
        "sources": {
            "speech_zh": {"path": str(SRC_ZH.relative_to(ROOT)), "sha256": sha256_file(SRC_ZH)},
            "speech_en": {"path": str(SRC_EN.relative_to(ROOT)), "sha256": sha256_file(SRC_EN)},
            "cough": {"path": str(SRC_COUGH.relative_to(ROOT)), "sha256": sha256_file(SRC_COUGH), "license": "CC0-1.0", "sourceUrl": "https://bigsoundbank.com/toux-d-homme-s0488.html"},
            "breath": {"path": str(SRC_BREATH.relative_to(ROOT)), "sha256": sha256_file(SRC_BREATH), "license": "public-domain-author"},
            "floor": {"path": str(SRC_FLOOR.relative_to(ROOT)), "sha256": sha256_file(SRC_FLOOR), "license": "CC0-1.0"},
        },
    }
    (REV3 / "splice-map.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "practice_dur": report["practice"]["duration_sec"],
        "practice_sha": practice_sha,
        "practice_peak_dbfs": report["practice"]["peak_dbfs"],
        "practice_clipped": report["practice"]["clipped_samples"],
        "practice_zh": report["practice"]["asr_forced_zh_first_8_5s"],
        "practice_auto": report["practice"]["asr_full_auto_text"],
        "unknown_dur": report["unknown"]["duration_sec"],
        "unknown_sha": unknown_sha,
        "unknown_peak_dbfs": report["unknown"]["peak_dbfs"],
        "unknown_clipped": report["unknown"]["clipped_samples"],
        "all_exact": report["unknown"]["all_slices_interior_exact_zero_diff"],
        "min_corr": report["unknown"]["min_interior_correlation"],
        "splice_map": splice_map,
        "practice_cues": practice_cues,
        "unknown_cues": unknown_cues,
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

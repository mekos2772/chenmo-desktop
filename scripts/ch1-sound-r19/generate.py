"""Generate synthetic CH1 typing and chair details for r19.

All sounds are deterministic software synthesis. No recordings, devices, or
network sources are used. Run from any directory with Python 3:
    python3 scripts/ch1-sound-r19/generate.py
"""
from __future__ import annotations

import math
import random
import struct
import wave
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
ASSET_DIR = ROOT / "public/assets/chapters/ch01/sound19"
REPORT_DIR = ROOT / "artifacts/ch1-r19/sound"
RATE = 24_000
PCM_SCALE = 32767


def dbfs(value: float) -> str:
    return f"{20 * math.log10(value):.1f}" if value > 0 else "-inf"


def write_wav(path: Path, samples: list[float]) -> dict[str, float | int]:
    pcm = [max(-32768, min(32767, round(x * PCM_SCALE))) for x in samples]
    decoded = [x / PCM_SCALE for x in pcm]
    peak = max((abs(x) for x in decoded), default=0.0)
    rms = math.sqrt(sum(x * x for x in decoded) / max(1, len(decoded)))
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wav:
        wav.setparams((1, 2, RATE, len(pcm), "NONE", "not compressed"))
        wav.writeframes(struct.pack(f"<{len(pcm)}h", *pcm))
    return {"duration": len(samples) / RATE, "peak": peak, "rms": rms}


def normalized(samples: list[float], target_peak: float) -> list[float]:
    peak = max((abs(x) for x in samples), default=0.0)
    if peak == 0:
        return samples
    gain = target_peak / peak
    return [x * gain for x in samples]


KEYS = [
    {
        "name": "keycap_01",
        "seed": 1901,
        "duration": 0.155,
        "body": [(760, 48, 0.19), (1540, 73, 0.115), (2860, 128, 0.055)],
        "noise": 0.27,
        "rebound": None,
    },
    {
        "name": "keycap_02",
        "seed": 1902,
        "duration": 0.148,
        "body": [(890, 55, 0.17), (1910, 82, 0.13), (3520, 150, 0.075)],
        "noise": 0.32,
        "rebound": None,
    },
    {
        "name": "keycap_03",
        "seed": 1903,
        "duration": 0.177,
        "body": [(690, 43, 0.20), (1430, 68, 0.13), (2640, 118, 0.06)],
        "noise": 0.24,
        "rebound": (0.024, 0.22),
    },
]


def key_tap(spec: dict) -> list[float]:
    rng = random.Random(spec["seed"])
    count = round(RATE * spec["duration"])
    samples: list[float] = []
    rebound = spec["rebound"]
    for i in range(count):
        t = i / RATE
        y = 0.0
        for start, level in ((0.0, 1.0), rebound or (0.0, 0.0)):
            s = t - start
            if s < 0:
                continue
            attack = min(1.0, s / 0.00025)
            click = rng.uniform(-1.0, 1.0) * spec["noise"] * math.exp(-s * 390)
            body = sum(weight * math.sin(2 * math.pi * hz * s) * math.exp(-s * decay)
                       for hz, decay, weight in spec["body"])
            y += level * attack * (click + body)
        samples.append(y)
    return normalized(samples, 0.40)  # -8.0 dBFS nominal peak


def mic_return(dry: list[float], seed: int) -> list[float]:
    """A restrained computer-mic coloration, derived from the synthetic tap."""
    rng = random.Random(seed + 7000)
    # A simple first-order high-pass and low-pass approximates a narrow mic path.
    hp_alpha = 1 - math.exp(-2 * math.pi * 260 / RATE)
    lp_alpha = 1 - math.exp(-2 * math.pi * 4_200 / RATE)
    low_hp = 0.0
    low_lp = 0.0
    colored: list[float] = []
    for x in dry:
        low_hp += hp_alpha * (x - low_hp)
        high_passed = x - low_hp
        low_lp += lp_alpha * (high_passed - low_lp)
        colored.append(math.tanh(low_lp * 2.3) / 2.3)

    # A faint short reflection and low-level mic hiss suggest a computer mic
    # return without making it sound like a second, independent recording.
    delay = round(0.014 * RATE)
    reflected = colored.copy()
    for i in range(delay, len(reflected)):
        reflected[i] += colored[i - delay] * 0.10
    hiss = 10 ** (-47 / 20)
    reflected = [x + rng.uniform(-hiss, hiss) for x in reflected]
    return normalized(reflected, 0.22)  # -13.2 dBFS nominal peak


def chair_sleeve() -> list[float]:
    rng = random.Random(1919)
    duration = 0.38
    count = round(RATE * duration)
    white = [rng.uniform(-1, 1) for _ in range(count)]
    # Smooth fabric rub noise into a low, soft swish with two small pressure
    # changes. The output is intentionally far below a hard chair scrape.
    smooth: list[float] = []
    state = 0.0
    alpha = 1 - math.exp(-2 * math.pi * 1900 / RATE)
    for x in white:
        state += alpha * (x - state)
        smooth.append(state)
    samples = []
    for i, x in enumerate(smooth):
        t = i / RATE
        env = (math.exp(-((t - 0.11) / 0.085) ** 2)
               + 0.52 * math.exp(-((t - 0.255) / 0.075) ** 2))
        soft_body = 0.10 * math.sin(2 * math.pi * 170 * t) * env
        samples.append((0.58 * x + soft_body) * env)
    return normalized(samples, 10 ** (-17 / 20))


def main() -> None:
    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    metrics: dict[str, dict[str, float | int]] = {}
    for spec in KEYS:
        dry = key_tap(spec)
        dry_name = f"{spec['name']}.wav"
        mic_name = f"{spec['name']}_mic_return.wav"
        metrics[dry_name] = write_wav(ASSET_DIR / dry_name, dry)
        metrics[mic_name] = write_wav(ASSET_DIR / mic_name, mic_return(dry, spec["seed"]))
    metrics["chair_sleeve_rustle.wav"] = write_wav(
        ASSET_DIR / "chair_sleeve_rustle.wav", chair_sleeve()
    )

    rows = []
    for name, m in metrics.items():
        rows.append(
            f"| `{name}` | {RATE} Hz, mono, PCM 16-bit | {m['duration']:.3f} s | "
            f"{dbfs(float(m['peak']))} dBFS | {dbfs(float(m['rms']))} dBFS |"
        )
    report = "\n".join([
        "# CH1 r19 synthetic sound details",
        "",
        "## Provenance",
        "Generated locally by `scripts/ch1-sound-r19/generate.py` using Python's standard library. "
        "The three keycap taps are deterministic synthesized plastic/noise transients with small "
        "pitch and rebound differences. Each `_mic_return` file is derived from its matching "
        "synthetic tap with a 260 Hz high-pass, 4.2 kHz low-pass, mild saturation, a 14 ms "
        "reflection, and faint synthetic hiss. The chair file is synthesized cloth/furniture "
        "friction. No human recordings, host audio devices, or network sources were used.",
        "",
        "## Files and measured levels",
        "",
        "| File | Format | Duration | Peak | Whole-file RMS |",
        "|---|---|---:|---:|---:|",
        *rows,
        "",
        "## Mix guidance",
        "The existing `keyboard-mouse.wav` measures peak -27.7 dBFS and whole-file RMS "
        "-45.6 dBFS; `soundscape.ts` plays it at volume 0.5, about -33.7 / -51.6 dBFS "
        "after that scalar. `pc-fan.wav` measures -20.5 / -31.8 dBFS; `breath.wav` measures "
        "-19.9 / -33.2 dBFS. `soundscape.ts` lists cicadas / TV / fan source RMS values "
        "-25.4 / -28.9 / -31.8 dBFS, with mood track gains from 0.025 to 0.34.",
        "",
        "Suggested starting AudioEngine volume: dry keycaps 0.06–0.10 on the UI bus; mic-return "
        "versions 0.08–0.15 on a quiet remote/voice-like bus; chair rustle 0.10–0.16. These are "
        "starting points from waveform levels, not verified in-game listening values. Begin at "
        "the low end, then adjust in context. The keycap files peak at -8 dBFS and mic returns "
        "at -13.2 dBFS by construction; use just one version for a single key event.",
        "",
        "All WAVs are short mono 24 kHz / 16-bit PCM, matching the existing CH1 `bump.wav` "
        "format. This report records measured digital peak and whole-file RMS; no subjective "
        "headphone or speaker audition was performed.",
        "",
    ])
    (REPORT_DIR / "README.md").write_text(report, encoding="utf-8")
    print(f"Generated {len(metrics)} WAV files under {ASSET_DIR}")
    print(f"Wrote provenance and mix notes to {REPORT_DIR / 'README.md'}")
    for name, m in metrics.items():
        print(f"{name}: {m['duration']:.3f}s peak {dbfs(float(m['peak']))} dBFS "
              f"RMS {dbfs(float(m['rms']))} dBFS")


if __name__ == "__main__":
    main()

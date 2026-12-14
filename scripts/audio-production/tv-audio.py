#!/usr/bin/env python3
"""Build CH1 distant-tv.wav candidate from retained, licensed BBC Radio 4 FLAC; never overwrite."""
from pathlib import Path
import array
import hashlib
import json
import math
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
SOURCE_DIR = ROOT / 'assets/source/audio/tv'
RUNTIME_DIR = ROOT / 'public/assets/chapters/ch01/audio'
REPORT = SOURCE_DIR / 'technical-report.json'
RATE = 44100


def command(args):
    return subprocess.run(args, check=True, capture_output=True).stdout


def probe(path):
    return json.loads(command([
        'ffprobe', '-v', 'error', '-select_streams', 'a:0',
        '-show_entries', 'stream=codec_name,sample_rate,channels,bits_per_sample,bits_per_raw_sample,duration:format=duration,size,bit_rate',
        '-of', 'json', str(path),
    ]))


def volumedetect(path):
    proc = subprocess.run(
        ['ffmpeg', '-v', 'info', '-nostdin', '-i', str(path), '-af', 'volumedetect', '-f', 'null', '-'],
        check=True, capture_output=True, text=True,
    )
    out = {}
    for line in proc.stderr.splitlines():
        if 'mean_volume:' in line:
            out['mean_volume'] = line.split('mean_volume:', 1)[1].strip()
        elif 'max_volume:' in line:
            out['max_volume'] = line.split('max_volume:', 1)[1].strip()
    return out


def metrics(path):
    data = command([
        'ffmpeg', '-v', 'error', '-nostdin', '-i', str(path),
        '-map', '0:a:0', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', 'pipe:1',
    ])
    pcm = array.array('f')
    pcm.frombytes(data)
    if sys.byteorder != 'little':
        pcm.byteswap()
    peak = max(abs(v) for v in pcm)
    rms = math.sqrt(sum(v * v for v in pcm) / len(pcm))
    sec_rms = []
    sec_peak = []
    for s in range(len(pcm) // RATE):
        seg = pcm[s * RATE:(s + 1) * RATE]
        sp = max(abs(v) for v in seg)
        sr = math.sqrt(sum(v * v for v in seg) / len(seg))
        sec_peak.append(20 * math.log10(sp) if sp else -120.0)
        sec_rms.append(20 * math.log10(sr) if sr else -120.0)

    def band_rms_db(bf):
        d = subprocess.run(
            ['ffmpeg', '-v', 'error', '-nostdin', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', 'pipe:0',
             '-af', bf, '-f', 'f32le', 'pipe:1'],
            input=data, check=True, capture_output=True,
        ).stdout
        a = array.array('f')
        a.frombytes(d)
        if sys.byteorder != 'little':
            a.byteswap()
        r = math.sqrt(sum(v * v for v in a) / len(a))
        return 20 * math.log10(r) if r else None

    return {
        'path': path.relative_to(ROOT).as_posix(),
        'bytes': path.stat().st_size,
        'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
        'sha1': hashlib.sha1(path.read_bytes()).hexdigest(),
        'probe': probe(path),
        'volumedetect': volumedetect(path),
        'decoded_frames_mono_44100': len(pcm),
        'duration_seconds': len(pcm) / RATE,
        'sample_peak_linear': peak,
        'sample_peak_dbfs': 20 * math.log10(peak) if peak else None,
        'rms_linear': rms,
        'rms_dbfs': 20 * math.log10(rms) if rms else None,
        'one_second_rms_min_dbfs': min(sec_rms),
        'one_second_rms_max_dbfs': max(sec_rms),
        'one_second_peak_max_dbfs': max(sec_peak),
        'clipped_sample_count': sum(abs(v) >= 1.0 for v in pcm),
        'dc_mean': sum(pcm) / len(pcm),
        'first_sample': pcm[0],
        'last_sample': pcm[-1],
        'loop_endpoint_step_linear': abs(pcm[0] - pcm[-1]),
        'max_adjacent_step_linear': max(abs(pcm[i] - pcm[i - 1]) for i in range(1, len(pcm))),
        'band_rms_dbfs': {
            'below_180hz': band_rms_db('lowpass=f=180:p=2'),
            'body_200_1000hz': band_rms_db('highpass=f=200:p=2,lowpass=f=1000:p=2'),
            'presence_1200_3500hz': band_rms_db('highpass=f=1200:p=2,lowpass=f=3500:p=2'),
            'above_3500hz': band_rms_db('highpass=f=3500:p=2'),
        },
    }


def main():
    assert shutil.which('ffmpeg') and shutil.which('ffprobe')
    src = SOURCE_DIR / 'prof-monica-grady-bbc-radio4-the-life-scientific-b01n9z0l.flac'
    target = RUNTIME_DIR / 'distant-tv.wav'
    for path in [src, target, REPORT]:
        assert path.resolve().is_relative_to(ROOT), 'Project-only file boundary'
    for path in [target, REPORT]:
        if path.exists():
            raise FileExistsError('Refusing to overwrite: ' + str(path))

    expected_sha256 = '5fe8d0fa1a747e480ee9eec7eb79f4627578495f32663b4859d92143a1e26eb0'
    assert hashlib.sha256(src.read_bytes()).hexdigest() == expected_sha256, 'Source checksum mismatch'

    # Trim 0.2s .. 34.0s (33.8s = 1,490,580 frames at 44100 Hz); 1.6s tail->head qsin crossfade => 32.2s output.
    start_sample = 8820
    end_sample = 1499400
    trimmed_frames = end_sample - start_sample  # 1490580
    overlap = 70560  # 1.6 seconds
    tail_start = trimmed_frames - overlap  # 1420020

    filters = (
        f'[0:a:0]aresample={RATE},aformat=sample_rates={RATE}:channel_layouts=mono,'
        f'atrim=start_sample={start_sample}:end_sample={end_sample},asetpts=PTS-STARTPTS,'
        'highpass=f=200:p=2,lowpass=f=1000:p=2,'
        'aecho=0.85:0.75:23|41:0.16|0.09,'
        'lowpass=f=1050:p=2,'
        'acompressor=threshold=-28dB:ratio=2.5:attack=15:release=180:makeup=1,'
        'volume=+2.0dB,asplit=3[b][t][h];'
        f'[b]atrim=start_sample={overlap}:end_sample={tail_start},asetpts=PTS-STARTPTS[body];'
        f'[t]atrim=start_sample={tail_start}:end_sample={trimmed_frames},asetpts=PTS-STARTPTS[tail];'
        f'[h]atrim=start_sample=0:end_sample={overlap},asetpts=PTS-STARTPTS[head];'
        f'[tail][head]acrossfade=ns={overlap}:c1=qsin:c2=qsin[wrap];'
        '[body][wrap]concat=n=2:v=0:a=1[out]'
    )
    tv_args = [
        'ffmpeg', '-v', 'error', '-nostdin', '-n', '-i', str(src),
        '-filter_complex', filters, '-map', '[out]', '-map_metadata', '-1',
        '-ar', str(RATE), '-ac', '1', '-c:a', 'pcm_s16le', '-fflags', '+bitexact',
        str(target),
    ]
    command(tv_args)

    src_metrics = metrics(src)
    out_metrics = metrics(target)
    stream = out_metrics['probe']['streams'][0]
    assert stream['codec_name'] == 'pcm_s16le'
    assert stream['sample_rate'] == '44100'
    assert stream['channels'] == 1
    assert stream['bits_per_sample'] == 16
    assert out_metrics['clipped_sample_count'] == 0
    assert -18.0 <= out_metrics['sample_peak_dbfs'] <= -12.0, f"Peak out of range: {out_metrics['sample_peak_dbfs']}"
    assert 20.0 <= out_metrics['duration_seconds'] <= 45.0

    report = {
        'generated_on': '2026-12-11',
        'validation': 'Decode, spectral band, loop continuity, and technical amplitude checks only; no human listening or final creative acceptance.',
        'ffmpeg_version': command(['ffmpeg', '-version']).decode().splitlines()[0],
        'source': src_metrics,
        'runtime': out_metrics,
        'processing': {
            'trim_start_seconds': 0.2,
            'trim_end_seconds': 34.0,
            'trimmed_frames': trimmed_frames,
            'crossfade_frames': overlap,
            'crossfade_seconds': overlap / RATE,
            'crossfade_curve': 'qsin (equal-power quarter-sine tail/head overlap)',
            'highpass_hz': 200,
            'lowpass_stage1_hz': 1000,
            'room_echo': 'aecho=0.85:0.75:23|41:0.16|0.09',
            'lowpass_stage2_hz': 1050,
            'compressor': 'threshold=-28dB:ratio=2.5:attack=15:release=180:makeup=1',
            'post_filter_gain_db': 2.0,
        },
        'ffmpeg_command': tv_args,
    }
    with REPORT.open('x', encoding='utf-8') as stream_out:
        json.dump(report, stream_out, ensure_ascii=False, indent=2)
        stream_out.write('\n')
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()

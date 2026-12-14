#!/usr/bin/env python3
"""Build CH1 room candidates from retained, licensed source files; never overwrite."""
from pathlib import Path
import array
import hashlib
import json
import math
import shutil
import subprocess
import sys
import wave

ROOT = Path(__file__).resolve().parents[2]
SOURCE_DIR = ROOT / 'assets/source/audio/room'
RUNTIME_DIR = ROOT / 'public/assets/chapters/ch01/audio'
REPORT = SOURCE_DIR / 'technical-report.json'
RATE = 44100

def command(args):
    return subprocess.run(args, check=True, capture_output=True).stdout

def probe(path):
    return json.loads(command(['ffprobe', '-v', 'error', '-select_streams', 'a:0',
        '-show_entries', 'stream=codec_name,sample_rate,channels,bits_per_sample,duration:format=duration,size',
        '-of', 'json', str(path)]))

def metrics(path):
    data = command(['ffmpeg', '-v', 'error', '-nostdin', '-i', str(path),
        '-map', '0:a:0', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', 'pipe:1'])
    pcm = array.array('f')
    pcm.frombytes(data)
    if sys.byteorder != 'little':
        pcm.byteswap()
    peak = max(abs(v) for v in pcm)
    rms = math.sqrt(sum(v*v for v in pcm) / len(pcm))
    return {
        'path': path.relative_to(ROOT).as_posix(),
        'bytes': path.stat().st_size,
        'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
        'sha1': hashlib.sha1(path.read_bytes()).hexdigest(),
        'probe': probe(path),
        'decoded_frames_mono_44100': len(pcm),
        'duration_seconds': len(pcm) / RATE,
        'sample_peak_linear': peak,
        'sample_peak_dbfs': 20*math.log10(peak) if peak else None,
        'rms_linear': rms,
        'rms_dbfs': 20*math.log10(rms) if rms else None,
        'clipped_sample_count': sum(abs(v) >= 1.0 for v in pcm),
        'dc_mean': sum(pcm)/len(pcm),
        'first_sample': pcm[0],
        'last_sample': pcm[-1],
        'loop_endpoint_step_linear': abs(pcm[0]-pcm[-1]),
        'max_adjacent_step_linear': max(abs(pcm[i]-pcm[i-1]) for i in range(1,len(pcm))),
    }

def main():
    assert shutil.which('ffmpeg') and shutil.which('ffprobe')
    fan = SOURCE_DIR / 'computer-2-ventilation-joseph-sardin-0126.wav'
    keys = SOURCE_DIR / 'computer-keyboard-russiandoll.ogg'
    targets = [RUNTIME_DIR / 'pc-fan.wav', RUNTIME_DIR / 'keyboard-mouse.wav', REPORT]
    for path in [fan, keys] + targets:
        assert path.resolve().is_relative_to(ROOT), 'Project-only file boundary'
    for path in targets:
        if path.exists():
            raise FileExistsError('Refusing to overwrite: ' + str(path))
    expected = {fan: 'b65f8bc701b0f9115bb5fa1aa86d1b648e8d8e59c7792ec29aebec5b5c2988d2',
                keys: 'e7f0bbad87e89a557c87ed4e40b667c4d5b124a0379746b576ab85226b959219'}
    for path, digest in expected.items():
        assert hashlib.sha256(path.read_bytes()).hexdigest() == digest, 'Source checksum mismatch'
    with wave.open(str(fan), 'rb') as audio:
        frames = audio.getnframes()
        assert audio.getframerate() == RATE and audio.getnchannels() == 1
    overlap = 17640  # 0.4 seconds. Tail -> head transition, both real recorded samples.
    tail_start = frames - overlap
    filters = (
        '[0:a:0]aformat=sample_rates=44100:channel_layouts=mono,lowpass=f=3200:p=2,volume=-15dB,asplit=3[b][t][h];'
        f'[b]atrim=start_sample={overlap}:end_sample={tail_start},asetpts=PTS-STARTPTS[body];'
        f'[t]atrim=start_sample={tail_start}:end_sample={frames},asetpts=PTS-STARTPTS[tail];'
        f'[h]atrim=start_sample=0:end_sample={overlap},asetpts=PTS-STARTPTS[head];'
        '[tail][head]acrossfade=ns=17640:c1=tri:c2=tri[wrap];'
        '[body][wrap]concat=n=2:v=0:a=1[out]'
    )
    fan_args = ['ffmpeg', '-v', 'error', '-nostdin', '-n', '-i', str(fan),
        '-filter_complex', filters, '-map', '[out]', '-map_metadata', '-1',
        '-ar', str(RATE), '-ac', '1', '-c:a', 'pcm_s16le', '-fflags', '+bitexact', str(targets[0])]
    key_filter = ('atrim=start_sample=88200:end_sample=158760,asetpts=PTS-STARTPTS,'
        'lowpass=f=4500:p=2,volume=-9dB,afade=t=in:st=0:d=0.025,afade=t=out:st=1.52:d=0.08')
    key_args = ['ffmpeg', '-v', 'error', '-nostdin', '-n', '-i', str(keys),
        '-map', '0:a:0', '-af', key_filter, '-map_metadata', '-1',
        '-ar', str(RATE), '-ac', '1', '-c:a', 'pcm_s16le', '-fflags', '+bitexact', str(targets[1])]
    for args in [fan_args, key_args]:
        command(args)
    output_metrics = [metrics(path) for path in targets[:2]]
    for result in output_metrics:
        stream = result['probe']['streams'][0]
        assert stream['codec_name'] == 'pcm_s16le' and stream['sample_rate'] == '44100' and stream['channels'] == 1
        assert result['clipped_sample_count'] == 0 and result['sample_peak_dbfs'] < -18
    report = {
        'generated_on': '2026-12-11',
        'validation': 'Decode and technical amplitude checks only; no human listening or final creative acceptance.',
        'ffmpeg_version': command(['ffmpeg', '-version']).decode().splitlines()[0],
        'sources': [metrics(fan), metrics(keys)],
        'runtime': output_metrics,
        'processing': {
            'pc_fan': {'source_frames': frames, 'crossfade_frames': overlap, 'gain_db': -15, 'lowpass_hz': 3200, 'curve': 'linear tail/head overlap'},
            'keyboard_mouse': {'source_start_seconds': 2.0, 'source_end_seconds': 3.6, 'gain_db': -9, 'lowpass_hz': 4500, 'fade_in_seconds': 0.025, 'fade_out_seconds': 0.08, 'contains_mouse': False}
        },
        'ffmpeg_commands': [fan_args, key_args]
    }
    with REPORT.open('x', encoding='utf-8') as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2)
        stream.write('\n')
    print(json.dumps({'sources': report['sources'], 'runtime': output_metrics}, ensure_ascii=False, indent=2))

if __name__ == '__main__':
    main()

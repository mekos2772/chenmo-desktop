"""Quiet contact of a light plastic webcam mount with a CRT shell, at 24 kHz."""
from pathlib import Path
from math import exp, sin, pi, tanh
from random import Random
import struct
import wave

root = Path(__file__).resolve().parents[2]
target = root / 'public/assets/chapters/ch01/camera/bump.wav'
rate = 24000
rng = Random(60608)
data = []
noise = low = 0
for i in range(int(rate * .46)):
    t = i / rate
    noise = 0.45 * noise + rng.uniform(-1, 1)
    low = 0.92 * low + 0.08 * noise
    y = 0
    for start, level in [(0, 1), (.041, .34), (.092, .17), (.138, .06)]:
        s = t - start
        if s < 0:
            continue
        hit = .48 * noise * exp(-s * 136) + low * 1.1 * exp(-s * 19)
        for hz, decay, weight in [(91, 20, .32), (178, 33, .27), (505, 74, .2), (913, 116, .14)]:
            hit += weight * sin(2*pi*hz*s) * exp(-s*decay)
        y += hit * level
    data.append(int(12800 * tanh(y * 1.8) * min(1, t/.001, (.46-t)/.012)))
with wave.open(str(target), 'wb') as wav:
    wav.setparams((1, 2, rate, len(data), 'NONE', 'not compressed'))
    wav.writeframes(struct.pack(f'<{len(data)}h', *data))

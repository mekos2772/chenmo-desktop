import { encodePcm16Wav, resampleAtSpeed, reversePcm } from '../engine/audioEngine';
import type { PcmClip } from '../engine/audioEngine';

export type RecorderEffect = 'slow' | 'fast' | 'reverse' | 'trim-start' | 'trim-end';
export interface WaveformPeak { min: number; max: number; }

export async function readAudioBlob(source: Blob | string, signal?: AbortSignal): Promise<Blob> {
  signal?.throwIfAborted();
  if (typeof source !== 'string') return source;
  const response = await fetch(source, { signal });
  if (!response.ok) throw new Error('Audio source is unavailable');
  return response.blob();
}

export async function decodeAudioSource(source: Blob | string, signal?: AbortSignal): Promise<PcmClip> {
  const bytes = await (await readAudioBlob(source, signal)).arrayBuffer();
  signal?.throwIfAborted();
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(bytes);
    signal?.throwIfAborted();
    return {
      channels: Array.from({ length: decoded.numberOfChannels }, (_, channel) =>
        new Float32Array(decoded.getChannelData(channel))),
      sampleRate: decoded.sampleRate,
    };
  } finally {
    await context.close();
  }
}

export async function applyRecorderEffect(source: Blob | string, effect: RecorderEffect, signal?: AbortSignal, cursor = 0): Promise<Blob> {
  const decoded = await decodeAudioSource(source, signal);
  signal?.throwIfAborted();
  const cut = Math.round(cursor * decoded.sampleRate);
  const channels = decoded.channels.map(channel => {
    if (effect === 'trim-start' || effect === 'trim-end') {
      if (cut <= 0 || cut >= channel.length) throw new RangeError('剪切点必须在录音范围内。');
      return effect === 'trim-start' ? channel.slice(cut) : channel.slice(0,cut);
    }
    return effect === 'reverse' ? reversePcm(channel) : resampleAtSpeed(channel, effect === 'slow' ? 0.5 : 2);
  });
  return new Blob([encodePcm16Wav({ channels, sampleRate: decoded.sampleRate })], { type: 'audio/wav' });
}

// Keep both extrema across channels: averaging stereo would hide opposite-phase audio.
export function createWaveformPeaks(channels: readonly Float32Array[], columns = 512): WaveformPeak[] {
  if (!Number.isInteger(columns) || columns < 1) throw new RangeError('columns must be a positive integer');
  const frames = channels[0]?.length ?? 0;
  const count = Math.min(frames, columns);
  return Array.from({ length: count }, (_, column) => {
    const start = Math.floor(column * frames / count);
    const end = Math.floor((column + 1) * frames / count);
    let min = Infinity;
    let max = -Infinity;
    for (const channel of channels) {
      for (let frame = start; frame < end; frame++) {
        min = Math.min(min, channel[frame]);
        max = Math.max(max, channel[frame]);
      }
    }
    return { min: Math.max(-1, min), max: Math.min(1, max) };
  });
}

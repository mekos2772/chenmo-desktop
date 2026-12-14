import { afterEach, describe, expect, it, vi } from 'vitest';
import { encodePcm16Wav } from '../engine/audioEngine';
import { applyRecorderEffect, createWaveformPeaks, decodeAudioSource, readAudioBlob } from './audioWaveform';

function readWav(bytes: ArrayBuffer) {
  const view = new DataView(bytes);
  const numberOfChannels = view.getUint16(22, true);
  const sampleRate = view.getUint32(24, true);
  const frames = view.getUint32(40, true) / (2 * numberOfChannels);
  const channels = Array.from({ length: numberOfChannels }, (_, channel) => Float32Array.from(
    { length: frames }, (_, frame) => view.getInt16(44 + (frame * numberOfChannels + channel) * 2, true) / 32768,
  ));
  return { numberOfChannels, sampleRate, getChannelData: (channel: number) => channels[channel] };
}

function mockAudioContext(decode = async (bytes: ArrayBuffer) => readWav(bytes)) {
  const close = vi.fn(async () => undefined);
  const decodeAudioData = vi.fn(decode);
  const Context = vi.fn(function () { return { close, decodeAudioData }; });
  vi.stubGlobal('AudioContext', Context);
  return { close, decodeAudioData, Context };
}

async function duration(blob: Blob) {
  const view = new DataView(await blob.arrayBuffer());
  return view.getUint32(40, true) / view.getUint32(28, true);
}

function sourceWav() {
  const samples = new Float32Array(8000);
  samples.set([0.25, -0.5, 1]);
  return new Blob([encodePcm16Wav({ channels: [samples], sampleRate: 8000 })], { type: 'audio/wav' });
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('recorder audio editing', () => {
  it('cuts real PCM at the playhead, rejects empty clips and never changes the source',async()=>{
    mockAudioContext();
    const input=sourceWav();
    const first=await applyRecorderEffect(input,'trim-end',undefined,.375);
    const last=await applyRecorderEffect(input,'trim-start',undefined,.375);
    expect(await duration(first)).toBe(.375);expect(await duration(last)).toBe(.625);
    expect(readWav(await first.arrayBuffer()).getChannelData(0)[0]).toBeCloseTo(.25,3);
    expect(readWav(await last.arrayBuffer()).getChannelData(0)[0]).toBe(0);
    await expect(applyRecorderEffect(input,'trim-end',undefined,0)).rejects.toThrow();
    expect(await duration(input)).toBe(1);
  });
  it('decodes each current Blob so half-speed edits accumulate 1 → 2 → 4 seconds', async () => {
    const context = mockAudioContext();
    const fetchSource = vi.fn(async () => new Response(sourceWav()));
    vi.stubGlobal('fetch', fetchSource);
    const slowed = await applyRecorderEffect('/source.wav', 'slow');
    const slowedAgain = await applyRecorderEffect(slowed, 'slow');
    const spedUp = await applyRecorderEffect(slowedAgain, 'fast');
    expect(await duration(slowed)).toBe(2);
    expect(await duration(slowedAgain)).toBe(4);
    expect(await duration(spedUp)).toBe(2);
    expect(fetchSource).toHaveBeenCalledTimes(1);
    expect(context.close).toHaveBeenCalledTimes(3);
  });

  it('uses a restored edited Blob without fetching an original source and reverses its PCM', async () => {
    mockAudioContext();
    const fetchSource = vi.fn();
    vi.stubGlobal('fetch', fetchSource);
    const restored = new Blob([encodePcm16Wav({ channels: [new Float32Array([0.25, -0.5, 0.75])], sampleRate: 8000 })]);
    const result = await applyRecorderEffect(restored, 'reverse');
    const decoded = readWav(await result.arrayBuffer());
    const samples = decoded.getChannelData(0);
    expect(samples[0]).toBeCloseTo(0.75, 3);
    expect(samples[1]).toBeCloseTo(-0.5, 3);
    expect(samples[2]).toBeCloseTo(0.25, 3);
    expect(fetchSource).not.toHaveBeenCalled();
  });

  it('reads an unedited source for Save As without re-encoding its bytes', async () => {
    const original = sourceWav();
    const context = mockAudioContext();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(original)));
    const saved = await readAudioBlob('/source.wav');
    expect(new Uint8Array(await saved.arrayBuffer())).toEqual(new Uint8Array(await original.arrayBuffer()));
    expect(await readAudioBlob(original)).toBe(original);
    expect(context.Context).not.toHaveBeenCalled();
  });

  it('closes its AudioContext when decoding fails', async () => {
    const context = mockAudioContext(async () => { throw new Error('unreadable'); });
    await expect(decodeAudioSource(sourceWav())).rejects.toThrow('unreadable');
    expect(context.close).toHaveBeenCalledTimes(1);
  });

  it('closes and discards a decode cancelled while it was running', async () => {
    const request = new AbortController();
    const context = mockAudioContext(async bytes => {
      request.abort();
      return readWav(bytes);
    });
    await expect(decodeAudioSource(sourceWav(), request.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(context.close).toHaveBeenCalledTimes(1);
  });

  it('rejects missing sources without inventing PCM or creating an AudioContext', async () => {
    const context = mockAudioContext();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 404 })));
    await expect(decodeAudioSource('/missing.wav')).rejects.toThrow('unavailable');
    expect(context.Context).not.toHaveBeenCalled();
  });
});

describe('PCM waveform peaks', () => {
  it('keeps every bin boundary and both extrema from opposite-phase stereo channels', () => {
    const left = new Float32Array([0.25, -0.5, 0.75, 0, -1]);
    const right = new Float32Array([-0.25, 0.5, -0.75, 0, 1]);
    expect(createWaveformPeaks([left, right], 2)).toEqual([
      { min: -0.5, max: 0.5 },
      { min: -1, max: 1 },
    ]);
  });

  it('returns no waveform without PCM and does not pad short clips with invented samples', () => {
    expect(createWaveformPeaks([])).toEqual([]);
    expect(createWaveformPeaks([new Float32Array()])).toEqual([]);
    expect(createWaveformPeaks([new Float32Array([-0.5, 0.25])], 512)).toEqual([
      { min: -0.5, max: -0.5 },
      { min: 0.25, max: 0.25 },
    ]);
  });
});

import { useCallback, useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { audioEngine } from '../engine/audioEngine';
import type { AudioBusName } from '../engine/audioEngine';

interface MediaBinding {
  element: HTMLAudioElement;
  request: AbortController;
  ready: Promise<(() => void) | null>;
  playRequest: number;
  failed: boolean;
}

export function useMediaAudio(ref: RefObject<HTMLAudioElement | null>, src: string | undefined, bus: AudioBusName, onError: () => void) {
  const active = useRef<MediaBinding | null>(null);
  const error = useRef(onError);
  error.current = onError;

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !src) return;
    // Cleanup also removes src; restore it during StrictMode's effect replay.
    if (element.getAttribute('src') !== src) element.src = src;
    const request = new AbortController();
    const binding: MediaBinding = {
      element, request, playRequest: 0, failed: false,
      ready: audioEngine.bindMediaElement(element, bus, {
        signal: request.signal,
        onError: () => error.current(),
      }).catch(() => {
        binding.failed = true;
        if (!request.signal.aborted) error.current();
        return null;
      }),
    };
    active.current = binding;
    return () => {
      if (active.current === binding) active.current = null;
      request.abort();
      audioEngine.pauseMediaElement(element);
      element.removeAttribute('src');
      element.load();
    };
  }, [ref, src, bus]);

  const play = useCallback(async () => {
    const binding = active.current;
    if (!binding) return false;
    const request = ++binding.playRequest;
    const current = () => active.current === binding && !binding.request.signal.aborted && request === binding.playRequest;
    try {
      // Start in the click's user gesture; suspension or stopBus also cancels the preparation.
      const played = await audioEngine.playMediaElement(binding.element, { bus, ready: binding.ready, isCurrent: current });
      if (!played && current() && binding.failed) error.current();
      return played && current();
    } catch {
      if (current()) error.current();
      return false;
    }
  }, [bus]);

  const pause = useCallback(() => {
    const binding = active.current;
    if (!binding) return;
    binding.playRequest++;
    audioEngine.pauseMediaElement(binding.element);
  }, []);

  return { play, pause };
}

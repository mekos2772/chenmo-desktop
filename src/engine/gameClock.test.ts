import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STORY_START_MS,
  GameClock,
  type ClockDriver,
  type PageVisibilitySource,
} from './gameClock';

class ManualDriver implements ClockDriver {
  private currentMs = 0;
  private nextId = 1;
  private readonly timers = new Map<number, { dueAtMs: number; callback: () => void }>();

  now(): number {
    return this.currentMs;
  }

  setTimeout(callback: () => void, delayMs: number): unknown {
    const id = this.nextId++;
    this.timers.set(id, { dueAtMs: this.currentMs + delayMs, callback });
    return id;
  }

  clearTimeout(handle: unknown): void {
    this.timers.delete(handle as number);
  }

  advanceBy(deltaMs: number): void {
    const targetMs = this.currentMs + deltaMs;
    for (;;) {
      const next = [...this.timers.entries()]
        .filter(([, timer]) => timer.dueAtMs <= targetMs)
        .sort((left, right) => left[1].dueAtMs - right[1].dueAtMs || left[0] - right[0])[0];
      if (!next) break;
      this.currentMs = next[1].dueAtMs;
      this.timers.delete(next[0]);
      next[1].callback();
    }
    this.currentMs = targetMs;
  }
}

class ManualVisibility implements PageVisibilitySource {
  private visible = true;
  private readonly listeners = new Set<(visible: boolean) => void>();

  isVisible(): boolean {
    return this.visible;
  }

  subscribe(listener: (visible: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    for (const listener of [...this.listeners]) listener(visible);
  }
}

describe('GameClock', () => {
  it('freezes across pause and hidden periods, then resumes without catch-up', () => {
    const driver = new ManualDriver();
    const visibility = new ManualVisibility();
    const clock = new GameClock({ driver, visibility });
    const fired: number[] = [];
    clock.schedule(1_000, () => fired.push(clock.getStoryTimeMs()));

    driver.advanceBy(400);
    const beforePause = clock.getStoryTimeMs();
    clock.pause();
    driver.advanceBy(5_000);
    expect(clock.getStoryTimeMs()).toBe(beforePause);
    expect(fired).toEqual([]);

    clock.resume();
    driver.advanceBy(300);
    visibility.setVisible(false);
    const beforeHidden = clock.getStoryTimeMs();
    driver.advanceBy(8_000);
    expect(clock.getStoryTimeMs()).toBe(beforeHidden);
    expect(fired).toEqual([]);

    visibility.setVisible(true);
    driver.advanceBy(299);
    expect(fired).toEqual([]);
    driver.advanceBy(1);
    expect(fired).toEqual([DEFAULT_STORY_START_MS + 1_000]);
    expect(clock.getElapsedMs()).toBe(1_000);
    clock.dispose();
  });

  it('uses the fixed story start and accepts injected input signals for idle time', () => {
    const driver = new ManualDriver();
    const clock = new GameClock({ driver, visibility: null });
    expect(clock.getStoryTimeMs()).toBe(DEFAULT_STORY_START_MS);
    driver.advanceBy(250);
    expect(clock.getIdleMs()).toBe(250);
    clock.signalInput();
    expect(clock.getIdleMs()).toBe(0);
    driver.advanceBy(75);
    expect(clock.getIdleMs()).toBe(75);
    clock.dispose();
  });
});

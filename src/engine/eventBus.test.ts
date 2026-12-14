import { describe, expect, it } from 'vitest';
import { EventBus } from './eventBus';
import type { ClockDriver } from './gameClock';
import { GameClock } from './gameClock';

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

function makeEvent(type: string) {
  return { chapter: 'CH1' as const, type, actor: 'player' as const, payload: { source: 'test' } };
}

describe('EventBus', () => {
  it('runs once rules a single time and orders rules by priority', () => {
    const clock = new GameClock({ driver: new ManualDriver(), visibility: null });
    const bus = new EventBus(clock);
    const calls: string[] = [];
    bus.registerRule({ id: 'low', listens: ['sample'], priority: 1, effect: () => { calls.push('low'); } });
    bus.registerRule({ id: 'once', listens: ['sample'], once: true, priority: 10, effect: () => { calls.push('once'); } });

    bus.commit(makeEvent('sample'));
    bus.commit(makeEvent('sample'));

    expect(calls).toEqual(['once', 'low', 'low']);
    expect(bus.getLog().map((event) => event.seq)).toEqual([1, 2]);
    bus.dispose();
    clock.dispose();
  });

  it('does not re-enter a rule when its effect commits a matching event', () => {
    const clock = new GameClock({ driver: new ManualDriver(), visibility: null });
    const bus = new EventBus(clock);
    let calls = 0;
    bus.registerRule({
      id: 'reentrant',
      listens: ['loop'],
      effect: () => {
        calls += 1;
        bus.commit(makeEvent('loop'));
      },
    });

    bus.commit(makeEvent('loop'));

    expect(calls).toBe(1);
    expect(bus.getLog().map((event) => event.seq)).toEqual([1, 2]);
    bus.dispose();
    clock.dispose();
  });

  it('freezes delayed effects during pause and cancels a pending execution', () => {
    const driver = new ManualDriver();
    const clock = new GameClock({ driver, visibility: null });
    const bus = new EventBus(clock);
    const calls: number[] = [];
    bus.registerRule({ id: 'delayed', listens: ['wait'], delayMs: 100, effect: (event) => { calls.push(event.seq); } });

    const cancelledEvent = bus.commit(makeEvent('wait'));
    driver.advanceBy(40);
    expect(bus.cancelPending({ ruleId: 'delayed', eventSeq: cancelledEvent.seq })).toBe(1);
    driver.advanceBy(200);
    expect(calls).toEqual([]);

    const delayedEvent = bus.commit(makeEvent('wait'));
    driver.advanceBy(50);
    clock.pause();
    driver.advanceBy(5_000);
    expect(calls).toEqual([]);
    clock.resume();
    driver.advanceBy(49);
    expect(calls).toEqual([]);
    driver.advanceBy(1);
    expect(calls).toEqual([delayedEvent.seq]);
    bus.dispose();
    clock.dispose();
  });

  it('requires a focus source for rules that need active focus', () => {
    const clock = new GameClock({ driver: new ManualDriver(), visibility: null });
    const bus = new EventBus(clock);
    expect(() => bus.registerRule({
      id: 'requires-focus',
      listens: ['focus'],
      requiresActiveFocus: true,
      effect: () => undefined,
    })).toThrow('Rules requiring active focus need an ActiveFocusSource');
    bus.dispose();
    clock.dispose();
  });

  it('waits for active focus and ignores duplicate active rule registrations', () => {
    const clock = new GameClock({ driver: new ManualDriver(), visibility: null });
    let focused = false;
    const focusListeners = new Set<() => void>();
    const bus = new EventBus(clock, {
      activeFocus: {
        isActive: () => focused,
        subscribe: (listener) => {
          focusListeners.add(listener);
          return () => focusListeners.delete(listener);
        },
      },
    });
    let calls = 0;
    const rule = { id: 'focused', listens: ['focus'], requiresActiveFocus: true, effect: () => { calls += 1; } };
    const cleanup = bus.registerRule(rule);
    const duplicateCleanup = bus.registerRule(rule);

    bus.commit(makeEvent('focus'));
    expect(calls).toBe(0);
    focused = true;
    for (const listener of [...focusListeners]) listener();
    expect(calls).toBe(1);

    duplicateCleanup();
    bus.commit(makeEvent('focus'));
    expect(calls).toBe(2);
    cleanup();
    bus.commit(makeEvent('focus'));
    expect(calls).toBe(2);
    bus.dispose();
    clock.dispose();
  });
});

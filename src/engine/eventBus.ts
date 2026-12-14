import type { GameClock } from './gameClock';

export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
export type ChapterId = 'CH1' | 'CH2' | 'CH3' | 'CH4' | 'CH5' | 'CH6' | 'CH7' | 'CH8' | 'CH9';
export type EventActor = 'player' | 'system' | 'anomaly';

export interface GameEvent {
  readonly id: string;
  readonly seq: number;
  readonly chapter: ChapterId;
  readonly type: string;
  readonly gameTimeMs: number;
  readonly actor: EventActor;
  readonly targetId?: string;
  readonly payload: JsonValue;
}

export interface CommitEventInput {
  chapter: ChapterId;
  type: string;
  actor: EventActor;
  payload: JsonValue;
  targetId?: string;
}

export interface EventRule {
  readonly id: string;
  readonly listens: readonly string[];
  readonly once?: boolean;
  readonly priority?: number;
  readonly delayMs?: number;
  readonly requiresActiveFocus?: boolean;
  readonly guard?: (event: Readonly<GameEvent>) => boolean;
  /** Return false when the effect did not commit its requested operation. */
  readonly effect: (event: Readonly<GameEvent>) => void | boolean;
}

export interface ActiveFocusSource {
  isActive(): boolean;
  subscribe?(listener: () => void): () => void;
}

export interface EventBusErrorContext {
  kind: 'listener' | 'rule-guard' | 'rule-effect';
  event: Readonly<GameEvent>;
  ruleId?: string;
}

export interface EventBusOptions {
  activeFocus?: ActiveFocusSource;
  onError?: (error: unknown, context: EventBusErrorContext) => void;
}

interface ListenerEntry {
  id: number;
  type: string;
  listener: (event: Readonly<GameEvent>) => void;
  active: boolean;
}

interface RuleEntry {
  rule: EventRule;
  listens: ReadonlySet<string>;
  registrationOrder: number;
  active: boolean;
  fired: boolean;
  reservedCandidateId: number | null;
}

interface QueuedEvent {
  event: GameEvent;
  suppressedRuleIds: ReadonlySet<string>;
  listeners: ListenerEntry[];
  rules: RuleEntry[];
  listenerIndex: number;
  ruleIndex: number;
}

interface PendingExecution {
  id: number;
  entry: RuleEntry;
  event: GameEvent;
  due: boolean;
  cancelTimer: (() => void) | undefined;
}

function copyAndFreezeJson(value: JsonValue): JsonValue {
  if (Array.isArray(value)) return Object.freeze(value.map(copyAndFreezeJson)) as unknown as JsonValue[];
  if (value !== null && typeof value === 'object') {
    const copy: { [key: string]: JsonValue } = {};
    for (const [key, child] of Object.entries(value)) copy[key] = copyAndFreezeJson(child);
    return Object.freeze(copy) as { [key: string]: JsonValue };
  }
  return value;
}

/** Event journal and rule dispatcher. Call commit only after its operation succeeds. */
export class EventBus {
  private readonly clock: GameClock;
  private readonly options: EventBusOptions;
  private readonly eventLog: GameEvent[] = [];
  private readonly listeners = new Map<number, ListenerEntry>();
  private readonly rules = new Map<string, RuleEntry>();
  private readonly pending = new Map<number, PendingExecution>();
  private readonly dispatchQueue: QueuedEvent[] = [];
  private readonly runningRuleIds = new Set<string>();
  private readonly unsubscribeClock: () => void;
  private readonly unsubscribeFocus: (() => void) | undefined;
  private nextSequence = 1;
  private nextListenerId = 1;
  private nextCandidateId = 1;
  private nextRegistrationOrder = 1;
  private draining = false;
  private disposed = false;

  constructor(clock: GameClock, options: EventBusOptions = {}) {
    this.clock = clock;
    this.options = options;
    this.unsubscribeClock = clock.subscribeRunState((running) => {
      if (!running) return;
      this.tryDuePending();
      this.drain();
    });
    this.unsubscribeFocus = options.activeFocus?.subscribe?.(() => this.notifyFocusChanged());
  }

  /** Records a fact after the caller has successfully committed its operation. */
  commit(input: CommitEventInput): Readonly<GameEvent> {
    if (this.disposed) throw new Error('EventBus has been disposed');
    if (input.type.length === 0) throw new RangeError('Event type must not be empty');

    const seq = this.nextSequence++;
    const event: GameEvent = Object.freeze({
      id: input.chapter + ':' + seq,
      seq,
      chapter: input.chapter,
      type: input.type,
      gameTimeMs: this.clock.getStoryTimeMs(),
      actor: input.actor,
      ...(input.targetId === undefined ? {} : { targetId: input.targetId }),
      payload: copyAndFreezeJson(input.payload),
    });
    this.eventLog.push(event);

    const rules = [...this.rules.values()]
      .filter((entry) => entry.active && entry.listens.has(event.type))
      .sort((left, right) => (right.rule.priority ?? 0) - (left.rule.priority ?? 0) || left.registrationOrder - right.registrationOrder);
    this.dispatchQueue.push({
      event,
      suppressedRuleIds: new Set(this.runningRuleIds),
      listeners: [...this.listeners.values()].filter((entry) => entry.active && entry.type === event.type),
      rules,
      listenerIndex: 0,
      ruleIndex: 0,
    });
    this.drain();
    return event;
  }

  on(type: string, listener: (event: Readonly<GameEvent>) => void): () => void {
    if (this.disposed) throw new Error('EventBus has been disposed');
    const entry: ListenerEntry = { id: this.nextListenerId++, type, listener, active: true };
    this.listeners.set(entry.id, entry);
    return () => {
      entry.active = false;
      this.listeners.delete(entry.id);
    };
  }

  /** Duplicate active IDs are ignored; cleanup removes only the registration it created. */
  registerRule(rule: EventRule): () => void {
    if (this.disposed) throw new Error('EventBus has been disposed');
    if (rule.id.trim().length === 0) throw new RangeError('Rule id must not be empty');
    if (rule.listens.length === 0) throw new RangeError('A rule must listen to at least one event type');
    if (rule.requiresActiveFocus && !this.options.activeFocus) {
      throw new Error('Rules requiring active focus need an ActiveFocusSource');
    }
    if (rule.priority !== undefined && !Number.isFinite(rule.priority)) throw new RangeError('Rule priority must be finite');
    if (rule.delayMs !== undefined && (!Number.isFinite(rule.delayMs) || rule.delayMs < 0)) {
      throw new RangeError('Rule delayMs must be a finite non-negative number');
    }
    if (this.rules.has(rule.id)) return () => undefined;

    const entry: RuleEntry = {
      rule,
      listens: new Set(rule.listens),
      registrationOrder: this.nextRegistrationOrder++,
      active: true,
      fired: false,
      reservedCandidateId: null,
    };
    this.rules.set(rule.id, entry);
    return () => {
      if (this.rules.get(rule.id) !== entry) return;
      entry.active = false;
      this.rules.delete(rule.id);
      this.cancelPending({ ruleId: rule.id });
    };
  }

  getLog(): readonly Readonly<GameEvent>[] {
    return this.eventLog.slice();
  }

  getLastSequence(): number {
    return this.nextSequence - 1;
  }

  /** Cancel delayed or focus-blocked executions, optionally narrowed by rule and event. */
  cancelPending(filter: { ruleId?: string; eventSeq?: number } = {}): number {
    let cancelled = 0;
    for (const candidate of [...this.pending.values()]) {
      if (filter.ruleId !== undefined && candidate.entry.rule.id !== filter.ruleId) continue;
      if (filter.eventSeq !== undefined && candidate.event.seq !== filter.eventSeq) continue;
      this.finishCandidate(candidate, false);
      cancelled += 1;
    }
    return cancelled;
  }

  /** Call after host window/focus state changes when no focus subscription was injected. */
  notifyFocusChanged(): void {
    this.tryDuePending();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribeClock();
    this.unsubscribeFocus?.();
    this.cancelPending();
    for (const entry of this.listeners.values()) entry.active = false;
    for (const entry of this.rules.values()) entry.active = false;
    this.listeners.clear();
    this.rules.clear();
    this.dispatchQueue.length = 0;
  }

  private drain(): void {
    if (this.disposed || this.draining || !this.clock.isRunning) return;
    this.draining = true;
    try {
      while (this.dispatchQueue.length > 0 && this.clock.isRunning) {
        const queued = this.dispatchQueue[0];
        if (!queued) break;

        while (queued.listenerIndex < queued.listeners.length && this.clock.isRunning) {
          const listener = queued.listeners[queued.listenerIndex++];
          if (!listener?.active) continue;
          try {
            listener.listener(queued.event);
          } catch (error) {
            this.reportError(error, { kind: 'listener', event: queued.event });
          }
        }
        if (!this.clock.isRunning) break;

        while (queued.ruleIndex < queued.rules.length && this.clock.isRunning) {
          const entry = queued.rules[queued.ruleIndex++];
          if (!entry?.active || queued.suppressedRuleIds.has(entry.rule.id)) continue;
          this.queueRuleExecution(entry, queued.event);
        }
        if (queued.listenerIndex >= queued.listeners.length && queued.ruleIndex >= queued.rules.length) {
          this.dispatchQueue.shift();
        }
      }
    } finally {
      this.draining = false;
    }
  }

  private queueRuleExecution(entry: RuleEntry, event: GameEvent): void {
    if (!entry.active || (entry.rule.once && (entry.fired || entry.reservedCandidateId !== null))) return;
    const candidate: PendingExecution = {
      id: this.nextCandidateId++,
      entry,
      event,
      due: false,
      cancelTimer: undefined,
    };
    this.pending.set(candidate.id, candidate);
    if (entry.rule.once) entry.reservedCandidateId = candidate.id;

    const delayMs = entry.rule.delayMs ?? 0;
    if (delayMs > 0) {
      candidate.cancelTimer = this.clock.schedule(delayMs, () => {
        candidate.cancelTimer = undefined;
        candidate.due = true;
        this.tryCandidate(candidate);
      });
      return;
    }

    candidate.due = true;
    this.tryCandidate(candidate);
  }

  private tryDuePending(): void {
    if (!this.clock.isRunning || this.disposed) return;
    for (const candidate of [...this.pending.values()]) {
      if (candidate.due) this.tryCandidate(candidate);
    }
  }

  private tryCandidate(candidate: PendingExecution): void {
    if (!this.pending.has(candidate.id) || !candidate.due || this.disposed || !this.clock.isRunning) return;
    const entry = candidate.entry;
    if (!entry.active || (entry.rule.once && entry.fired)) {
      this.finishCandidate(candidate, false);
      return;
    }
    if (entry.rule.requiresActiveFocus && !this.isActiveFocus()) return;

    let allowed = true;
    try {
      allowed = entry.rule.guard?.(candidate.event) ?? true;
    } catch (error) {
      this.reportError(error, { kind: 'rule-guard', event: candidate.event, ruleId: entry.rule.id });
      this.finishCandidate(candidate, false);
      return;
    }
    if (!allowed) {
      this.finishCandidate(candidate, false);
      return;
    }

    this.runningRuleIds.add(entry.rule.id);
    let succeeded = false;
    try {
      succeeded = entry.rule.effect(candidate.event) !== false;
    } catch (error) {
      this.reportError(error, { kind: 'rule-effect', event: candidate.event, ruleId: entry.rule.id });
    } finally {
      this.runningRuleIds.delete(entry.rule.id);
    }
    this.finishCandidate(candidate, succeeded);
  }

  private finishCandidate(candidate: PendingExecution, succeeded: boolean): void {
    candidate.cancelTimer?.();
    candidate.cancelTimer = undefined;
    this.pending.delete(candidate.id);
    const entry = candidate.entry;
    if (succeeded && entry.rule.once) entry.fired = true;
    if (entry.reservedCandidateId === candidate.id) entry.reservedCandidateId = null;
  }

  private isActiveFocus(): boolean {
    return this.options.activeFocus?.isActive() ?? false;
  }

  private reportError(error: unknown, context: EventBusErrorContext): void {
    try {
      this.options.onError?.(error, context);
    } catch {
      // A diagnostic callback must not turn a committed operation into a failed one.
    }
  }
}

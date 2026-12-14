export const DEFAULT_STORY_START_ISO = '2008-06-06T22:30:00+08:00';
export const DEFAULT_STORY_START_MS = Date.parse(DEFAULT_STORY_START_ISO);
export const STORY_TIME_ZONE = 'Asia/Shanghai';

export interface ClockDriver {
  now(): number;
  setTimeout(callback: () => void, delayMs: number): unknown;
  clearTimeout(handle: unknown): void;
}

export interface PageVisibilitySource {
  isVisible(): boolean;
  subscribe(listener: (visible: boolean) => void): () => void;
}

export interface InputSignalSource {
  subscribe(listener: () => void): () => void;
}

export interface GameClockOptions {
  startAtMs?: number;
  initiallyPaused?: boolean;
  driver?: ClockDriver;
  visibility?: PageVisibilitySource | null;
  inputSignals?: InputSignalSource;
}

interface ScheduledTask {
  id: number;
  dueAtElapsedMs: number;
  callback: () => void;
  timerHandle: unknown;
  timerArmed: boolean;
}

const defaultDriver: ClockDriver = {
  now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  setTimeout: (callback, delayMs) => globalThis.setTimeout(callback, delayMs),
  clearTimeout: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof globalThis.setTimeout>),
};

function getBrowserVisibilitySource(): PageVisibilitySource | null {
  if (typeof document === 'undefined') return null;

  return {
    isVisible: () => document.visibilityState === 'visible',
    subscribe: (listener) => {
      const handle = () => listener(document.visibilityState === 'visible');
      document.addEventListener('visibilitychange', handle);
      return () => document.removeEventListener('visibilitychange', handle);
    },
  };
}

/**
 * A story clock whose elapsed time advances only while unpaused and visible.
 * The driver and browser signals are injectable for deterministic tests and hosts.
 */
export class GameClock {
  private readonly driver: ClockDriver;
  private readonly startAtMs: number;
  private readonly scheduledTasks = new Map<number, ScheduledTask>();
  private readonly runStateListeners = new Set<(running: boolean) => void>();
  private readonly inputListeners = new Set<() => void>();
  private readonly removeVisibilityListener: (() => void) | undefined;
  private readonly removeInputListener: (() => void) | undefined;
  private manuallyPaused: boolean;
  private pageVisible: boolean;
  private elapsedBeforeActiveMs = 0;
  private activeSinceDriverMs: number;
  private lastInputElapsedMs = 0;
  private nextTaskId = 1;
  private disposed = false;

  constructor(options: GameClockOptions = {}) {
    this.driver = options.driver ?? defaultDriver;
    this.startAtMs = options.startAtMs ?? DEFAULT_STORY_START_MS;
    if (!Number.isFinite(this.startAtMs)) throw new RangeError('startAtMs must be finite');

    this.manuallyPaused = options.initiallyPaused ?? false;
    const visibility = options.visibility === undefined ? getBrowserVisibilitySource() : options.visibility;
    this.pageVisible = visibility?.isVisible() ?? true;
    this.activeSinceDriverMs = this.driver.now();
    this.removeVisibilityListener = visibility?.subscribe((visible) => this.setPageVisible(visible));
    this.removeInputListener = options.inputSignals?.subscribe(() => this.signalInput());
  }

  get isRunning(): boolean {
    return !this.disposed && !this.manuallyPaused && this.pageVisible;
  }

  get isPaused(): boolean {
    return this.manuallyPaused || !this.pageVisible || this.disposed;
  }

  get isPageVisible(): boolean {
    return this.pageVisible;
  }

  getStoryTimeMs(): number {
    return this.startAtMs + this.getElapsedMs();
  }

  getElapsedMs(): number {
    if (!this.isRunning) return this.elapsedBeforeActiveMs;
    return this.elapsedBeforeActiveMs + Math.max(0, this.driver.now() - this.activeSinceDriverMs);
  }

  getIdleMs(): number {
    return Math.max(0, this.getElapsedMs() - this.lastInputElapsedMs);
  }

  pause(): void {
    this.setPaused(true);
  }

  resume(): void {
    this.setPaused(false);
  }

  setPaused(paused: boolean): void {
    if (this.disposed || this.manuallyPaused === paused) return;
    const wasRunning = this.isRunning;
    this.manuallyPaused = paused;
    this.transitionRunState(wasRunning);
  }

  /** Called by the host on visibility changes when no browser source is attached. */
  setPageVisible(visible: boolean): void {
    if (this.disposed || this.pageVisible === visible) return;
    const wasRunning = this.isRunning;
    this.pageVisible = visible;
    this.transitionRunState(wasRunning);
  }

  /** Relay meaningful player input without retaining its content. */
  signalInput(): void {
    if (!this.isRunning) return;
    this.lastInputElapsedMs = this.getElapsedMs();
    for (const listener of [...this.inputListeners]) listener();
  }

  onInput(listener: () => void): () => void {
    this.inputListeners.add(listener);
    return () => this.inputListeners.delete(listener);
  }

  subscribeRunState(listener: (running: boolean) => void): () => void {
    this.runStateListeners.add(listener);
    return () => this.runStateListeners.delete(listener);
  }

  /** Schedule against active story time; the task remains frozen while paused or hidden. */
  schedule(delayMs: number, callback: () => void): () => void {
    if (!Number.isFinite(delayMs) || delayMs < 0) throw new RangeError('delayMs must be a finite non-negative number');
    if (this.disposed) return () => undefined;

    const task: ScheduledTask = {
      id: this.nextTaskId++,
      dueAtElapsedMs: this.getElapsedMs() + delayMs,
      callback,
      timerHandle: undefined,
      timerArmed: false,
    };
    this.scheduledTasks.set(task.id, task);
    this.armTask(task);
    return () => this.cancelTask(task.id);
  }

  dispose(): void {
    if (this.disposed) return;
    const wasRunning = this.isRunning;
    this.disposed = true;
    this.transitionRunState(wasRunning);
    this.removeVisibilityListener?.();
    this.removeInputListener?.();
    for (const task of this.scheduledTasks.values()) this.clearTaskTimer(task);
    this.scheduledTasks.clear();
    this.runStateListeners.clear();
    this.inputListeners.clear();
  }

  private transitionRunState(wasRunning: boolean): void {
    const running = this.isRunning;
    if (wasRunning === running) return;

    if (wasRunning) {
      this.elapsedBeforeActiveMs += Math.max(0, this.driver.now() - this.activeSinceDriverMs);
      for (const task of this.scheduledTasks.values()) this.clearTaskTimer(task);
    } else {
      this.activeSinceDriverMs = this.driver.now();
      this.armAllTasks();
    }

    for (const listener of [...this.runStateListeners]) listener(running);
  }

  private armAllTasks(): void {
    const ordered = [...this.scheduledTasks.values()].sort((a, b) => a.dueAtElapsedMs - b.dueAtElapsedMs || a.id - b.id);
    for (const task of ordered) this.armTask(task);
  }

  private armTask(task: ScheduledTask): void {
    if (!this.isRunning || task.timerArmed || !this.scheduledTasks.has(task.id)) return;
    const remainingMs = Math.max(0, task.dueAtElapsedMs - this.getElapsedMs());
    task.timerHandle = this.driver.setTimeout(() => this.handleTaskTimer(task.id), remainingMs);
    task.timerArmed = true;
  }

  private handleTaskTimer(taskId: number): void {
    const task = this.scheduledTasks.get(taskId);
    if (!task) return;
    task.timerArmed = false;
    task.timerHandle = undefined;
    if (!this.isRunning) return;

    const remainingMs = task.dueAtElapsedMs - this.getElapsedMs();
    if (remainingMs > 0) {
      this.armTask(task);
      return;
    }

    this.scheduledTasks.delete(taskId);
    task.callback();
  }

  private cancelTask(taskId: number): void {
    const task = this.scheduledTasks.get(taskId);
    if (!task) return;
    this.clearTaskTimer(task);
    this.scheduledTasks.delete(taskId);
  }

  private clearTaskTimer(task: ScheduledTask): void {
    if (!task.timerArmed) return;
    this.driver.clearTimeout(task.timerHandle);
    task.timerArmed = false;
    task.timerHandle = undefined;
  }
}

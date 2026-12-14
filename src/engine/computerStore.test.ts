import { describe, expect, it } from 'vitest';
import { createComputerStore } from './computerStore';
import { LOCAL_ACCOUNT } from './computerTypes';
import type { ComputerEvent } from './computerTypes';
import { GameClock } from './gameClock';

function fixture() {
  let now = 0, nextId = 1;
  const timers = new Map<number, { at: number; callback: () => void }>();
  const clock = new GameClock({ visibility: null, driver: {
    now: () => now,
    setTimeout: (callback, delay) => { const id = nextId++; timers.set(id, { at: now + delay, callback }); return id; },
    clearTimeout: handle => { timers.delete(handle as number); },
  } });
  function advance(ms: number) {
    const until = now + ms;
    for (;;) {
      const next = [...timers].filter(([, task]) => task.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      now = next[1].at; timers.delete(next[0]); next[1].callback();
    }
    now = until;
  }
  const store = createComputerStore();
  const events: ComputerEvent[] = [];
  const runtime = { clock, onEvent: (event: ComputerEvent) => events.push(event) };
  const unbind = store.getState().bind(runtime);
  const state = () => store.getState();
  function desktop() { state().boot(); advance(3300); state().loginUser(); advance(1400); }
  function connect() { state().connect(null); advance(2100); }
  function login() { state().launchOo(); state().loginOo(LOCAL_ACCOUNT.ooPassword); advance(2100); }
  return { store, state, events, runtime, clock, advance, desktop, connect, login, unbind };
}

describe('one simulated XP machine', () => {
  it('waits at Windows user selection and survives a host effect rebind without duplicate power events', () => {
    const f = fixture();
    f.state().boot(); f.advance(300); f.unbind(); f.state().bind(f.runtime);
    f.advance(5000);
    expect(f.state().phase).toBe('users');
    expect(f.events.filter(event => event.type === 'computer.powered_on')).toHaveLength(1);
    f.state().loginUser(); f.advance(1400);
    expect(f.state().phase).toBe('desktop');
    expect(f.events.find(event => event.type === 'computer.desktop_ready')?.payload.startup).toBe(true);
    f.clock.dispose();
  });

  it.each(['bios', 'boot', 'users', 'welcome', 'restarting'] as const)('resumes %s without bypassing user selection or duplicating startup', phase => {
    const f = fixture(); f.state().boot(phase === 'restarting');
    if (phase === 'boot') f.advance(700);
    if (phase === 'users' || phase === 'welcome') f.advance(3300);
    if (phase === 'welcome') f.state().loginUser();
    const saved = f.state().snapshot();
    f.unbind(); f.state().reset(); f.state().hydrate(saved);
    expect(f.state().phase).toBe(phase);
    f.state().bind(f.runtime);
    if (phase !== 'welcome') {
      if (phase === 'restarting') {
        f.advance(999); expect(f.state().phase).toBe('restarting');
        f.advance(1); expect(f.state().phase).toBe('boot');
      }
      f.advance(10000);
      expect(f.state().phase).toBe('users');
      expect(f.events.some(event => event.type === 'computer.desktop_ready')).toBe(false);
      f.state().loginUser();
    }
    f.advance(1399); expect(f.state().phase).toBe('welcome');
    f.advance(1); expect(f.state().phase).toBe('desktop');
    f.state().hydrate(f.state().snapshot()); f.advance(10000);
    expect(f.events.filter(event => event.type === 'computer.desktop_ready').map(event => event.payload.startup)).toEqual([true]);
    f.clock.dispose();
  });

  it('recognizes a legacy first-login save and retains the distinct relogon sound after a saved logoff', () => {
    const f = fixture(); f.state().boot(); f.advance(3300);
    const legacy = f.state().snapshot(); delete legacy.startupPending;
    f.state().hydrate(legacy); f.state().loginUser(); f.advance(1400);
    f.state().logoff(); f.state().hydrate(f.state().snapshot());
    expect(f.state().phase).toBe('logging-off'); f.advance(1700);
    expect(f.state().phase).toBe('users'); f.state().hydrate(f.state().snapshot());
    f.state().loginUser(); f.state().hydrate(f.state().snapshot()); f.advance(1400);
    expect(f.events.filter(event => event.type === 'computer.desktop_ready').map(event => event.payload.startup)).toEqual([true, false]);
    f.clock.dispose();
  });

  it('cancels both PPPoE and OO without later success or ghost notifications', () => {
    const f = fixture(); f.desktop();
    f.state().connect(null); f.advance(700); f.state().cancelConnect(); f.advance(5000);
    expect(f.state().network.phase).toBe('disconnected');
    f.connect(); f.state().launchOo(); f.state().loginOo(LOCAL_ACCOUNT.ooPassword); f.advance(700);
    f.state().cancelOoLogin(); f.advance(5000);
    expect(f.state().oo.phase).toBe('signed-out');
    expect(f.state().oo.messages).toHaveLength(0);
    expect(f.events.some(event => event.type === 'oo.logged_in')).toBe(false);
    f.clock.dispose();
  });

  it('distinguishes untouched remembered credentials from a deliberately empty password', () => {
    const f = fixture(); f.desktop();
    f.state().connect(''); f.advance(2100);
    expect(f.state().network.error).toContain('691');
    f.connect(); expect(f.state().network.phase).toBe('connected');
    f.state().setOoSettings({ rememberPassword: true }); f.login(); f.state().signOutOo();
    expect(f.state().oo.passwordSaved).toBe(true);
    f.state().loginOo(''); f.advance(2100);
    expect(f.state().oo.error).toContain('帐号或密码');
    f.state().loginOo(null); f.advance(2100);
    expect(f.state().oo.phase).toBe('online');
    f.clock.dispose();
  });

  it('receives the new offline message once and retains read state through reconnection and restore', () => {
    const f = fixture(); f.desktop(); f.connect(); f.login(); f.advance(850);
    expect(f.state().oo.unread).toBe(1);
    expect(f.state().oo.messages.map(message => message.id)).toEqual(['akai-offline-2229']);
    f.state().readMessages(); const snapshot = f.state().snapshot();
    f.state().disconnect(); f.connect(); f.login(); f.advance(2000);
    expect(f.state().oo.unread).toBe(0);
    expect(f.events.filter(event => event.type === 'oo.message_received')).toHaveLength(1);
    f.state().hydrate(snapshot); f.advance(2000);
    expect(f.state().oo.messages).toHaveLength(1);
    expect(f.events.filter(event => event.type === 'oo.message_received')).toHaveLength(1);
    f.clock.dispose();
  });

  it('restores delivery interrupted between sign-in and message arrival', () => {
    const f = fixture(); f.desktop(); f.connect(); f.login();
    const snapshot = f.state().snapshot();
    expect(snapshot.oo.offlineMessageDelivered).toBe(false);
    f.state().hydrate(snapshot); f.advance(850);
    expect(f.state().oo.unread).toBe(1);
    expect(f.state().oo.offlineMessageDelivered).toBe(true);
    f.advance(10000); expect(f.state().oo.messages).toHaveLength(1);
    f.clock.dispose();
  });

  it.each(['signOutOo', 'exitOo', 'disconnect'] as const)('resolves interrupted sends when %s occurs', action => {
    const f = fixture(); f.desktop(); f.connect(); f.login(); f.advance(850);
    f.state().setDraft('玩家实际发出的离线消息'); f.state().sendMessage();
    expect(f.state().oo.messages.at(-1)?.delivery).toBe('pending');
    f.state()[action](); f.advance(10000);
    expect(f.state().oo.messages.at(-1)?.delivery).toBe('failed');
    expect(f.events.some(event => event.type === 'oo.message_sent')).toBe(false);
    f.clock.dispose();
  });

  it('sends only the actual player message and never invents an incoming reply', () => {
    const f = fixture(); f.desktop(); f.connect(); f.login(); f.advance(850);
    f.state().setDraft('明天见。'); f.state().sendMessage(); f.advance(10000);
    expect(f.state().oo.messages).toHaveLength(2);
    expect(f.state().oo.messages.at(-1)).toMatchObject({ sender: 'self', text: '明天见。', delivery: 'sent' });
    expect(f.state().oo.messages.filter(message => message.sender === 'akai')).toHaveLength(1);
    f.clock.dispose();
  });

  it('freezes authentication while paused and cancels outstanding work on power off', () => {
    const f = fixture(); f.desktop(); f.state().connect(null);
    f.advance(700); f.clock.pause(); f.advance(10000);
    expect(f.state().network.phase).toBe('authenticating');
    f.clock.resume(); f.advance(1400); expect(f.state().network.phase).toBe('connected');
    f.login(); f.state().powerOff(); f.advance(10000);
    expect(f.state().phase).toBe('off'); expect(f.state().oo.messages).toHaveLength(0);
    f.clock.dispose();
  });

  it('never persists attempted passwords in the snapshot or event stream', () => {
    const f = fixture(); f.desktop(); const secret = 'incorrect-attempt-should-stay-local';
    f.state().connect(secret); f.advance(2100); f.connect();
    f.state().launchOo(); f.state().loginOo(secret); f.advance(2100);
    const saved = JSON.stringify({ snapshot: f.state().snapshot(), events: f.events });
    expect(saved).not.toContain(secret);
    expect(saved).not.toContain(LOCAL_ACCOUNT.ooPassword);
    expect(saved).not.toContain(LOCAL_ACCOUNT.broadbandPassword);
    f.clock.dispose();
  });
});

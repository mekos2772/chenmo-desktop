import { describe, expect, it } from 'vitest';
import type { StoryState } from '../core/types';
import { applyEffect, emptyStory, enterEpisode, type Environment } from '../core/story';
import { chapter8, chapter9 } from './episodes';
import { getCurrentEntries, parseEventSnapshot } from './model';

const environment: Environment = {
  era: 'win11',
  apps: (state) => chapter8.desktop({
    state, era: 'win11', width: 1280, height: 800, paused: false, act: () => undefined,
    open: () => undefined, close: () => undefined, sound: () => undefined, pause: () => undefined, connectDrive: () => undefined,
    power: () => undefined, has: (key) => !!state.facts[key], str: (key, fallback = '') => typeof state.facts[key] === 'string' ? state.facts[key] as string : fallback,
    num: (key, fallback = 0) => typeof state.facts[key] === 'number' ? state.facts[key] as number : fallback,
    list: (key) => Array.isArray(state.facts[key]) ? state.facts[key] as string[] : [], isOpen: () => false, focused: undefined,
  }).apps,
};

function readyForChapter8(): StoryState {
  const state = emptyStory('chapter8-test');
  return {
    ...state,
    revision: 12,
    chapter: 7,
    finished: true,
    volume: { ...state.volume, anchor: 'old', connected: false },
    events: [{ seq: 11, chapter: 7, at: '2026-06-09T16:20:00+08:00', actor: 'system', type: 'volume.migration', detail: '外部设备无介质。' }],
  };
}

describe('recovery chapter entry and real event snapshots', () => {
  it('only mentions a phone call when Qing actually offered to call', () => {
    const before = readyForChapter8();
    expect(enterEpisode(before, chapter8, environment).threads['wx.qing']).toBeUndefined();
    before.threads['wx.qing'] = { unread:0, draft:'', messages:[{id:'call', from:'方晴', at:before.at, text:'先拔了吧。我给你打个电话。'}] };
    const started = enterEpisode(before, chapter8, environment);
    expect(started.threads['wx.qing'].messages.at(-1)?.text).toContain('一直听得见');
    expect(started.threads['wx.sun'].messages.at(-1)?.text).toContain('不用改');
    before.facts['c7.online'] = false;
    expect(enterEpisode(before, chapter8, environment).threads['wx.qing'].messages).toHaveLength(1);
  });

  it('snapshots only actual migration history and the new CH8 maintenance event', () => {
    const state = enterEpisode(readyForChapter8(), chapter8, environment);
    const snapshot = parseEventSnapshot(String(state.facts['c8.recovery.indexSnapshot']));
    expect(state.volume).toMatchObject({ anchor: 'old', connected: false });
    expect(snapshot.map((row) => row.type)).toEqual(['volume.migration', 'c8.recovery.session']);
    expect(state.events.some((row) => row.type === 'c8.recovery.session')).toBe(true);
    expect(state.events.some((row) => row.detail.includes('未核查'))).toBe(true);
    expect(state.facts['c8.recovery.sessionTextPresent']).toBe(true);
  });

  it('clears the live log without rebuilding or changing independent exported files', () => {
    const started = enterEpisode(readyForChapter8(), chapter8, environment);
    const cleared = applyEffect(started, { clearLog: true }, environment);
    expect(getCurrentEntries(cleared)).toEqual([]);
    expect(cleared.facts['system.logCleared']).toBe(true);
    expect(cleared.facts['c8.recovery.indexSnapshot']).toBe(started.facts['c8.recovery.indexSnapshot']);
  });

  it('starts CH9 with an actual message offer but no received local image file', () => {
    const chapter8State = enterEpisode(readyForChapter8(), chapter8, environment);
    const completed = applyEffect(chapter8State, { complete: true }, environment);
    const state = enterEpisode(completed, chapter9, environment);
    expect(state.facts['c9.originalOfferReceived']).toBe(true);
    expect(state.facts['c9.originalReceived']).toBe(false);
    expect(state.facts['c9.originalAvailable']).toBe(false);
    expect(state.threads['wx.qing']?.messages.at(-1)?.text).toContain('挑一个目录');
  });
});

import { describe, expect, it, vi } from 'vitest';
import { emptyStory } from '../core/story';
import type { Context } from '../core/types';
import { chapter6, chapter7, episodes } from './episodes';

function context(chapter: 6 | 7): Context {
  const state = emptyStory('sync-episodes-test');
  state.chapter = chapter;
  state.at = chapter === 6 ? chapter6.at : chapter7.at;
  return {
    state, era: 'win10', width: 1280, height: 800, paused: false, connectDrive: () => {},
    act: () => {}, open: () => {}, close: () => {}, sound: () => {}, pause: () => {}, power: () => {},
    has: key => !!state.facts[key], str: (key, fallback = '') => typeof state.facts[key] === 'string' ? state.facts[key] as string : fallback,
    num: (key, fallback = 0) => typeof state.facts[key] === 'number' ? state.facts[key] as number : fallback,
    list: key => Array.isArray(state.facts[key]) ? state.facts[key] as string[] : [],
    isOpen: id => state.windows.some(window => window.id === id), focused: undefined,
  };
}

describe('sync chapter wiring', () => {
  it('offers the evening appointment after delivery and retires it once dismissed or out of date',()=>{
    const c=context(6);
    c.state.facts['c6.phase']='work22';
    expect(chapter6.desktop(c).notification).toBeUndefined();
    c.state.facts['c6.book.review.delivered']=true;
    expect(chapter6.desktop(c).notification?.app).toBe('sync.calendar');
    c.state.facts['c6.calendarRead']=true;
    expect(chapter6.desktop(c).notification).toBeUndefined();
    c.state.facts['c6.calendarRead']=false;
    c.state.facts['c6.phase']='night22';
    expect(chapter6.desktop(c).notification).toBeUndefined();
  });
  it('exports two Win10 episodes and opens real work and chat apps', () => {
    expect(episodes.map(episode => episode.chapter)).toEqual([6, 7]);
    for (const chapter of [chapter6, chapter7]) {
      const desktop = chapter.desktop(context(chapter.chapter === 6 ? 6 : 7));
      const ids = desktop.apps.map(app => app.id);
      expect(chapter.era).toBe('win10');
      expect(ids).toContain('sync.workbook');
      expect(ids).toContain('sync.chat');
      expect(ids).toContain('sync.explorer');
      expect(desktop.onDrive).toBeTypeOf('function');
      expect(desktop.onNetwork).toBeTypeOf('function');
    }
  });

  it('does not silently mount the old disk at either episode boundary', () => {
    const previous = emptyStory('ch6-start-test');
    previous.volume.files = ['kept-from-earlier-chapter.txt'];
    const first = chapter6.start(previous);
    const second = chapter7.start(emptyStory('ch7-start-test'));
    expect(first.volume?.connected).toBeUndefined();
    expect(first.volume?.label).toBeUndefined();
    expect(first.volume?.files).toContain('kept-from-earlier-chapter.txt');
    expect(first.volume?.files).toContain('大学\\社团\\2011.05\\社团夜拍_硬盘版.jpg');
    expect(second.volume?.connected).toBeUndefined();
    expect(first.open).toBe('sync.workbook');
    expect(second.open).toEqual(['sync.workbook', 'sync.chat']);
  });

  it('only completes CH6 after the year question and verified E: writeback', () => {
    const ctx = context(6);
    const act = vi.fn();
    ctx.act = act;
    const onPower = chapter6.desktop(ctx).onPower;
    expect(onPower?.()).toBeUndefined();
    ctx.state.facts['c6.phase'] = 'june26';
    ctx.state.facts['c6.yearAsked'] = true;
    expect(onPower?.()).toBeUndefined();
    ctx.state.facts['c6.yearKnown'] = true;
    ctx.state.facts['c6.archived'] = ['IMG_6086.jpg'];
    expect(onPower?.()).toBe(false);
    expect(act).toHaveBeenCalledWith(expect.objectContaining({ complete: true }));
  });
});

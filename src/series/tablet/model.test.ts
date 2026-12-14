import { describe, expect, it } from 'vitest';
import { advanceClock, applyEffect, emptyStory, place } from '../core/story';
import type { Effect, StoryState } from '../core/types';
import { canRecycleTablet, cancelEject, capture, control, copyToTemp, deferUpdate, endPhoto, faultActive, installUpdate, openTabletPhoto, readDetails,
  deskNote, requestEject, retryPhoto, showView, snap, swipe, unlock, unshare, visibleFrame } from './model';

function machine(chapter: 4 | 5 = 4) {
  const env = { era: chapter === 4 ? 'win7' as const : 'win8' as const,
    apps: () => ['c4.inspect','c4.eject','c4.update','c4.chat','c5.note'].map(id=>({ id, title:id, icon:'file' as const, render:()=>null })) };
  let s: StoryState = { ...emptyStory('test'), chapter, at:chapter === 4 ? '2012-05-23T20:20:00+08:00' : '2014-07-18T21:06:00+08:00' };
  s.volume = {...s.volume,connected:true,anchor:'disk'};
  return {
    get s() { return s; },
    act(e?: Effect) { if (e) s = applyEffect(s, e, env); },
    advance(ms: number) { s = advanceClock(s, ms, env); },
    minimize(id:string) { s = place(s,id,{minimized:true}); },
    restore() { s = JSON.parse(JSON.stringify(s)) as StoryState; },
  };
}
function readOriginal(m: ReturnType<typeof machine>) {
  m.act({open:'c4.inspect',set:{'c4.source':'original'}});
  m.act(readDetails(m.s));
  m.act({set:{'c4.tab':'general'}});
  m.act(readDetails(m.s));
  m.advance(400);
}
describe('CH4 sharing and file reads', () => {
  it('never grants control from a closed session or captures unshared properties', () => {
    const m = machine();
    readOriginal(m);
    expect(m.s.facts['c4.annotation']).toBe('大勇');
    expect(m.s.events.at(-1)?.actor).toBe('anomaly');
    expect(m.s.threads).toEqual({});
    expect(control(m.s,true)).toBeUndefined();
    expect(capture(m.s,1)).toBeUndefined();
    expect(m.s.facts['c4.sawName']).toBeUndefined();
    m.act({set:{'c4.shared':true}});
    m.act(control(m.s,true));
    expect(m.s.facts['c4.control']).toBe(true);
    m.act(control(m.s,false));
    expect(m.s.facts['c4.shared']).toBe(true);
    expect(m.s.facts['c4.control']).toBe(false);
    m.act({open:'c4.chat'});
    expect(visibleFrame(m.s)).toBeUndefined();
    m.minimize('c4.chat');
    expect(visibleFrame(m.s)).toBe(1);
    m.minimize('c4.inspect');
    expect(capture(m.s,1)).toBeUndefined();
    m.act({open:'c4.inspect'});
    m.act(unshare());
    expect(capture(m.s,1)).toBeUndefined();
  });
  it('keeps separately authorized frames on the helper machine only', () => {
    const m=machine();
    m.act({set:{'c4.shared':true}});
    readOriginal(m);
    expect(m.s.facts['c4.capture1']).toBeUndefined();
    m.act(capture(m.s,1));
    expect(capture(m.s,1)).toBeUndefined();
    expect(m.s.facts['c4.received1']).toBeUndefined();
    m.act(requestEject(m.s)); m.advance(3000);
    expect(m.s.facts['c4.ejectState']).toBe('busy');
    m.act({close:'c4.inspect'});
    m.act(requestEject(m.s)); m.advance(680);
    expect(m.s.facts['c4.warning']).toBe(true);
    expect(m.s.facts['c4.capture2']).toBeUndefined();
    m.act(capture(m.s,2));
    expect(m.s.facts['c4.capture2']).toBe(true);
    expect(m.s.facts['c4.screenshotUpdate']).toBe(false);
    m.act(cancelEject);
    expect(m.s.volume.connected).toBe(true);
    expect(visibleFrame(m.s)).toBeUndefined();
  });
  it('cancels pending copy and only the original ever returns the annotation',()=>{
    const m=machine();
    m.act({set:{'c4.clip':true}});
    m.act(copyToTemp(m.s));m.advance(800);
    m.act({set:{'c4.copying':false},cancel:['c4.copy']});m.advance(6000);
    expect(m.s.facts['c4.copy']).toBeUndefined();
    m.act(copyToTemp(m.s));m.advance(1900);
    expect(m.s.facts['c4.copy']).toBe(true);
    m.act({open:'c4.inspect',set:{'c4.readOnce':true,'c4.source':'copy'}});
    m.act(readDetails(m.s));m.advance(3000);
    expect(m.s.facts['c4.annotation']).toBe('');
    expect(m.s.facts['c4.copyChecked']).toBe(true);
  });
  it('deferral keeps the connection and does not count as a restart',()=>{
    const m = machine();
    m.act({set:{'c4.shared':true,'c4.control':true,'c4.reminder':true}});
    m.act(deferUpdate);m.advance(599990);
    expect(m.s.facts['c4.shared']).toBe(true);
    expect(m.s.facts['c4.reminder']).toBe(false);
    m.advance(11);
    expect(m.s.facts['c4.reminder']).toBe(true);
    m.act(installUpdate(m.s));m.advance(5500);
    expect(m.s.facts['c4.updateCut']).toBe(true);
    expect(m.s.facts['c4.reboot']).toBe(3);
    expect(m.s.facts['c4.installed']).not.toBe(true);
    m.restore();m.advance(3200);
    expect(m.s.facts['c4.reboot']).toBe(4);
    m.advance(1800);
    expect(m.s.facts['c4.installed']).toBe(true);
    expect(m.s.facts['c4.control']).toBe(false);
    expect(m.s.facts['c4.shared']).toBe(false);
  });
});

function openFromDrive(m: ReturnType<typeof machine>) {
  m.act(openTabletPhoto(m.s,false));
  m.act(openTabletPhoto(m.s,true));
  m.act(showView(m.s,'start')); m.advance(2200);
}
describe('CH5 on the simulated tablet',()=>{
  it('continues the untouched note after reboot without inventing a screenshot or overriding saved text',()=>{
    const result={'c5.crashed':true,'c4.capture1':true,'c4.capture2':true};
    expect(deskNote({})).not.toContain('旧物处理');
    expect(deskNote(result)).toContain('旧物处理');
    expect(deskNote(result)).not.toContain('2012排查');
    expect(deskNote({...result,'c4.received2':true})).toContain('一张图');
    expect(deskNote({...result,'c4.received1':true,'c4.received2':true})).toContain('两张图');
    for(const saved of ['','我答应过要留着。'])expect(deskNote({...result,'note.c5.note.saved':saved})).toBe(saved);
  });
  it('requires the actual photo-read failure and a detached drive before recycle',()=>{
    const m=machine(5);
    expect(canRecycleTablet(m.s)).toBe(false);
    m.act({set:{'c5.crashed':true}});
    expect(canRecycleTablet(m.s)).toBe(false);
    m.act({volume:{connected:false}});
    expect(canRecycleTablet(m.s)).toBe(true);
  });
  it('distinguishes left Snap, left switch, right Charms, and the lock gesture',()=>{
    expect(swipe('left',330,0,1280)).toBe('snap');
    expect(swipe('left',90,0,1280)).toBe('switch');
    expect(swipe('left',8,200,1280)).toBe('cancel');
    expect(swipe('right',-90,10,1280)).toBe('charms');
    expect(swipe('right',180,10,1280)).toBe('cancel');
    expect(swipe('lock',80,-110,1280)).toBe('login');
    expect(swipe('lock',80,-30,1280)).toBe('cancel');
  });
  it('does not log attempted passwords, and does not set any anomaly on login',()=>{
    const m=machine(5);
    m.act(unlock('wrong password'));
    expect(m.s.facts['c5.view']).toBe('login');
    expect(JSON.stringify(m.s)).not.toContain('wrong password');
    m.act(unlock('0609'));
    expect(m.s.facts['c5.view']).toBe('desktop');
    expect(m.s.events.every(e=>e.actor==='player')).toBe(true);
  });
  it('requires opening both sources and returning to Start, and cancels unfinished tile updates',()=>{
    const m=machine(5);
    m.act(openTabletPhoto(m.s,false));m.act(showView(m.s,'start'));m.advance(800000);
    expect(m.s.facts['c5.tile']).toBeUndefined();
    m.act(openTabletPhoto(m.s,true));m.advance(700000);
    expect(m.s.facts['c5.tile']).toBeUndefined();
    m.act(showView(m.s,'start'));m.advance(1800);
    m.act(endPhoto(m.s));m.advance(9000);
    expect(m.s.facts['c5.tile']).toBeUndefined();
    m.act(openTabletPhoto(m.s,true));m.act(showView(m.s,'start'));
    m.act(endPhoto(m.s,true));m.advance(7000);
    expect(m.s.facts['c5.tile']).toBeUndefined();
    expect(openTabletPhoto(m.s,true)).toBeUndefined();
  });
  it('does not leave a hand in Reader or reschedule the shock after eject',()=>{
    const m=machine(5);openFromDrive(m);
    m.act(snap(m.s,'photos',430));m.advance(320);
    m.act(snap(m.s,'reader',320));m.advance(10000);
    expect(m.s.facts['c5.hand']).toBeUndefined();
    m.act(snap(m.s,'photos',430));m.advance(1200);
    expect(m.s.facts['c5.hand']).toBe(true);
    m.act(retryPhoto(m.s));m.advance(800);
    m.act(endPhoto(m.s,true));m.advance(10000);
    expect(m.s.facts['c5.crashed']).toBeUndefined();
    expect(retryPhoto(m.s)).toBeUndefined();
    expect(m.s.facts['c5.shot']).toBeUndefined();
  });
  it('allows another uncrashed drive-photo attempt after close and reconnect',()=>{
    const m=machine(5);openFromDrive(m);
    expect(m.s.facts['c5.tile']).toBe(true);
    m.act(endPhoto(m.s,true));
    expect(m.s.facts['c5.settled']).toBe(true);
    expect(faultActive(m.s)).toBe(false);
    m.act({volume:{connected:true}});
    m.act(openTabletPhoto(m.s,true));
    expect(m.s.facts['c5.settled']).toBe(false);
    expect(faultActive(m.s)).toBe(true);
    m.act(snap(m.s,'photos',430));m.advance(1200);
    expect(m.s.facts['c5.hand']).toBe(true);
    expect(retryPhoto(m.s)).toBeDefined();
  });
  it('restarts only on actual retry and preserves saved notes, battery and book position',()=>{
    const m=machine(5);openFromDrive(m);
    m.act({open:'c5.note',set:{'c5.page':69,'c5.charge':74,'note.c5.note.draft':'no','note.c5.note.saved':'yes'}});
    m.act(snap(m.s,'photos',330));m.advance(30000);
    expect(m.s.facts['c5.crashed']).toBeUndefined();
    m.act(retryPhoto(m.s));m.advance(540);m.restore();m.advance(1600);
    expect(m.s.facts['c5.view']).toBe('crash');
    expect(m.s.events.at(-1)?.actor).toBe('anomaly');
    expect(m.s.volume.connected).toBe(false);
    m.advance(7000);
    expect(m.s.facts['c5.view']).toBe('lock');
    expect(m.s.facts['note.c5.note.saved']).toBe('yes');
    expect(m.s.facts['note.c5.note.draft']).toBeNull();
    expect(m.s.facts['c5.page']).toBe(69);
    expect(m.s.facts['c5.charge']).toBe(74);
  });
});

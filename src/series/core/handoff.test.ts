import {describe,expect,it,vi} from 'vitest';
import {createRuntime} from './runtime';
import {emptyStory,episodeEra} from './story';
import {canWrite} from './save';
import type {Episode,StoryState} from './types';
import {episodes as school} from '../early/episodes';
import {chapter4} from '../remote/episodes';
import {episodes as parcel} from '../tablet/episodes';
import {episodes as sync} from '../sync/episodes';
import {episodes as recovery} from '../recovery/episodes';
import {invitation,takeFrame,ready,unplug} from '../remote/story';
import {unshare} from '../tablet/model';
import {displayTime} from '../recovery/model';
import {opening} from '../player/chapters';

const all=[...school,chapter4,...parcel,...sync,...recovery];
const enter=(s:StoryState,episode:Episode)=>createRuntime(s,episode,{request:vi.fn(),sound:vi.fn()},true);
const predecessor=(n:3|4|5|6|7|8)=>({...emptyStory('case'),chapter:n,finished:true,revision:55,volume:{id:'USB-20080609-80G',label:'相机备份',anchor:'disk' as const,connected:false,files:['班级.JPG']}});

describe('real episode handoffs',()=>{
  it('presents old UTC journals in China time and never rewinds the system after an upgrade',()=>{
    expect(displayTime('2008-06-06T14:30:00.035Z')).toBe('2008-06-06 22:30:00');
    expect(displayTime('2008-06-09T03:11:00+08:00')).toBe('2008-06-09 03:11:00');
    const s=predecessor(7);
    s.events.push({at:'2026-06-09T16:30:02+08:00',seq:1,chapter:7,type:'chapter.complete',actor:'system',detail:''});
    const upgraded=enter(s,recovery[0]).current();expect(upgraded.at).toBe('2026-06-09T16:30:02+08:00');
    expect(opening(s).at).toBe(upgraded.at);
  });
  it('keeps the same diary, one transfer, one migration and a single final authority across all eight entries',()=>{
    let s=emptyStory('full-run',{'c1.diary':'你是谁？','c1.diaryAvailable':true});
    expect(all.map(e=>e.chapter)).toEqual([2,3,4,5,6,7,8,9]);
    for(const ep of all){
      const cover=opening(s);
      expect(cover).toMatchObject({chapter:ep.chapter,era:ep.era,title:ep.title,fresh:true});
      expect(cover.at.slice(0,16)).toBe(ep.at.slice(0,16));
      const r=enter(structuredClone(s),ep);
      expect(r.current().chapter).toBe(ep.chapter);expect(ep.era).toBe(episodeEra[ep.chapter]);
      expect(canWrite(s,r.current())).toBe(true);
      const appIds=r.describe(r.current()).apps.map(app=>app.id);
      expect(new Set(appIds).size).toBe(appIds.length);
      for(const win of r.current().windows)expect(appIds).toContain(win.id);
      expect(r.current().volume.connected).toBe(false);
      expect(r.current().facts['c1.diary']).toBe('你是谁？');
      if(ep.chapter===2){r.act({volume:{label:'这年夏天',connected:true,files:['毕业合影.jpg']}});r.act({commit:'transfer'});}
      if(ep.chapter===3)r.act({set:{'c3.word.saved':true,'c3.word.saved.title':'收工以后'}});
      if(ep.chapter===4){expect(appIds).toContain('c3.yearbook');r.act({set:{'c4.capture1':true,'c4.received1':false}});}
      if(ep.chapter===5){expect(r.current().facts).toMatchObject({'c5.ch4Screenshot1':true,'c5.ch4Received1':false,'c5.ch4Screenshot2':false});}
      if(ep.chapter===7){r.act({volume:{connected:true},set:{'c7.rescued':true,'c7.online':false}});r.act({commit:'migration'});}
      if(ep.chapter===8){expect(r.current().online).toBe(false);r.act({volume:{connected:true},set:{'c8.online':false}});expect(r.current().volume.connected).toBe(false);}
      if(ep.chapter===9){
        expect(r.current().online).toBe(false);expect(r.current().facts['c7.rescued']).toBe(true);
        r.act({set:{'c9.confirming':'restore'}});r.act({commit:'restore'});expect(r.current().ending).toBeUndefined();
        r.act({set:{'c9.originalOpened':true,'c9.reflectionSeen':true,'c9.questionRead':true,'c9.memoryRead':true,'c9.identitySaved':true,'c9.returnRead':true}});
        r.act({commit:'restore'});r.act({commit:'clean'});expect(r.current().ending).toBe('restore');
      }
      r.act({complete:true});s=r.current();expect(s.finished).toBe(true);expect(s.volume.label).toBe('这年夏天');expect(s.volume.files).toContain('毕业合影.jpg');
    }
    expect(s.events.filter(e=>e.type==='xp.transfer')).toHaveLength(1);expect(s.events.filter(e=>e.type==='volume.migration')).toHaveLength(1);
    expect(s.events.filter(e=>e.type==='session.start')).toHaveLength(8);expect(s.volume.anchor).toBe('restored');
  });
  it('never captures a private, obscured or paused window and never shares again on reconnect',()=>{
    const machine=enter(predecessor(3),chapter4),state=machine.current;
    machine.act(invitation(state())!);expect(state().facts['c4.shared']).toBeFalsy();
    machine.act({volume:{connected:true},set:{'c4.source':'original','c4.tab':'details','c4.annotation':'大勇'},open:'c4.inspect'});
    expect(takeFrame(state(),1)).toBeUndefined();machine.act({set:{'c4.shared':true,'c4.control':true}});
    expect(takeFrame(state(),1)).toBeDefined();machine.context().open('c4.qq');expect(takeFrame(state(),1)).toBeUndefined();
    expect(unplug(state())?.set?.['c4.ejectState']).toBe('busy');machine.context().open('c4.inspect');
    machine.act({set:{'c4.paused':true}});expect(takeFrame(state(),1)).toBeUndefined();machine.act({set:{'c4.paused':false}});
    machine.act(takeFrame(state(),1)!);expect(takeFrame(state(),1)).toBeUndefined();expect(state().facts['c4.received1']).toBeFalsy();
    machine.onNetwork();machine.onNetwork();expect(state().facts['c4.control']).toBe(false);expect(state().facts['c4.shared']).toBe(false);
    machine.act(unshare());expect(ready(state())).toBe(false);machine.describe(state()).onPower?.();expect(state().finished).toBeFalsy();
  });
  it('does not re-create a missing screenshot, or a cleared history when the next system starts',()=>{
    const game=enter(predecessor(4),all.find(e=>e.chapter===5)!);
    expect(game.current().facts['c5.ch4Screenshot1']).toBe(false);game.act({clearLog:true});game.act({complete:true});
    const next=enter(game.current(),sync[0]).current();expect(next.events.every(e=>e.chapter>=5)).toBe(true);
    expect(next.events.some(e=>e.type==='session.start'&&e.chapter===5)).toBe(false);expect(next.facts['system.logCleared']).toBe(true);
  });
});

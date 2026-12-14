import {describe,expect,it,vi} from 'vitest';
import type {Effect, Episode, StoryState} from './types';
import {activeWindow,advanceClock,applyEffect,emptyStory,enterEpisode,storyStamp,type Environment} from './story';
import {canWrite} from './save';
import {createRuntime} from './runtime';
import {GameClock} from '../../engine/gameClock';

const env:Environment={era:'xp',apps:()=>['chat','copy','diary'].map(id=>({id,title:id,icon:'file',render:()=>null}))};
const ep:Episode={chapter:2,era:'xp',at:'2008-06-09T01:26:00+08:00',intro:'',title:'考完',start:()=>({open:['chat','copy']}),desktop:s=>({apps:env.apps(s.state)})};
function fresh(){return enterEpisode(emptyStory('test'),ep,env);}
function update(s:StoryState,e:Effect){return applyEffect(s,e,env);}

describe('opening the next computer',()=>{
  it('advances to the earliest plausible reply time without rewinding a slow reader',()=>{
    const early=update(fresh(),{noEarlierThan:'2008-06-09T01:41:00+08:00',message:{thread:'a',from:'大勇',text:'到了'}});
    expect(early.threads.a.messages[0].at).toBe('2008-06-09T01:41:00+08:00');
    const slow=advanceClock(early,45000,env);
    expect(storyStamp(update(slow,{noEarlierThan:'2008-06-09T01:40:00+08:00'}))).toBe('2008-06-09T01:41:45+08:00');
  });
  it('keeps the tray, message and event on the same side of the 03:11 transfer',()=>{
    const s=update(fresh(),{at:'2008-06-09T03:08:00+08:00',volume:{connected:true}});
    const reply=update(advanceClock(s,74111,env),{message:{thread:'qq.yong',from:'大勇',text:'还有几张？'}});
    expect(reply.threads['qq.yong'].messages[0].at).toBe('2008-06-09T03:09:14+08:00');
    expect(reply.events.at(-1)?.at).toBe(storyStamp(reply));
    const waiting=advanceClock(reply,600000,env);
    expect(storyStamp(waiting)).toBe('2008-06-09T03:10:59+08:00');
    expect(waiting.volume.anchor).toBe('none');
    const committed=update(waiting,{commit:'transfer'});
    expect(committed.events.at(-1)?.at).toBe('2008-06-09T03:11:00+08:00');
    expect(storyStamp(advanceClock(committed,4000,env))).toBe('2008-06-09T03:11:04+08:00');
  });
  it('preserves the label, files, draft and the only transfer after interruption',()=>{
    let s=fresh();
    expect(activeWindow(s.windows)).toBe('copy');
    const queue={id:'failure',remaining:3000,effect:{commit:'transfer',ifConnected:true,ifOpen:'copy'}} as const;
    expect(update(s,{commit:'transfer'})).toBe(s);
    s=update(s,{volume:{label:'小默的相册',connected:true,files:['操场.jpg']},draft:{thread:'qq.yong',text:'等一下'},schedule:[queue]});
    s=advanceClock(s,2600,env);s=update(s,{close:'copy'});s=update(s,{open:'copy'});
    expect(advanceClock(s,4000,env).volume.anchor).toBe('none');
    s=update(s,{schedule:[queue]});s=advanceClock(s,1400,env);s=structuredClone(s);s=advanceClock(s,1600,env);
    expect(s.at).toBe('2008-06-09T03:11:00+08:00');expect(s.volume.anchor).toBe('disk');
    expect(update(s,{commit:'transfer'})).toBe(s);
    s=update(s,{complete:true});
    const next=enterEpisode(s,{...ep,chapter:3,era:'win7',at:'2012-05-21T20:00:00+08:00'},env);
    expect(next.volume).toMatchObject({label:'小默的相册',connected:false,files:['操场.jpg'],anchor:'disk'});
    expect(next.threads['qq.yong'].draft).toBe('等一下');
    expect(next.events.filter(e=>e.type==='xp.transfer')).toHaveLength(1);
    expect(enterEpisode(next,ep,env)).toBe(next);
  });
  it('neither resends canceled messages nor calls a system or anomaly action a player send',()=>{
    const message={thread:'wx.sun',text:'等一下',from:'陈默'};
    let s=update(fresh(),{schedule:[{id:'send',remaining:500,effect:{ifOnline:true,message,actor:'anomaly'}}]});
    s=update(update(s,{online:false}),{online:true});s=advanceClock(s,600,env);
    expect(s.threads['wx.sun']).toBeUndefined();
    s=update(s,{message,actor:'anomaly'});expect(s.events.at(-1)?.actor).toBe('anomaly');
    s=update(s,{clearLog:true});expect(s.events).toEqual([]);expect(s.threads['wx.sun'].messages).toHaveLength(1);
    s=update(s,{message});expect(s.events.at(-1)?.actor).toBe('player');
  });
  it('stops chained appointments while paused, replaces duplicate timer IDs and discards callbacks on detach',()=>{
    const r=createRuntime(emptyStory('timer'),ep,{request:vi.fn(),sound:vi.fn()},true);
    vi.useFakeTimers();
    const clock=new GameClock({visibility:null}),detach=r.attach(clock);
    try {
      r.act({schedule:[{id:'one',remaining:100,effect:{set:{discarded:true}}}]});
      r.act({schedule:[{id:'one',remaining:200,effect:{set:{first:true},schedule:[{id:'two',remaining:300,effect:{set:{last:true}}}]}}]});
      vi.advanceTimersByTime(120);r.setPaused(true);vi.advanceTimersByTime(6000);
      expect(r.current().facts).toEqual({});r.setPaused(false);vi.advanceTimersByTime(380);
      expect(r.current().facts).toEqual({first:true,last:true});
      r.act({schedule:[{id:'next',remaining:100,effect:{set:{stale:true}}}]});
      detach();vi.advanceTimersByTime(1000);expect(r.current().facts.stale).toBeUndefined();
    } finally {clock.dispose();vi.useRealTimers();}
  });
  it.each(['clean','restore'] as const)('checks evidence, confirmation and single authority for %s',choice=>{
    const base=fresh();base.chapter=7;base.volume.anchor='disk';base.volume.connected=true;
    const migrated=update(base,{commit:'migration'});expect(migrated.volume.anchor).toBe('old');
    expect(update(migrated,{volume:{connected:true}}).volume.connected).toBe(false);
    const s:StoryState={...migrated,chapter:9};
    expect(update(s,{commit:choice})).toBe(s);
    const evidence=Object.fromEntries(['originalOpened','reflectionSeen','questionRead','memoryRead','identitySaved','returnRead'].map(k=>['c9.'+k,true]));
    const review=update(s,{set:{...evidence,'c9.confirming':choice}});
    expect(applyEffect(review,{commit:choice,actor:'player'},env,'system')).toBe(review);
    expect(update(review,{commit:choice,actor:'anomaly'})).toBe(review);
    const final=update(review,{commit:choice});expect(final.ending).toBe(choice);
    expect(update(final,{commit:choice==='clean'?'restore':'clean'})).toBe(final);
    expect(canWrite(final,{...review,revision:final.revision+200})).toBe(false);
    expect(canWrite(final,update(final,{complete:true}))).toBe(true);
  });
});

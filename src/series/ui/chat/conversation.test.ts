import { describe, expect, it, vi } from 'vitest';
import { advanceClock, applyEffect, emptyStory, type Environment } from '../../core/story';
import type { Message } from '../../core/types';
import { matchPhrase, mergeEffects, outgoing, timeline } from './conversation';

const person = {thread:'qq.yong', name:'大勇'};
const phrase = {text:'九点老地方。',aliases:['行，九点见！'],reply:['行。','来之前给我打个电话，别再白跑一趟。']};
const env = (): Environment => ({era:'xp', apps:()=>[], play:vi.fn()});

describe('desktop conversations',()=>{
  it.each(['qq.class','qq.yong'])('merges %s archive by timestamp without rewriting either source',thread=>{
    const history = [{from:'大勇',text:'昨晚',at:'2008-06-08T23:30:00+08:00'},
      {from:'大勇',text:'凌晨',at:'2008-06-09T00:50:00+08:00'}];
    const messages:Message[] = [
      {id:'ch1',from:'陈默',text:'考前',at:'2008-06-06T14:31:00.618Z'},
      {id:'a',from:'大勇',text:'第一句',at:'2008-06-09T01:26:00+08:00'},
      {id:'b',from:'大勇',text:'第二句',at:'2008-06-08T17:26:00Z'},
    ];
    const before = structuredClone({history,messages});
    expect(timeline(thread,history,messages).map(m=>m.text)).toEqual(['考前','昨晚','凌晨','第一句','第二句']);
    expect({history,messages}).toEqual(before);
  });

  it('preserves the typed text while matching aliases and Chinese punctuation',()=>{
    const typed = '  行, 九点见！ ';
    expect(matchPhrase([phrase],typed)).toBe(phrase);
    expect(matchPhrase([phrase],'九点老地方')).toBe(phrase);
    expect(matchPhrase([phrase],'九点老地方是哪儿？')).toBeUndefined();
    expect(matchPhrase([{text:'？'}],'！')).toBeUndefined();
    const base = emptyStory('alias');
    const after = applyEffect(base,outgoing(base,person,typed,'qq',phrase),env());
    expect(after.threads[person.thread].messages[0].text).toBe(typed);
  });

  it('keeps unmatched text and phrases without an explicit reply silent',()=>{
    const environment=env();
    for (const value of [undefined, {text:'好的'}, {text:'好的',reply:[]}, {text:'好的',reply:'  '}]) {
      const start=emptyStory('free');
      const state=applyEffect(start,outgoing(start,person,'好的','qq',value),environment);
      expect(state.queue).toEqual([]);
      expect(advanceClock(state,60_000,environment).events.map(e=>e.type)).toEqual(['message.sent']);
    }
    expect(environment.play).not.toHaveBeenCalled();
  });

  it('journals exactly once, notifies when each reply arrives, and cancels outstanding replies on disconnect',()=>{
    const environment=env();
    const start=emptyStory('sound');
    const sent=applyEffect(start,outgoing(start,person,phrase.text,'qq',phrase),environment);
    expect(sent.events.map(e=>e.type)).toEqual(['message.sent']);
    expect(sent.queue[1].remaining-sent.queue[0].remaining).toBeGreaterThan(sent.queue[0].remaining);
    expect(sent.threads[person.thread].draft).toBe('');
    const waiting=advanceClock(sent,sent.queue[0].remaining-1,environment);
    expect(environment.play).not.toHaveBeenCalled();
    const one=advanceClock(waiting,1,environment);
    expect(one.events.at(-1)?.type).toBe('message.received');
    expect(environment.play).toHaveBeenCalledWith('qq');
    const offline=applyEffect(one,{online:false},environment);
    const restored=advanceClock(applyEffect(offline,{online:true},environment),30_000,environment);
    expect(restored.threads[person.thread].messages.map(m=>m.text)).toEqual([phrase.text,phrase.reply[0]]);
    expect(environment.play).toHaveBeenCalledTimes(1);
  });

  it('keeps names out of message text and attributes class replies to their speaker',()=>{
    const environment=env(), group={thread:'qq.class',name:'高三（3）班'};
    const state=applyEffect(emptyStory('class'),{message:{thread:group.thread,from:'陶晓雯',text:'睡了吗？'}},environment);
    const lines=outgoing(state,group,'没有','qq',{text:'没有',reply:['好吧。','郭磊：我也没睡。']});
    const after=advanceClock(applyEffect(state,lines,environment),20000,environment);
    expect(after.threads[group.thread].messages.slice(-2).map(m=>[m.from,m.text])).toEqual([['陶晓雯','好吧。'],['郭磊','我也没睡。']]);
    expect(outgoing(state,person,'号码','qq',{text:'号码',reply:'大勇：我晚点发。'}).schedule?.[0].effect.message).toMatchObject({from:'大勇',text:'我晚点发。'});
  });

  it('retains both chapter effects and the single composer draft when merging sends',()=>{
    const start=emptyStory('compose');
    const effect=outgoing(start,person,phrase.text,'wechat',{...phrase, effect:{set:{'c2.accepted':true}}});
    const merged=mergeEffects(effect,{draft:{thread:'other',text:'不应覆盖'},set:{'c2.typed':true},schedule:[{id:'chapter',remaining:100,effect:{set:{'c2.done':true}}}]});
    expect(merged.draft).toEqual({thread:person.thread,text:''});
    expect(merged.set).toEqual({'c2.accepted':true,'c2.typed':true});
    expect(merged.schedule).toHaveLength(3);
    expect(merged.schedule?.[0].effect.sound).toBe('wechat');
  });
});

import { describe, expect, it } from 'vitest';
import { advanceClock, applyEffect, emptyStory, type Environment } from '../core/story';
import type { StoryState } from '../core/types';
import { decisionReady, finalAction, identity, memory, question, readReply, removeSession, respondTo, saveSession, sessionPath } from './session';
import { SESSION_DOCUMENT_PATH, WINDOWS_OLD_DOCS, canReadRecoveryFile, readLegacyEventSnapshot } from './model';

const env:Environment={era:'win11',apps:()=>[]};
function current():StoryState {
  const state=emptyStory('new-dialogue',{'c9.originalOpened':true,'c9.reflectionSeen':true,'c8.storage.freedMB':1784,'c8.recovery.deletedFiles':['unfinished-text','session-2008','recovery-index'],'c9.session.filePresent':true});
  state.volume.anchor='old';state.chapter=9;
  return state;
}
function ask(state:StoryState,line:string){
  const prior=String(state.facts['c9.session.loadedText']??'');
  const saved=applyEffect(state,saveSession(state,`${prior}\n${line}`,prior,SESSION_DOCUMENT_PATH)!,env);
  expect(readReply(saved.facts)).toBeUndefined();
  const changed=advanceClock(saved,2500,env);
  expect(changed.facts['c9.session.loadedText']).toBe(`${prior}\n${line}`);
  const read=readReply(changed.facts);
  expect(read).toBeDefined();
  return applyEffect(changed,{set:read},env);
}

describe('editable, player-driven old-system session',()=>{
  it('indents each incoming line and leaves the local lines alone',()=>{
    const s=ask(current(),question);
    expect(s.facts['c9.session.loadedText']).toContain(`\n${question}\n\n　　我没有醒。`);
    expect(s.facts['c9.session.loadedText']).toContain('\n　　你呢？');
    expect(s.facts['c9.questionRead']).toBe(true);
  });

  it('remembers the missed appointment only on that path and requires a real copy of the family picture',()=>{
    for(const missed of [false,true]){
      const s=current();s.facts['c2.missedMeeting']=missed;
      const box=ask(s,'大勇后来去找那个盒子了吗？');
      expect(box.facts['c9.session.lastReply']).toContain('下楼了吗');
      expect(ask(box,missed?'没有。他在楼下等了十几分钟。':'没下楼。我们那天没去。').facts['c9.session.lastReply']).toContain(missed?'等那么久':'没白等');
      expect(ask(box,'没有，我睡过了。').facts['c9.session.lastReply']).toContain('那他呢');
      expect(ask(box,'后来我也没敢问他。').facts['c9.session.lastReply']).toContain('红弹珠');
    }
    const mother=ask(ask(current(),'我一直在照顾爸妈。'),'我找一下。');
    expect(mother.facts['c9.session.lastReply']).toBe('她现在还上班吗？');
    expect(ask(mother,'早不去了。现在每周三跟楼下的阿姨去花市。').facts['c9.session.lastReply']).toBe('我想看看她。');
    expect(ask(mother,'春天_花市.jpg').facts['c9.session.lastReply']).not.toContain('白');
    mother.facts['c9.session.familyCopied']=true;
    const family=ask(mother,'春天_花市.jpg');
    expect(family.facts['c9.session.lastReply']).toContain('白');
    expect(ask(family,'拍完她就让我删，说显老。').facts['c9.session.lastReply']).toBe('这张先别删。');
    expect(decisionReady(family)).toBe(false);
  });
  it('answers the player’s observation and location without deciding who is in the glass',()=>{
    const observed=ask(current(),'合照里有六个人，玻璃里只有五个人。空椅子是谁的？');
    expect(observed.facts['c9.session.lastReply']).toContain('在哪儿');
    const answered=ask(observed,'最左边，那个穿蓝衣服的男生背后。');
    expect(answered.facts['c9.session.lastReply']).toContain('靠窗');
    expect(answered.facts['c9.identitySaved']).toBeUndefined();
    expect(ask(answered,'我看了，盘显示无介质。').facts['c9.session.lastReply']).toContain('再看见字');
    expect(decisionReady(answered)).toBe(false);
  });
  it('allows empty documents and whitespace edits without sending a stale line back',()=>{
    const s=ask(current(),question);
    expect(s.facts['c9.session.lastReply']).toContain('你醒过来的时候在哪儿');
    expect(readReply({'c9.session.revision':2,'c9.session.loadedRevision':1,'c9.session.lastReplyKind':'question',
      'c9.session.document':'那时我没有在桌前醒来。我还留在那块 80G 外接盘里；之后你在桌前做什么，我看不见，除非你现在写给我。'})?.['c9.questionRead']).toBe(true);
    const prior=String(s.facts['c9.session.loadedText']);
    for(const text of ['',prior+'\n',prior+'  ',prior.replace('蓝屏','那次蓝屏'),question]){
      const saved=saveSession(s,text,prior,SESSION_DOCUMENT_PATH);
      expect(saved?.set?.['c9.session.loadedText']).toBe(text);
      expect(saved?.schedule).toBeUndefined();
      const later=advanceClock(applyEffect(s,saved!,env),3500,env);
      expect(readReply(later.facts)).toBeUndefined();
      expect(later.facts['c9.session.document']).toBe(text);
    }
  });
  it('accepts a conversation phrased in the player’s own words while keeping the evidence gates',()=>{
    const claim='你被困在盘里，我在电脑前醒来，我们不是同一个人。';
    expect(respondTo(claim,current().facts).kind).not.toBe('identity');
    const s=ask(ask(current(),'蓝屏后你去哪儿了？'),'我当时醒在电脑前。');
    expect(s.facts['c9.questionRead']).toBe(true);
    expect(s.facts['c9.memoryRead']).toBe(true);
    for(const wrong of ['你在桌前醒来，我在盘里，我们是两个人','我没在桌前醒来，你还在盘里，我们是两个人','我们是两个陈默','你被困在盘里，我在电脑前醒来，我们是两个人吗？']){
      expect(respondTo(wrong,s.facts).kind).not.toBe('identity');
    }
    expect(decisionReady(ask(s,claim))).toBe(true);
  });
  it('accepts fresh questions even when both exports and the original text are gone',()=>{
    let s=current();
    expect(canReadRecoveryFile(s,'unfinished-text')).toBe(false);
    expect(readLegacyEventSnapshot(s)).toEqual([]);
    s=ask(s,question);expect(s.facts['c9.questionRead']).toBe(true);
    s=ask(s,memory);expect(s.facts['c9.memoryRead']).toBe(true);
    s=ask(s,'我也是。');expect(decisionReady(s)).toBe(false);
    s=ask(s,identity);expect(decisionReady(s)).toBe(true);
    expect(s.facts['c9.session.document']).toContain('我能不能回去。');
  });
  it('does not accept an identity catchphrase or an unsupported photograph as evidence',()=>{
    const s=ask(ask(current(),question),memory);
    expect(decisionReady(ask(s,'两段不同的经历'))).toBe(false);
    expect(decisionReady(ask({...s,facts:{...s.facts,'c9.reflectionSeen':false}},identity))).toBe(false);
    expect(respondTo('春天_花市.jpg',{}).text).not.toContain('白');
    expect(respondTo('春天_花市.jpg',{'c9.session.familyCopied':true}).text).toContain('白');
    expect(respondTo('没事了',{}).text).not.toContain('不是我写的');
  });
  it('preserves a draft while the external reply arrives and cancels the reply if the file is removed',()=>{
    const s=current();
    const pending=applyEffect(s,saveSession(s,question,'',SESSION_DOCUMENT_PATH)!,env);
    const editing=applyEffect(pending,{set:{'c9.session.draft':'未保存'}},env);
    const updated=advanceClock(editing,1800,env);
    expect(updated.facts['c9.session.draft']).toBe('未保存');
    expect(updated.facts['c9.questionRead']).toBeUndefined();
    expect(saveSession(updated,'未保存',question,SESSION_DOCUMENT_PATH)).toBeUndefined();
    const removed=advanceClock(applyEffect(pending,{set:removeSession()},env),2500,env);
    expect(removed.facts['c9.session.document']).toBeNull();
  });
  it('clears backed-up drafts on deletion and tracks the real path of a new text file',()=>{
    const created=applyEffect(current(),{set:{'c9.session.fileName':'第二份.txt','c9.session.draftBackup':'删除时不得保留'}},env);
    expect(sessionPath(created)).toBe(`${WINDOWS_OLD_DOCS}\\第二份.txt`);
    const deleted=applyEffect(created,{set:removeSession()},env);
    expect(sessionPath(deleted)).toBeUndefined();
    expect(deleted.facts['c9.session.draftBackup']).toBeNull();
    const reopened=applyEffect(deleted,{set:{'c9.session.fileName':'新的会话.txt','c9.session.filePresent':true}},env);
    expect(sessionPath(reopened)).toBe(`${WINDOWS_OLD_DOCS}\\新的会话.txt`);
  });
  it.each(['clean','restore'] as const)('requires matching confirmation, ends all replies and enforces the %s consequences',choice=>{
    const s=ask(ask(ask(current(),question),memory),identity);
    expect(finalAction(s,choice).commit).toBeUndefined();
    const reviewed=applyEffect(s,{set:{'c9.confirming':choice}},env);
    const ended=applyEffect(reviewed,finalAction(reviewed,choice),env);
    expect(ended.ending).toBe(choice);
    expect(ended.facts['c8.storage.freedMB']).toBe(choice==='clean'?44584:1784);
    expect(saveSession(ended,'还能看见吗？','',SESSION_DOCUMENT_PATH)).toBeUndefined();
    expect(ended.facts['c9.session.document']).toBeNull();
    expect(ended.finished).toBeFalsy();
  });
});

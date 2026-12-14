import { describe, expect, it } from 'vitest';
import { CH1_QQ_STORY } from '../chapters/ch01/qqStory';
import { createComputerStore } from './computerStore';
import { getOoConversation, getOoQuickReplies, isOoContactOnline, LOCAL_ACCOUNT } from './computerTypes';
import type { ComputerEvent, ComputerRuntime, OoAttachment, OoAttachmentKind, OoConversationId } from './computerTypes';
import { GameClock } from './gameClock';

function fixture(options: { story?: boolean; guard?: () => boolean } = {}) {
  let now = 0, nextId = 1;
  const timers = new Map<number, { at: number; callback: () => void }>();
  const clock = new GameClock({ visibility: null, driver: {
    now: () => now,
    setTimeout: (callback, delay) => { const id = nextId++; timers.set(id, { at: now + delay, callback }); return id; },
    clearTimeout: handle => { timers.delete(handle as number); },
  } });
  function advance(ms: number) {
    const until = now + ms;
    let ticks = 0;
    for (;;) {
      const next = [...timers].filter(([, task]) => task.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      if (++ticks > 20000) throw new Error('Unexpected scheduling loop');
      now = next[1].at; timers.delete(next[0]); next[1].callback();
    }
    now = until;
  }
  const store = createComputerStore(), events: ComputerEvent[] = [];
  const runtime: ComputerRuntime = { clock, onEvent: event => events.push(event), ...(options.story === false ? {} : { story: CH1_QQ_STORY }), canDeliver: options.guard };
  let unbind = store.getState().bind(runtime);
  const state = () => store.getState();
  function desktop() { state().boot(); advance(3300); state().loginUser(); advance(1400); }
  function connect() { state().connect(null); advance(2100); }
  function login() { state().launchOo(); state().loginOo(LOCAL_ACCOUNT.ooPassword); advance(2100); }
  function start() { desktop(); connect(); login(); }
  function rebind() { unbind(); unbind = state().bind(runtime); }
  function messageIds() { return state().oo.messages.map(message => message.id); }
  function incoming(conversation?: OoConversationId) { return state().oo.messages.filter(message => message.sender !== 'self' && (!conversation || (message.conversationId ?? 'akai') === conversation)); }
  return { store, state, events, clock, advance, desktop, connect, login, start, rebind, messageIds, incoming };
}
function attachment(kind: OoAttachmentKind): OoAttachment {
  return { fileId: kind + '-fixture', name: kind + '.jpg', bytes: 1000, mime: 'image/jpeg', sha256: 'a'.repeat(64), kind };
}

describe('CH1 camera boundaries', () => {
  function ring() {
    const f = fixture(); f.start(); f.advance(42000); f.state().readMessages();
    f.state().sendAttachment(attachment('class-photo'));
    for (let i = 0; i < 50; i++) { f.advance(1000); f.state().readMessages(); }
    expect(f.state().oo.camera?.request).toBe('waiting');
    return f;
  }
  it('does not turn a declined invitation and a local test into witnesses', () => {
    const f = ring();
    f.state().cameraAction('decline'); f.state().cameraAction('accept');
    expect(f.state().oo.camera?.mode).toBe('closed');
    f.state().cameraAction('test'); f.state().cameraAction('smile'); f.state().cameraAction('inspect'); f.state().cameraAction('frozen');
    f.state().cameraAction('hangup'); f.state().cameraAction('test'); f.advance(50000);
    expect(f.state().oo.camera).toMatchObject({ phase: 'return', frozen: 'local', smile: 'local' });
    expect(f.incoming().filter(m => m.video)).toHaveLength(1);
    expect(f.incoming().some(m => m.text.includes('你笑什么'))).toBe(false);
    expect(f.events.filter(e => e.type === 'oo.video.frozen').map(e => e.payload.witnessed)).toEqual([false]);
    f.clock.dispose();
  });
  it('remembers a real shared frame, rejects late callbacks and preserves declined evidence', () => {
    const f = ring(); f.state().cameraAction('accept'); f.advance(6000);
    f.state().cameraAction('smile'); f.advance(5000); f.state().cameraAction('expand');
    const shot = f.state().oo.camera!.shot;
    f.state().cameraProgress(shot, 1840);
    const before = f.state().snapshot(); expect(before.oo.camera?.elapsedMs).toBe(1840);
    f.state().hydrate(before); f.rebind(); f.state().cameraAction('frozen', shot); f.state().cameraAction('frozen', shot);
    f.state().cameraAction('hangup'); f.advance(15000);
    expect(f.incoming().filter(m => m.video === 'still')).toHaveLength(1);
    expect(f.events.filter(e => e.type === 'oo.video.frozen').map(e => [e.actor,e.payload.witnessed])).toEqual([['anomaly',true]]);
    f.state().cameraAction('dismissStill'); f.state().saveCameraStill('wrong');
    f.state().hydrate(f.state().snapshot()); f.advance(10000);
    expect(f.state().oo.camera?.fileId).toBeUndefined(); expect(f.state().oo.camera?.still).toBe('declined');
    f.clock.dispose();
  });
  it.each(['disconnect','signOutOo','exitOo','standby','powerOff'] as const)('ends the actual transmission on %s before the close-up', action => {
    const f = ring(); f.state().cameraAction('accept'); f.advance(6000); f.state().cameraAction('smile');
    f.state().cameraAction('expand'); const shot = f.state().oo.camera!.shot;
    f.state()[action](); f.state().cameraAction('frozen', shot); f.advance(16000);
    expect(f.state().oo.camera?.mode).toBe('closed');
    expect(f.state().oo.camera?.frozen).toBeUndefined();
    expect(f.incoming().filter(m => m.video === 'still')).toHaveLength(0);
    f.clock.dispose();
  });
  it('keeps the remote smile and private freeze distinct after hanging up', () => {
    const f = ring(); f.state().cameraAction('accept'); f.advance(6000); f.state().cameraAction('smile'); f.advance(7000);
    f.state().cameraAction('hangup'); f.state().cameraAction('test'); f.state().cameraAction('frozen'); f.advance(20000);
    expect(f.state().oo.camera).toMatchObject({ smile:'call', frozen:'local' });
    expect(f.incoming().filter(m => m.text === '你笑什么')).toHaveLength(1);
    expect(f.incoming().some(m => m.video === 'still')).toBe(false); f.clock.dispose();
  });
  it('follows the early photo exchange with quieter words about the practice after the call', () => {
    const f = fixture(); f.start(); f.advance(42000); f.state().readMessages();
    f.state().sendAttachment(attachment('class-photo')); f.advance(13000);
    f.state().sendQuickReply('photo-banter','akai'); f.advance(6500);
    f.state().sendQuickReply('photo-center','akai'); f.advance(9000);
    f.state().cameraAction('accept'); f.advance(6000); f.state().cameraAction('smile'); f.advance(1700);
    f.state().setDraft('是吗'); f.state().sendMessage(); f.advance(14000);
    expect(f.incoming().some(m=>m.text.includes('盲打') || m.text.includes('小窗放大'))).toBe(false);
    f.state().cameraAction('expand'); f.state().cameraAction('frozen'); f.advance(6000);
    f.state().cameraAction('hangup'); f.advance(16000); f.state().readMessages(); f.advance(40000);
    expect(f.incoming().some(m=>m.text.includes('我一直听到最后'))).toBe(true);
    expect(f.incoming().some(m=>m.text.includes('笑死'))).toBe(false); f.clock.dispose();
  });
});

describe('injected CH1 ordinary conversations', () => {
  it('retires photo intentions during a transfer and keeps them retired after completion, including reload', () => {
    const f = fixture(); f.start(); f.advance(42000);
    const available = () => getOoQuickReplies(f.state().oo, 'akai').map(reply => reply.id);
    expect(available()).toContain('photo-looking');
    const id = f.state().sendAttachment(attachment('class-photo'))!;
    expect(available()).not.toContain('photo-looking');
    f.state().cancelAttachment(id); expect(available()).toContain('photo-looking');
    f.state().sendAttachment(attachment('class-photo')); f.advance(1200);
    expect(available()).not.toContain('photo-looking');
    const snapshot = f.state().snapshot(); f.state().hydrate(snapshot); f.rebind();
    expect(available()).not.toContain('photo-looking'); f.clock.dispose();
  });
  it('does not ask again when the player sends the class photo before the request', () => {
    const f = fixture(); f.start(); f.state().sendAttachment(attachment('class-photo')); f.advance(60000);
    expect(f.incoming().some(message => message.id.includes(':photo-request:'))).toBe(false);
    expect(f.incoming().some(message => message.text === '对，就这张。谢了！')).toBe(true); f.clock.dispose();
  });
  it('recognizes typed replies in their conversation and stage without rewriting the player text', () => {
    const f = fixture(); f.start();
    f.state().setDraft('我找找'); f.state().sendMessage(); f.advance(5000);
    expect(f.incoming().some(message => message.text.includes('她就在旁边看电视呢。'))).toBe(false);
    f.advance(37000);
    f.state().setDraft('我找找', 'class-3'); f.state().sendMessage('class-3'); f.advance(2000);
    expect(f.incoming().some(message => message.text.includes('她就在旁边看电视呢。'))).toBe(false);
    f.state().setDraft('我找找！'); f.state().sendMessage(); f.advance(3000);
    expect(f.incoming().filter(message => message.text.includes('她就在旁边看电视呢。'))).toHaveLength(1);
    expect(f.state().oo.messages.some(message => message.text === '我找找！' && message.sender === 'self')).toBe(true);
    f.state().setDraft('我找找'); f.state().sendMessage(); f.advance(3000);
    expect(f.incoming().filter(message => message.text.includes('她就在旁边看电视呢。'))).toHaveLength(1); f.clock.dispose();
  });
  it('only offers recording reactions after real chapter events, retaining offline observations through save', () => {
    const f = fixture(); f.desktop(); f.state().noteStoryEvent('practice-played'); f.state().noteStoryEvent('practice-played');
    expect(f.state().oo.story?.observedEvents).toEqual(['practice-played']);
    expect(isOoContactOnline(f.state().oo, 'akai')).toBe(false);
    const saved = f.state().snapshot(); f.state().hydrate(saved); f.rebind(); f.connect(); f.login(); f.advance(40000); f.state().readMessages('akai'); f.advance(154000);
    expect(getOoQuickReplies(f.state().oo, 'akai').map(reply => reply.id)).toContain('recording-heard');
    expect(getOoQuickReplies(f.state().oo, 'akai').map(reply => reply.id)).not.toContain('recording-question');
    f.state().noteStoryEvent('unknown-played');
    expect(getOoQuickReplies(f.state().oo, 'akai').map(reply => reply.id)).toContain('recording-question'); f.clock.dispose();
  });
  it('shows typing before an incoming line and clears it on disconnect without inventing a message', () => {
    const f = fixture(); f.start(); f.advance(2850);
    expect(f.state().oo.typing?.['class-3']).toBe('xiaoyu');
    const before = f.incoming().length; f.state().disconnect(); expect(f.state().oo.typing).toEqual({});
    f.advance(10000); expect(f.incoming()).toHaveLength(before);
    f.connect(); f.login(); f.advance(1500); expect(f.incoming()).toHaveLength(before + 1); f.clock.dispose();
  });
  it('upgrades old queued direction lines without deleting already received or player messages', () => {
    const f = fixture(); f.start(); f.advance(42000); const saved = f.state().snapshot();
    saved.oo.story!.scriptRevision = 1;
    saved.oo.story!.pending.push({ id: 'ch1-life-v1:photo-request:photo-folder', batchId: 'ch1-life-v1:photo-request', conversationId: 'akai', cueId: 'photo-request', dueAtMs: 45000, lastInCue: true, line: { id: 'photo-folder', author: 'akai', text: '桌面的毕业照片文件夹' } });
    f.state().hydrate(saved); f.rebind(); f.advance(10000);
    expect(f.state().oo.story?.pending.some(line => line.line.id === 'photo-folder')).toBe(false);
    expect(f.incoming().some(message => message.text === '桌面的毕业照片文件夹')).toBe(false);
    expect(f.incoming().some(message => message.text === '发我一张，我妈正好想看看。')).toBe(true); f.clock.dispose();
  });
  it('starts only after successful QQ authentication, with current-time teacher text and complete notification metadata', () => {
    const f = fixture(); f.desktop(); f.advance(600000);
    expect(f.state().oo.messages).toEqual([]);
    f.connect(); f.login(); f.advance(849); expect(f.incoming()).toEqual([]);
    f.advance(1);
    const first = f.incoming()[0];
    expect(first).toMatchObject({ id: 'ch1-life-v1:class-opening:teacher', conversationId: 'class-3', sender: 'teacher', text: '准考证和身份证放一起，别早上出门前再找。明天要考试，今晚都早点休息。', timeMs: f.clock.getStoryTimeMs() });
    expect(f.state().oo.offlineMessageDelivered).toBe(false);
    expect(f.events.find(event => event.type === 'oo.message_received')?.payload).toMatchObject({ messageId: first.id, conversationId: 'class-3', author: '许老师', text: first.text, unread: 1 });
    f.clock.dispose();
  });

  it('keeps group and private unread and drafts independent, including old compatibility aliases', () => {
    const f = fixture(); f.start(); f.advance(42000);
    expect(getOoConversation(f.state().oo, 'class-3').unread).toBe(6);
    expect(getOoConversation(f.state().oo, 'akai').unread).toBe(2);
    expect(f.state().oo.unread).toBe(8);
    f.state().setDraft('大勇草稿'); f.state().setDraft('班群草稿', 'class-3');
    f.state().readMessages('class-3');
    expect(f.state().oo.unread).toBe(2);
    expect(f.state().oo.draft).toBe('大勇草稿');
    expect(getOoConversation(f.state().oo, 'class-3').draft).toBe('班群草稿');
    expect(getOoConversation(f.state().oo, 'class-3').messages).toHaveLength(6);
    f.state().readMessages(); expect(f.state().oo.unread).toBe(0);
    f.clock.dispose();
  });

  it('freezes both time and queued lines while paused or hidden, without replay on resumption', () => {
    const f = fixture(); f.start(); f.advance(2000); const before = f.messageIds();
    f.clock.pause(); f.advance(600000); expect(f.messageIds()).toEqual(before);
    f.clock.resume(); f.advance(2349); expect(f.messageIds()).toEqual(before);
    f.advance(1); expect(f.incoming()).toHaveLength(2);
    f.clock.setPageVisible(false); f.advance(600000); expect(f.incoming()).toHaveLength(2);
    f.clock.setPageVisible(true); f.advance(3500); expect(f.incoming()).toHaveLength(3);
    expect(f.incoming()[2].timeMs - f.incoming()[1].timeMs).toBe(3500);
    f.clock.dispose();
  });

  it('defers safe-input/modal delivery and retains human-sized intervals after a long guard block', () => {
    let allowed = false; const f = fixture({ guard: () => allowed }); f.start(); f.advance(200000);
    expect(f.incoming()).toHaveLength(0);
    allowed = true; f.advance(250); expect(f.incoming()).toHaveLength(1);
    const first = f.incoming()[0].timeMs;
    const untilNext = 3500 - (f.clock.getStoryTimeMs() - first);
    f.advance(untilNext - 1); expect(f.incoming()).toHaveLength(1);
    f.advance(1); expect(f.incoming()).toHaveLength(2);
    expect(f.incoming()[1].timeMs - first).toBe(3500);
    f.advance(3500); expect(f.incoming()).toHaveLength(3);
    expect(f.incoming()[2].timeMs - f.incoming()[1].timeMs).toBe(3500);
    f.clock.dispose();
  });

  it.each(['disconnect', 'signOutOo', 'exitOo'] as const)('continues remaining line delay after %s without counting disconnected time', action => {
    const f = fixture(); f.start(); f.advance(2000);
    expect(f.incoming()).toHaveLength(1);
    f.state()[action](); f.advance(600000); expect(f.incoming()).toHaveLength(1);
    if (action === 'disconnect') f.connect();
    f.login(); f.advance(2349); expect(f.incoming()).toHaveLength(1);
    f.advance(1); expect(f.incoming()).toHaveLength(2);
    expect(f.state().snapshot().oo.story?.elapsedMs).toBe(4350);
    expect(new Set(f.messageIds()).size).toBe(f.messageIds().length);
    f.clock.dispose();
  });

  it('snapshots elapsed time and line cursor, survives hydration and effect rebind without duplicate notifications', () => {
    const f = fixture(); f.start(); f.advance(2000);
    const saved = f.state().snapshot(); expect(saved.oo.story?.elapsedMs).toBe(2000);
    f.state().hydrate(saved); f.rebind(); f.advance(2349); expect(f.incoming()).toHaveLength(1);
    f.advance(1); expect(f.incoming()).toHaveLength(2);
    expect(f.events.filter(event => event.type === 'oo.message_received')).toHaveLength(2);
    f.clock.dispose();
  });

  it('does not advance through restart, logoff or standby time', () => {
    const f = fixture(); f.start(); f.advance(2000); f.state().standby(); f.advance(600000);
    expect(f.incoming()).toHaveLength(1); f.state().wake(); f.connect(); f.login(); f.advance(2350);
    expect(f.incoming()).toHaveLength(2);
    const elapsedAfterSecond = f.state().oo.story!.elapsedMs;
    f.state().logoff(); f.advance(600000); expect(f.incoming()).toHaveLength(2);
    f.state().loginUser(); f.advance(1400); f.connect(); f.login(); f.advance(3500);
    expect(f.incoming()).toHaveLength(3);
    expect(f.state().oo.story!.elapsedMs - elapsedAfterSecond).toBe(3500);
    f.state().boot(true); f.advance(600000); expect(f.incoming()).toHaveLength(3);
    f.clock.dispose();
  });

  it.each(['class-photo', 'other', 'chair'] as const)('responds to actual completed %s attachment with the scripted branch', kind => {
    const f = fixture(); f.start(); f.advance(42000);
    const id = f.state().sendAttachment(attachment(kind));
    expect(f.state().oo.messages.find(message => message.id === id)?.delivery).toBe('pending');
    f.advance(1199); expect(f.state().oo.story?.attachmentSentAt[kind]).toBeUndefined();
    f.advance(1); expect(f.state().oo.messages.find(message => message.id === id)?.delivery).toBe('sent');
    f.advance(12000);
    const branch = f.incoming('akai').filter(message => message.id.includes(':attachment:')).map(message => message.text);
    expect(branch).toEqual(CH1_QQ_STORY.attachmentReplies[kind].map(line => line.text));
    f.clock.dispose();
  });

  it.each(['cancel', 'disconnect', 'signOutOo', 'exitOo', 'hydrate'] as const)('never responds to an attachment interrupted by %s', action => {
    const f = fixture(); f.start(); f.advance(42000);
    const id = f.state().sendAttachment(attachment('class-photo'))!; f.advance(300);
    if (action === 'cancel') f.state().cancelAttachment(id);
    else if (action === 'hydrate') f.state().hydrate(f.state().snapshot());
    else f.state()[action]();
    f.advance(30000);
    expect(f.state().oo.messages.find(message => message.id === id)?.delivery).toBe(action === 'cancel' ? 'cancelled' : 'failed');
    expect(f.state().oo.story?.attachmentSentAt['class-photo']).toBeUndefined();
    expect(f.incoming('akai').filter(message => message.id.includes(':attachment:'))).toHaveLength(0);
    expect(f.events.some(event => event.type === 'oo.attachment_sent')).toBe(false);
    f.clock.dispose();
  });

  it('coalesces a repeated attachment submit while its transfer is pending', () => {
    const f = fixture(); f.start(); f.advance(42000);
    const first = f.state().sendAttachment(attachment('class-photo'));
    expect(f.state().sendAttachment(attachment('class-photo'))).toBe(first);
    f.advance(15000);
    expect(f.state().oo.messages.filter(message => message.attachment)).toHaveLength(1);
    expect(f.incoming('akai').filter(message => message.text === '对，就这张。谢了！')).toHaveLength(1);
    f.clock.dispose();
  });

  it('only opens banter after the real setup and lets the player finish the exchange', () => {
    const f = fixture(); f.start(); f.advance(42000);
    const options = () => getOoQuickReplies(f.state().oo, 'akai').map(reply => reply.id);
    f.state().sendAttachment(attachment('class-photo')); f.advance(12499);
    expect(options()).not.toContain('photo-banter');
    f.advance(1); expect(options()).toContain('photo-banter');
    f.state().sendQuickReply('photo-banter', 'akai'); f.advance(6200);
    expect(f.incoming('akai').at(-1)?.text).toBe('你每回都往边上站。');
    expect(options()).toContain('photo-center');
    f.state().sendQuickReply('photo-center', 'akai'); f.advance(1700);
    expect(f.incoming('akai').at(-1)?.text).toBe('下次给你留中间。');
    f.clock.dispose();
  });

  it('follows up the chair instead of offering an unrelated joke, including old saves', () => {
    const f = fixture(); f.start(); f.advance(42000);
    const options = () => getOoQuickReplies(f.state().oo, 'akai').map(reply => reply.id);
    expect(options()).not.toContain('chair-question');
    f.state().sendAttachment(attachment('chair')); f.advance(6000);
    f.state().sendAttachment(attachment('class-photo')); f.advance(12500);
    expect(f.incoming('akai').at(-1)?.text).toBe('刚才那张椅子我没印象，你在哪拍的？');
    const old = f.state().snapshot(); old.oo.story!.scriptRevision = 5;
    old.oo.story!.observedEvents = ['photo-banter-open'];
    f.state().hydrate(old); f.rebind();
    expect(options()).not.toContain('photo-banter');
    expect(options()).toContain('chair-question');
    f.state().setDraft('这是你拍的？'); f.state().sendMessage(); f.advance(1700);
    expect(f.incoming('akai').at(-1)?.text).toBe('不是啊。');
    f.state().hydrate(f.state().snapshot()); f.advance(3000);
    expect(f.incoming('akai').at(-1)?.text).toBe('我还想问你呢，这哪儿啊？');
    expect(options()).not.toContain('chair-question'); f.clock.dispose();
  });

  it('does not bring the chair up again after answering the player before the correct transfer', () => {
    const f = fixture(); f.start(); f.advance(42000);
    f.state().sendAttachment(attachment('chair')); f.advance(2500);
    f.state().sendQuickReply('chair-question', 'akai'); f.advance(4700);
    expect(f.incoming('akai').at(-1)?.text).toBe('我还想问你呢，这哪儿啊？');
    f.state().sendAttachment(attachment('class-photo')); f.advance(20000);
    expect(f.incoming('akai').filter(message => message.text.includes('你在哪拍的'))).toHaveLength(0);
    expect(f.incoming('akai').at(-1)?.text).toContain('我高三瘦了不少'); f.clock.dispose();
  });

  it.each(['chair', 'class-photo'] as const)('keeps simultaneous transfers in order across script migration, %s first', first => {
    const f = fixture(); f.start(); f.advance(42000);
    f.state().sendAttachment(attachment(first));
    f.state().sendAttachment(attachment('other'));
    f.state().sendAttachment(attachment(first === 'chair' ? 'class-photo' : 'chair'));
    f.advance(1200);
    const old = f.state().snapshot(); old.oo.story!.scriptRevision = 5;
    f.state().hydrate(old); f.rebind(); f.advance(20000);
    const responses = () => f.incoming('akai').filter(message => message.id.includes(':attachment:')).map(message => message.text);
    expect(responses()).toEqual([
      '对，就这张。谢了！', '她说我高三瘦了不少，终于肯信我没少吃饭。',
      first === 'chair' ? '刚才那张椅子我没印象，你在哪拍的？' : '这张椅子我没印象，你在哪拍的？',
    ]);
    const original = responses();
    for (const kind of ['other', 'chair', 'class-photo'] as const) f.state().sendAttachment(attachment(kind));
    f.advance(20000);
    expect(f.state().oo.messages.filter(message => message.attachment && message.delivery === 'sent')).toHaveLength(6);
    expect(responses()).toEqual(original);
    expect(getOoQuickReplies(f.state().oo, 'akai').map(reply => reply.id)).not.toContain('photo-banter');
    f.clock.dispose();
  });

  it('retires a pending clarification once the correct photo arrives and never asks again', () => {
    const f = fixture(); f.start(); f.advance(42000);
    f.state().sendQuickReply('photo-which', 'akai'); f.advance(500);
    f.state().sendAttachment(attachment('class-photo')); f.advance(14000);
    f.state().sendAttachment(attachment('other')); f.advance(3000);
    f.state().sendAttachment(attachment('chair')); f.advance(5000);
    const lines = f.incoming('akai').map(message => message.text);
    expect(lines).not.toContain('我就站你旁边，穿校服那个。');
    expect(lines).not.toContain('不是这张，是操场上那张全班合照。');
    expect(lines.at(-1)).toBe('这张椅子我没印象，你在哪拍的？');
    expect(getOoQuickReplies(f.state().oo, 'akai').map(reply => reply.id)).not.toContain('photo-banter'); f.clock.dispose();
  });

  it('does not call an unsolicited image wrong before asking for anything', () => {
    const f = fixture(); f.start(); f.advance(20000);
    f.state().sendAttachment(attachment('other')); f.state().sendAttachment(attachment('chair')); f.advance(8000);
    expect(f.incoming('akai').map(message => message.text)).toEqual(['这张是？']);
    expect(getOoQuickReplies(f.state().oo, 'akai').map(reply => reply.id)).toContain('chair-question');
    f.clock.dispose();
  });

  it('corrects the first wrong transfer after the request, even after an unsolicited image and a reload', () => {
    const f = fixture(); f.start(); f.advance(20000);
    f.state().sendAttachment(attachment('other')); f.advance(22000);
    f.state().sendAttachment(attachment('other')); f.advance(1200);
    const saved = f.state().snapshot(); saved.oo.story!.scriptRevision = 5;
    f.state().hydrate(saved); f.advance(1300);
    expect(f.incoming('akai').at(-1)?.text).toBe('不是这张，是操场上那张全班合照。');
    f.state().sendAttachment(attachment('other')); f.advance(5000);
    expect(f.incoming('akai').filter(message => message.id.includes(':attachment:'))).toHaveLength(1);
    f.clock.dispose();
  });

  it('only discusses the two words after listening, asking, and waiting for the friend’s actual replies', () => {
    const f = fixture(); f.start(); f.advance(42000); f.state().readMessages('akai'); f.advance(150000);
    const options = () => getOoQuickReplies(f.state().oo, 'akai').map(reply => reply.id);
    expect(options()).not.toContain('recording-question');
    f.state().noteStoryEvent('unknown-played');
    f.state().sendQuickReply('recording-question', 'akai'); f.advance(6199);
    expect(options()).not.toContain('recording-two-words');
    f.advance(1); expect(f.incoming('akai').at(-1)?.text).toBe('怎么了？');
    expect(options()).toContain('recording-two-words');
    f.state().sendQuickReply('recording-two-words', 'akai'); f.advance(1699);
    expect(options()).not.toContain('recording-hello');
    f.advance(1); expect(f.incoming('akai').at(-1)?.text).toBe('哪俩？');
    f.state().hydrate(f.state().snapshot()); f.state().setDraft('在吗？'); f.state().sendMessage(); f.advance(1700);
    expect(f.incoming('akai').at(-1)?.text).toBe('试麦吧，你那天光喂喂喂就喊了半天。');
    expect(options()).not.toContain('recording-hello'); f.clock.dispose();
  });

  it('never revives unread topics, old corrections or recording chat after the late invitation', () => {
    const f = fixture(); f.start(); f.advance(500000);
    const invitations = () => getOoQuickReplies(f.state().oo, 'akai').map(reply => reply.id);
    expect(invitations()).toEqual(['invitation-worried', 'invitation-later', 'invitation-stay']);
    f.state().readMessages('akai'); f.state().readMessages('class-3');
    f.state().sendAttachment(attachment('chair')); f.advance(2000);
    f.state().hydrate(f.state().snapshot()); f.advance(25000);
    expect(f.incoming('akai').at(-1)?.text).toBe('我后来想了想，你那声嗯，是不是光回了我后面那句？');
    expect(f.state().oo.story?.firedCueIds).not.toContain('recording-chat');
    expect(f.state().oo.story?.firedCueIds).not.toContain('exam-reminder');
    f.state().sendQuickReply('invitation-later', 'akai'); f.advance(200000);
    expect(f.incoming('akai').slice(-2).map(message => message.text)).toEqual(['行，我先下了。考完再找你。', '明天加油。']);
    expect(f.state().oo.story?.pending).toEqual([]); expect(invitations()).toEqual([]); f.clock.dispose();
  });

  it('settles pending sends on host unbind instead of leaving cancelled callbacks pending forever', () => {
    const f = fixture(); f.start(); f.advance(42000);
    f.state().setDraft('发信正文'); f.state().sendMessage();
    const id = f.state().sendAttachment(attachment('class-photo'));
    f.rebind(); f.advance(30000);
    expect(f.state().oo.messages.filter(message => message.sender === 'self').every(message => message.delivery === 'failed')).toBe(true);
    expect(f.state().oo.messages.find(message => message.id === id)?.delivery).toBe('failed');
    expect(f.incoming('akai').filter(message => message.id.includes(':attachment:'))).toHaveLength(0);
    expect(f.events.some(event => event.type === 'oo.message_sent' || event.type === 'oo.attachment_sent')).toBe(false);
    f.clock.dispose();
  });

  it('rejects invalid attachment metadata without a transfer, while the host owns VFS and byte classification', () => {
    const f = fixture(); f.start();
    for (const invalid of [{ ...attachment('other'), bytes: 0 }, { ...attachment('other'), mime: 'text/plain' }, { ...attachment('other'), sha256: 'not-a-hash' }]) expect(f.state().sendAttachment(invalid)).toBeNull();
    expect(f.state().oo.messages.filter(message => message.attachment)).toHaveLength(0);
    f.clock.dispose();
  });

  it('waits for a quiet read chat before the photo follow-up and offers conversation at 85s without the photo', () => {
    const fast = fixture(); fast.start(); fast.advance(42000); fast.state().readMessages('akai');
    fast.state().sendAttachment(attachment('class-photo')); fast.advance(13200); fast.state().readMessages('akai'); fast.advance(14999);
    expect(fast.state().oo.story?.firedCueIds).not.toContain('recording-chat');
    fast.advance(1); expect(fast.state().oo.story?.firedCueIds).toContain('recording-chat');
    fast.advance(200000); expect(fast.incoming('akai').filter(message => message.id === 'ch1-life-v1:recording-chat:nervous')).toHaveLength(1);

    const fallback = fixture(); fallback.start(); fallback.advance(42000); fallback.state().readMessages('akai'); fallback.advance(42999);
    expect(fallback.state().oo.story?.firedCueIds).not.toContain('recording-chat');
    fallback.advance(1); expect(fallback.state().oo.story?.firedCueIds).toContain('recording-chat');
    fast.clock.dispose(); fallback.clock.dispose();
  });

  it('only responds to explicit script quick replies, preserves drafts, and prevents double selection', () => {
    const f = fixture(); f.start(); f.advance(19000);
    expect(getOoQuickReplies(f.state().oo, 'class-3').map(reply => reply.id)).toEqual(['teacher-goodnight', 'class-good-luck']);
    f.state().setDraft('我想自己写的内容', 'class-3');
    f.state().sendQuickReply('teacher-goodnight', 'class-3'); f.state().sendQuickReply('teacher-goodnight', 'class-3');
    f.advance(4000);
    expect(f.state().oo.messages.filter(message => message.sender === 'self')).toHaveLength(1);
    expect(getOoConversation(f.state().oo, 'class-3').draft).toBe('我想自己写的内容');
    expect(f.incoming().filter(message => message.text === '早点休息，明天别迟到。')).toHaveLength(1);
    expect(getOoQuickReplies(f.state().oo, 'class-3')).toEqual([]);
    f.state().setDraft('睡吧，交给我。'); f.state().sendMessage(); f.advance(5000);
    expect(f.incoming('akai')).toHaveLength(0);
    f.clock.dispose();
  });

  it('does not invent a reply to a quick choice whose send is interrupted, and permits an intentional retry', () => {
    const f = fixture(); f.start(); f.advance(19000);
    f.state().sendQuickReply('teacher-goodnight', 'class-3'); f.state().disconnect(); f.advance(10000);
    expect(f.incoming().some(message => message.text === '早点休息，明天别迟到。')).toBe(false);
    f.connect(); f.login();
    expect(getOoQuickReplies(f.state().oo, 'class-3')).toContainEqual({ id: 'teacher-goodnight', text: '老师晚安' });
    f.state().sendQuickReply('teacher-goodnight', 'class-3'); f.advance(3000);
    expect(f.incoming().filter(message => message.text === '早点休息，明天别迟到。')).toHaveLength(1);
    f.clock.dispose();
  });

  it('sends the exam reminder at 150s, signs classmates off after 7.5min, and finishes Dayong after unanswered invitation', () => {
    const f = fixture(); f.start(); f.advance(20000); f.state().readMessages('class-3'); f.advance(129999);
    expect(f.state().oo.story?.firedCueIds).not.toContain('exam-reminder'); f.advance(1);
    expect(f.state().oo.story?.firedCueIds).toContain('exam-reminder');
    f.advance(299999); expect(isOoContactOnline(f.state().oo, 'teacher')).toBe(true);
    f.advance(1); expect(isOoContactOnline(f.state().oo, 'teacher')).toBe(false);
    f.advance(26000); expect(['teacher', 'xiaoyu', 'wanghao'].every(contact => !f.state().oo.contacts?.[contact as 'teacher' | 'xiaoyu' | 'wanghao'])).toBe(true);
    f.advance(15000); expect(f.incoming('akai').at(-1)?.text).toBe('九点多我问你去不去网吧，你回了个嗯。');
    f.advance(126099); expect(isOoContactOnline(f.state().oo, 'akai')).toBe(true);
    f.advance(1); expect(f.incoming('akai').at(-1)?.text).toBe('行，我先下了。考完再找你。');
    expect(isOoContactOnline(f.state().oo, 'akai')).toBe(true);
    f.advance(7000); expect(isOoContactOnline(f.state().oo, 'akai')).toBe(false);
    expect(f.incoming('akai').at(-1)?.text).toBe('明天加油。');
    expect(getOoQuickReplies(f.state().oo, 'akai')).toEqual([]);
    f.state().sendAttachment(attachment('chair')); f.advance(20000);
    expect(f.incoming('akai').filter(message => message.id.includes(':attachment:'))).toHaveLength(0);
    f.clock.dispose();
  });

  it('uses the player’s invitation answer to close the conversation once, without a later duplicate goodnight', () => {
    const f = fixture(); f.start();
    f.advance(20000); f.state().readMessages('class-3'); f.state().readMessages('akai');
    f.advance(20000); f.state().readMessages('akai');
    f.advance(160000); f.state().readMessages('class-3'); f.state().readMessages('akai');
    f.advance(310000);
    expect(getOoQuickReplies(f.state().oo, 'akai').map(reply => reply.id)).toContain('invitation-later');

    f.state().sendQuickReply('invitation-later', 'akai'); f.advance(400 + 1499);
    expect(f.incoming('akai').some(message => message.id === 'ch1-life-v1:akai-goodnight:see-you')).toBe(false);
    f.advance(1);
    expect(f.incoming('akai').filter(message => message.id === 'ch1-life-v1:akai-goodnight:see-you')).toHaveLength(1);
    expect(f.incoming('akai').at(-1)?.text).toBe('行，我先下了。考完再找你。');
    f.advance(7000);
    expect(f.incoming('akai').at(-1)?.text).toBe('明天加油。');
    expect(isOoContactOnline(f.state().oo, 'akai')).toBe(false);
    f.advance(120000);
    expect(f.incoming('akai').filter(message => message.id.includes(':akai-goodnight:'))).toHaveLength(2);
    f.clock.dispose();
  });

  it('migrates pre-conversation snapshots without losing received history, unread, draft or pending-send body', () => {
    const old = fixture({ story: false }); old.start(); old.advance(850); old.state().setDraft('旧的未保存草稿');
    const saved = old.state().snapshot(); delete saved.oo.conversations; delete saved.oo.contacts; delete saved.oo.story;
    saved.oo.messages.push({ id: 'old-pending', sender: 'self', text: '原有发信正文', timeMs: old.clock.getStoryTimeMs(), delivery: 'pending' });
    const f = fixture(); f.state().hydrate(saved);
    expect(getOoConversation(f.state().oo, 'akai').draft).toBe('旧的未保存草稿');
    expect(getOoConversation(f.state().oo, 'akai').unread).toBe(1);
    expect(f.state().oo.messages.find(message => message.id === 'old-pending')).toMatchObject({ text: '原有发信正文', delivery: 'failed' });
    f.advance(850);
    expect(f.state().oo.messages.filter(message => message.id === 'akai-offline-2229')).toHaveLength(1);
    expect(f.incoming('class-3')).toHaveLength(1);
    old.clock.dispose(); f.clock.dispose();
  });

  it('cancels all new story and transfer jobs on power off without imposing any exploration gate', () => {
    const f = fixture(); f.start(); f.advance(2000); f.state().sendAttachment(attachment('class-photo'));
    const before = f.incoming().length; f.state().powerOff(); f.advance(600000);
    expect(f.state().phase).toBe('off'); expect(f.incoming()).toHaveLength(before);
    expect(f.events.filter(event => event.type === 'oo.attachment_sent')).toHaveLength(0);
    f.clock.dispose();
  });
});

describe('CH1 calls back only to what crossed the connection', () => {
  const wave = (kind: 'practice' | 'short-recording' | 'other-wave') => ({ ...attachment(kind), mime:'audio/wav' });
  it('answers an early typed call request and does not ask for a photograph after the call', () => {
    const f = fixture(); f.start(); f.advance(2000);
    f.state().setDraft('开视频吗？'); f.state().sendMessage(); f.advance(7800);
    expect(f.state().oo.camera?.request).toBe('waiting');
    f.state().cameraAction('accept'); f.advance(17000);
    f.state().cameraAction('smile'); f.advance(12500);
    f.state().cameraAction('hangup'); f.advance(14000);
    expect(f.incoming('akai').filter(m => m.video === 'request')).toHaveLength(1);
    expect(f.incoming('akai').some(m => m.id.includes(':photo-request:'))).toBe(false);
    expect(f.incoming('akai').at(-1)?.text).toContain('我在路口等你');
    f.clock.dispose();
  });
  it.each(['practice', 'short-recording'] as const)('allows both orders of the recordings, %s first', first => {
    const f = fixture(); f.start(); f.advance(41200);
    f.state().sendAttachment(wave(first)); f.advance(13000);
    expect(f.incoming().some(m=>m.text.includes('两遍都'))).toBe(false);
    const second = first === 'practice' ? 'short-recording' : 'practice';
    f.state().cancelAttachment(f.state().sendAttachment(wave(second))!); f.advance(17000);
    expect(f.state().oo.story?.attachmentSentAt[second]).toBeUndefined();
    f.state().sendAttachment(wave(second)); f.advance(2000);
    const save = f.state().snapshot(); save.oo.story!.scriptRevision = 8;
    f.state().hydrate(save); f.advance(25000);
    expect(f.incoming().filter(m=>m.text.includes('两遍都'))).toHaveLength(1);
    expect(getOoQuickReplies(f.state().oo,'akai').map(r=>r.id)).toContain('same-voice');
    expect(getOoQuickReplies(f.state().oo,'akai').map(r=>r.id)).not.toContain('recording-question');
    f.clock.dispose();
  });
  it('keeps the marked seat and the half eraser through a reload, without inventing the unresolved version', () => {
    const f = fixture(); f.start(); f.advance(42000);
    f.state().noteStoryEvent('list-read'); f.state().sendQuickReply('eraser','akai'); f.advance(6000);
    f.state().sendAttachment(attachment('netcafe')); f.advance(7000);
    f.state().sendQuickReply('two-seats','akai'); f.advance(2000);
    f.state().hydrate(f.state().snapshot()); f.advance(600000);
    const lines=f.incoming('akai').map(m=>m.text).join(' ');
    expect(lines).toContain('靠窗那台是你的'); expect(lines).toContain('那半块橡皮');
    expect(lines).not.toContain('你那声嗯'); f.clock.dispose();
  });
  it('waits for both the near view and a sent copy to allow a comparison', () => {
    const f=fixture(); f.start(); f.advance(42000);
    const options=()=>getOoQuickReplies(f.state().oo,'akai').map(r=>r.id);
    f.state().noteStoryEvent('seen-near'); expect(options()).not.toContain('chair-distance');
    f.state().sendAttachment(attachment('chair')); f.advance(1200);
    expect(options()).toContain('chair-distance'); f.state().sendQuickReply('chair-distance','akai');
    f.advance(20000); expect(f.incoming().some(m=>m.text.includes('好几块地砖'))).toBe(true);
    expect(options()).toContain('chair-here'); f.clock.dispose();
  });
  it('rejects a stale echo and records only the first real cadence, even with later attempts', () => {
    const f=fixture(); f.start(); f.advance(23000); f.state().cameraAction('test');
    const old=f.state().oo.camera!.shot; f.state().cameraAction('smile');
    f.state().cameraEcho(old,[150]); f.state().cameraEcho(old+1,[1]);
    expect(f.state().oo.camera?.imitation).toBeUndefined();
    f.state().cameraEcho(old+1,[150,350]); f.state().cameraEcho(old+1,[100]);
    f.state().hydrate(f.state().snapshot()); f.advance(20000);
    expect(f.state().oo.camera?.imitation).toEqual([150,350]);
    expect(f.events.filter(e=>e.type==='oo.video.echo')).toHaveLength(1);
    expect(f.incoming().some(m=>m.text.includes('盲打'))).toBe(false); f.clock.dispose();
  });
});

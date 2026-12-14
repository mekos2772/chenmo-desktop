import { describe, expect, it } from 'vitest';
import type { AppSpec, Context, Effect, StoryState } from '../core/types';
import { applyEffect, advanceClock, emptyStory } from '../core/story';
import { bookKey, bookValues, editBook, feedback, money, saveBook, sendBook, sheets } from './book';
import { confirmReceipt, copyText, device, network, paste, sunRecognizes } from './channels';
import { askFormat, restart, submitFormat } from './maintenance';
import { copyToArchive, indexName, indexText, line, memoName, mounted, nightName, pack, parents, previewDisk, qingLine, rescueName, responseName, skipUnreadableBackup, startCopy, stopCopy, sunset, toggleCloud } from './transfer';

function world(facts: StoryState['facts'] = {}, chapter = 6, at?: string): Context {
  const state = emptyStory('test', facts);
  state.chapter = chapter as StoryState['chapter'];
  state.at = at ?? (chapter === 6 ? '2022-10-14T20:00:00+08:00' : '2026-06-09T15:20:00+08:00');
  state.volume = { ...state.volume, label: '照片', anchor: 'disk', connected: true, files: [indexName, nightName] };
  state.windows = [{ id: 'sync.index', x: 0, y: 0, width: 600, height: 400, minimized: false, maximized: false },
    { id: 'sync.chat', x: 0, y: 0, width: 800, height: 500, minimized: false, maximized: false }];
  state.threads = { 'wx.sun': { messages: [], draft: '', unread: 0 }, 'wx.qing': { messages: [], draft: '', unread: 0 } };
  return { state, era: 'win10', width: 1280, height: 800, paused: false, connectDrive: () => {}, act: () => {}, open: () => {}, close: () => {}, sound: () => {}, pause: () => {}, power: () => {},
    has: key => !!state.facts[key], str: (key, fallback = '') => typeof state.facts[key] === 'string' ? state.facts[key] as string : fallback,
    num: (key, fallback = 0) => typeof state.facts[key] === 'number' ? state.facts[key] as number : fallback,
    list: key => Array.isArray(state.facts[key]) ? state.facts[key] as string[] : [], isOpen: id => state.windows.some(win => win.id === id), focused: 'sync.chat' };
}
const env = { era: 'win10' as const, apps: () => [{ id: 'sync.transfer', title: 'Copy', icon: 'file' as const, render: () => null }] satisfies AppSpec[], play: () => {} };
function apply(ctx: Context, effect: Effect) { return applyEffect(ctx.state, effect, env); }

describe('series sync controls', () => {
  it('lets Sun recognize a free-form account of the stands, but not the name alone', () => {
    expect(confirmReceipt('是我，刚才我删了重复的南城店签收单，展架6个，合计1250元。刚才那句不是我发的。')).toBe(sunRecognizes);
    expect(confirmReceipt('我是陈默，南城展架数是我改的。')).toContain('几个展架');
    expect(confirmReceipt('六个')).toBe(sunRecognizes);
    expect(confirmReceipt('签收16个')).not.toBe(sunRecognizes);
    expect(confirmReceipt('我不知道是不是6个')).not.toBe(sunRecognizes);
    expect(confirmReceipt('展架6个，合计1286')).not.toBe(sunRecognizes);
  });

  it('keeps workbook edits in a draft until a distinct save version', () => {
    const ctx = world({});
    const draft = editBook(ctx, 'review', 0, '30');
    expect(ctx.list(bookKey('review') + '.saved')).toEqual([]);
    ctx.state.facts = { ...ctx.state.facts, ...draft.set };
    expect(bookValues(ctx, 'review')).toEqual(['30', '齐全', '齐全', '']);
    const saved = saveBook(ctx, 'review');
    ctx.state.facts = { ...ctx.state.facts, ...saved.set };
    expect(bookValues(ctx, 'review', true)).toEqual(['30', '齐全', '齐全', '']);
    expect(ctx.num(bookKey('review') + '.revision')).toBe(1);
  });

  it('calculates the duplicate stand rows and accepts only a saved, corrected sheet', () => {
    const values = ['12', '6', '6', '28'];
    expect(money(1286)).toBe('1,286');
    expect(sheets('cost', values)[0].rows.at(-1)?.[4]).toBe('1,286');
    expect(feedback('cost', values, false)[1]).toBe(false);
    expect(feedback('cost', ['12', '6', '', '28'], false)).toEqual(['对上了。上周南城那批店面图你放哪了？不急，明早告诉我位置就行。', true]);
    expect(feedback('cost', ['12', '', '6', '28'], false)[1]).toBe(true);
    expect(feedback('cost', ['12', '3', '3', '28'], false)[1]).toBe(false);
  });

  it('keeps the later time for a player still checking backups after 16:30', () => {
    const ctx = world({ 'c7.format99':true,'c7.maintenance':true,'c7.restartDialog':true }, 7);
    ctx.state.elapsed = 80 * 60 * 1000;
    const updated = advanceClock(apply(ctx, restart(ctx)), 15000, env);
    expect(updated.events.find(item => item.type === 'volume.migration')?.at).toContain('T16:40:');
    expect(updated.volume.anchor).toBe('old');
  });

  it('requires the currently connected source index for a year question', () => {
    const ctx = world({ 'c6.clipSync': true, 'c6.history': true, 'c6.staged': true, 'c6.syncPaused': false });
    const cleanCopiedText = copyText(ctx, line, indexName);
    ctx.state.facts = { ...ctx.state.facts, ...cleanCopiedText.set };
    expect(ctx.has('c6.eligible')).toBe(false);
    expect(indexText).toContain(line);
    const sourceFacts = { ...ctx.state.facts, 'c6.history': true };
    const source = world(sourceFacts);
    source.state.at = '2026-06-08T21:00:00+08:00';
    source.state.windows = [{ id: 'sync.index', x: 0, y: 0, width: 400, height: 400, minimized: false, maximized: false }];
    const effect = copyText(source, line, indexName);
    expect(effect.set?.['c6.eligible']).toBe(true);
    expect(copyText(source, line, 'local.txt').set?.['c6.eligible']).toBe(false);
  });

  it('cancels a pending projection on disconnect before the actual send', () => {
    const ctx = world({ 'c7.memo': memoName, 'c7.paste': 'wx.sun' }, 7);
    ctx.state.queue = [{ id: 'c7.paste.extra', remaining: 1000, effect: { ifConnected: true, ifOnline: true, ifOpen: 'sync.chat', message: { from: '陈默', thread: 'wx.sun', text: '不应发送' } } }];
    const changed = apply(ctx, network(ctx, false));
    expect(changed.threads['wx.sun'].messages).toHaveLength(0);
    expect(changed.facts['c7.recalled']).toEqual(['wx.sun']);
    expect(changed.queue.some(item => item.id === 'c7.paste.extra')).toBe(false);
  });

  it('writes only chosen files one at a time; offline sync never fabricates cloud upload', () => {
    const ctx = world({ 'c6.syncPaused': false }, 6, '2026-06-08T20:00:00+08:00');
    ctx.state.online = false;
    const begin = startCopy(ctx, 'personal', [indexName, nightName]);
    let next = apply(ctx, begin);
    next = advanceClock(next, 1600, env);
    expect(next.facts['c6.done']).toEqual([indexName]);
    expect(next.volume.files).toEqual([indexName, nightName]);
    next = advanceClock(next, 1600, env);
    expect(next.facts['c6.done']).toEqual([indexName, nightName]);
    expect(next.facts['c6.localFiles']).toEqual([indexName, nightName]);
    expect(next.facts['c6.cloudFiles']).toEqual([]);
  });

  it('stops at the unreadable backup entry and records only completed files', () => {
    const ctx = world({ 'c6.syncPaused': true }, 7);
    let result = apply(ctx, startCopy(ctx, 'backup', pack));
    result = advanceClock(result, 770 * 6, env);
    expect(result.facts['c7.badFile']).toBe(true);
    expect(result.facts['c6.done']).toEqual(pack.slice(0, 5));
    expect(result.facts['c7.backup']).toEqual(pack.slice(0, 5));
    expect(result.facts['c6.copy']).toBe('backup');
    ctx.state.facts = result.facts;
    ctx.state.queue = result.queue;
    ctx.state.windows = result.windows;
    ctx.state.volume = result.volume;
    const skipped = apply(ctx, skipUnreadableBackup(ctx));
    expect(skipped.facts['c7.badFile']).toBe(false);
    expect(skipped.facts['c6.copy']).toBe('');
    expect(skipped.facts['c7.backup']).not.toContain(pack[5]);
  });

  it('requires online originals and local availability before copying them to E:', () => {
    const facts = { 'c6.yearAsked': true, 'c6.localFiles': [sunset, parents], 'c6.cloudFiles': [sunset, parents], 'c6.syncPaused': false };
    const ctx = world(facts, 6, '2026-06-08T21:00:00+08:00');
    expect(copyToArchive(ctx, [sunset]).set?.['c6.fileClip']).toEqual([sunset]);
    ctx.state.facts['c6.localFiles'] = [parents];
    expect(copyToArchive(ctx, [sunset]).set?.['c6.error']).toContain('始终保留');
    expect(mounted(ctx)).toBe(true);
  });

  it('makes a fresh copy in C: independent of the E: source', () => {
    const ctx = world({}, 6, '2022-10-14T20:00:00+08:00');
    const action = startCopy(ctx, 'oldLocal', [nightName]);
    const next = apply(ctx, action);
    const saved = advanceClock(advanceClock(next, 1550, env), 1550, env);
    expect(saved.facts['c6.oldLocal']).toBe(true);
    expect(saved.volume.files).toContain(nightName);
  });

  it('can stop cloud sync separately from cloud clipboard and phone link', () => {
    const ctx = world({ 'c6.syncPaused': false, 'c6.clipSync': true, 'c6.phone': true }, 7);
    const changed = apply(ctx, toggleCloud(ctx, true, true));
    expect(changed.facts['c6.syncPaused']).toBe(true);
    expect(changed.facts['c6.syncExcluded']).toBe(true);
    expect(changed.facts['c6.clipSync']).toBe(true);
    expect(changed.facts['c6.phone']).toBe(true);
  });

  it('never reads a system clipboard; game-internal matching excerpts are still required', () => {
    const ctx = world({ 'c7.memo': memoName, 'c7.followup': true }, 7);
    ctx.state.volume.files.push(`收到的照片\\${memoName}`);
    ctx.state.windows.push({ id: 'sync.memo', x: 0, y: 0, width: 400, height: 400, minimized: false, maximized: false });
    const valid = copyText(ctx, qingLine, memoName);
    expect(valid.set?.['c6.clipText']).toBe(qingLine);
    expect(valid.set?.['c6.clipSource']).toBe(memoName);
    const invalid = copyText(ctx, '粘贴到宿主的其他文字', memoName);
    expect(invalid.set?.['c6.clipSource']).toBe('');
    expect(paste(ctx).message).toBeUndefined();
  });

  it('requires a player-selected pause, eject, remount, and a second format confirmation', () => {
    const ctx = world({ 'c6.syncPaused': false, 'c7.isolated': false }, 7);
    expect(submitFormat(ctx).set?.['c7.formatPrompt']).toBeUndefined();
    ctx.state.facts['c7.isolated'] = true;
    ctx.state.facts['c7.remounted'] = true;
    ctx.state.facts['c6.syncPaused'] = true;
    expect(askFormat(ctx).open).toBe('sync.format');
    ctx.state.facts['c7.formatPrompt'] = 'erase';
    expect(submitFormat(ctx).set?.['c7.formatPrompt']).toBe('backup');
    ctx.state.facts['c7.formatPrompt'] = 'backup';
    expect(submitFormat(ctx, true).set?.['c7.formatRunning']).toBe(true);
  });

  it('uses the same chapter volume only after an explicit unplug and replug', () => {
    const ctx = world({ 'c7.attempted': ['wx.sun'] }, 7);
    const off = apply(ctx, device(ctx, false, false));
    expect(off.volume.connected).toBe(false);
    const offCtx = world(off.facts, 7);
    offCtx.state.volume = off.volume;
    offCtx.state.windows = off.windows;
    const on = apply(offCtx, device(offCtx, true));
    expect(on.volume.id).toBe(ctx.state.volume.id);
    expect(on.volume.connected).toBe(true);
    expect(on.facts['c7.remounted']).toBe(true);
  });

  it('retains local files across a remote-only cache release', () => {
    const ctx = world({ 'c6.localFiles': [sunset], 'c6.cloudFiles': [sunset], 'c6.pinned': [] }, 6);
    const release = apply(ctx, { set: { 'c6.localFiles': [], 'c6.pinned': [] } });
    expect(release.facts['c6.localFiles']).toEqual([]);
    expect(release.facts['c6.cloudFiles']).toEqual([sunset]);
  });

  it('delivers the 2022 reply before a future sign-out flag exists', () => {
    const ctx = world();
    const sent = apply(ctx, sendBook(ctx, 'review', 'morning'));
    expect(advanceClock(sent, 1200, env).threads['wx.sun'].messages.at(-1)?.text).toBe('还是上午那个，备注没动。');
  });

  it('does not treat a preview of the 2011 original as a verified 2026 archive', () => {
    const ctx = world({ 'c6.yearAsked':true });
    const preview = previewDisk(ctx, nightName);
    expect(preview.open).toBe('sync.diskPhoto');
    expect(preview.set?.['c6.yearKnown']).toBeUndefined();
    expect(previewDisk(ctx, sunset).open).toBe('sync.error');
  });

  it('only supplies CH8 with a completed C: copy, including a re-copy after deletion', () => {
    const ctx=world({'c7.deletedLocal':[rescueName]},7);
    const copying=apply(ctx,startCopy(ctx,'rescue',[nightName]));
    const partial=advanceClock(copying,1250,env);
    expect(partial.facts['c7.rescued']).toBeFalsy();
    const canceled=applyEffect(partial,stopCopy(ctx),env);
    expect(advanceClock(canceled,5000,env).facts['c7.rescued']).toBeFalsy();
    const saved=advanceClock(partial,300,env);
    expect(saved.facts['c7.rescued']).toBe(true);
    expect(saved.facts['c7.deletedLocal']).toEqual([]);
    expect(saved.events.at(-1)?.detail).toBe('C:\\Users\\陈默\\Pictures\\照片待整理\\'+rescueName);
  });

  it.each([true,false])('Sun only knows about the test or the correction after being told (%s)',told=>{
    const ctx=world({'c6.clipSource':responseName,'c6.response':true,'c6.clipText':'我想再看一眼','c7.signedOut':false,'c7.sunTold':told,'c7.book.cost.delivered':told},7);
    const lines=advanceClock(apply(ctx,paste(ctx)),8700,env).threads['wx.sun'].messages.map(m=>m.text).join('');
    expect(lines.includes('不点发送')).toBe(told);
    expect(lines.includes('刚才谁改的')).toBe(told);
    expect(lines.includes('一共签收了几个')).toBe(!told);
  });
  it.each([true, false])('requires a real explanation before Fang Qing refers back to it (%s)',told=>{
    const ctx=world({'c7.chat':'wx.qing','c7.followup':true,'c7.memo':memoName,'c6.clipText':qingLine,'c6.clipSource':memoName,'c7.qingTold':told,'c7.signedOut':false},7);
    const prepared=apply(ctx,paste(ctx));
    const delivered=advanceClock(prepared,6000,env).threads['wx.qing'].messages;
    expect(delivered.map(m=>m.from)).toEqual(['陈默','方晴']);
    expect(delivered.at(-1)?.text.includes('刚才说的那个')).toBe(told);
    ctx.state.facts=prepared.facts;
    const canceled=applyEffect(prepared,network(ctx,false),env);
    expect(advanceClock(canceled,6000,env).threads['wx.qing'].messages).toEqual([]);
  });

  it('copies at the time of the action and retains only plain text after deleting the source',()=>{
    const ctx=world({'c6.yearAsked':true,'c6.archived':[sunset]},6,'2026-06-08T20:50:00+08:00');
    ctx.state.elapsed=128000;
    expect(previewDisk(ctx,sunset).set?.['c6.responseAt']).toBe('2026-06-08T20:52:08+08:00');
    const deleted=world({'c6.response':true,'c6.responseDeleted':true,'c6.clipSource':responseName,'c6.clipText':'我想再看一眼'},7);
    expect(paste(deleted).draft?.text).toBe('我想再看一眼');
    expect(paste(deleted).schedule).toBeUndefined();
  });
  it('does not repeat a sent anomaly or overwrite a pre-existing draft', () => {
    const ctx=world({'c6.clipSource':responseName,'c6.response':true,'c6.clipText':'我想再看一眼'},7);
    ctx.state.threads['wx.sun'].draft='等一下，';
    const plain=paste(ctx);
    expect(plain.draft?.text).toBe('等一下，我想再看一眼');
    expect(plain.schedule).toBeUndefined();
    ctx.state.threads['wx.sun'].draft='';
    const sent=advanceClock(apply(ctx,paste(ctx)),4300,env);
    expect(sent.threads['wx.sun'].messages.at(-1)?.actor).toBe('anomaly');
    ctx.state.facts['c7.sentTo']=sent.facts['c7.sentTo'];
    expect(paste(ctx).schedule).toBeUndefined();
  });
});

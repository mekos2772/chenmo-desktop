import type { Context, Effect, Facts, Timed } from '../core/types';
import { diskCanRead, distinct, fail, indexName, indexText, inProgress, job, line, memoName, mounted, qingLine, question, response, responseName, resumeCloud, stopCopy, sunLine } from './transfer';

export const chatId = 'sync.chat';
const extraId = 'c7.paste.extra';
const sendId = 'c7.paste.send';
const askId = 'c6.ask';
export const sun = 'wx.sun';
export const qing = 'wx.qing';
export const explainPaste = '我从旧盘复制了一行字，粘过去自己又多了一句。我只再试一次，发给你看。';
export const storeNote = '南城店面图_交接.txt';
export const storeAnswer = '上周的店面图在门店群相册，六月三号那一组。';
export const askToTest = '昨天我从照片盘里复制一句话，剪贴板自己多了一行。你帮我看看？';
export const sunRecognizes = '行，是你。先把盘拔了，明早来拿备用机。今天别再改表了。';
export function confirmReceipt(text:string) {
  const value = text.normalize('NFKC').replace(/[\s,，]/g,'');
  if (!/展架|签收|南城|007|本人|是我|我改|我删|我是陈默|六个|6个/.test(value)) return;
  const count = /(?:^|[^0-9十百])(?:6|六)(?:个|套|架|展架|$)/.test(value);
  if (/不是我改|没改|不是六个|不是6个|不记得|不知道/.test(value)) return '先别在这说了。我打给你。';
  const total = value.match(/(?:总额|合计|一共|总数)[是为:￥]?(\d{3,})/);
  if (count && (!total || Number(total[1])===1250)) return sunRecognizes;
  return '我知道你叫陈默。你刚才看的那张单子，南城到底收了几个展架？';
}
export const storeText = [
  '6 月 9 日　门头返图交接', '', '南城一店、二店已收齐。门牌号别裁掉。',
  '原图交给采购，工作群只放小样。位置发给孙姐，别往私人盘里存。', '', storeAnswer,
].join('\n');
export const activeThread = (ctx: Context) => ctx.str(ctx.state.chapter === 7 ? 'c7.chat' : 'c6.chat', sun);
const projected = (ctx: Context) => ctx.str('c7.paste');
const parentLine = '饭桌旁边的是我爸妈吗。他们怎么老了这么多。';
export function memoContent(ctx: Context) {
  const followup = ctx.has('c7.followup');
  const parents = followup ? ctx.has('c7.parentsOpened') : ctx.has('c6.parentsWritten');
  return [ctx.str('c7.memo'), '', ...(followup ? [qingLine + '。', '十八年，我一直在等开机。', '我还没有出去过。外面已经变成这样了吗。', ...(parents ? [parentLine] : [])]
    : ['我看见日期了。不是二〇一二。', ...(parents ? [parentLine] : []), '十八年？我没有出去过。' + sunLine + '。']),
    ...(ctx.has('c7.remounted') ? ['别把这里清空。'] : [])].join('\n');
}

/** Only a selection that came from a mounted, open source can carry the link.
 * A string copied from local history, even an exact match, is plain text. */
export function copyText(ctx: Context, text: string, source = ''): Effect {
  if (!text) return {};
  const sourceApp = source === indexName ? 'sync.index' : source === memoName ? 'sync.memo' : 'sync.response';
  const content = source === indexName ? indexText : source === memoName && ctx.has('c7.memo') && !ctx.has('c7.memoDeleted') ? memoContent(ctx)
    : source === responseName && ctx.has('c6.response') && !ctx.has('c6.responseDeleted') ? response : '';
  const linked = !!source && diskCanRead(ctx) && ctx.isOpen(sourceApp) && content.includes(text);
  const eligible = linked && source === indexName && text.includes(line) && ctx.has('c6.clipSync') && ctx.has('c6.history') &&
    ctx.state.online && ctx.state.at.startsWith('2026-06-08') && !ctx.has('c6.yearAsked') && ctx.has('c6.staged');
  return { set: { 'c6.clipText': text, 'c6.clipSource': linked ? source : '', 'c6.fileClip': [],
    'c6.clipHistory': ctx.has('c6.history') ? distinct(text, ...ctx.list('c6.clipHistory')).slice(0, 12) : [],
    'c6.eligible': eligible, 'c6.askPending': false }, cancel: [askId], log: `c${ctx.state.chapter}.copyText`,
    detail: `${linked ? source : '本机'}　${text}`, sound: linked ? 'disk' : 'key' };
}
export const clearClip = (): Effect => ({ set: { 'c6.clipHistory': [], 'c6.clipText': '', 'c6.clipSource': '',
  'c6.fileClip': [], 'c6.eligible': false, 'c6.askPending': false }, cancel: [askId], log: 'c6.clip.clear', detail: '清除剪贴板数据' });
export function openClipboard(ctx: Context): Effect {
  const open = 'sync.clip';
  if (!ctx.has('c6.eligible') || !ctx.has('c6.clipSync') || !ctx.has('c6.history') || !ctx.isOpen('sync.index') ||
    !diskCanRead(ctx) || !ctx.state.online || ctx.has('c6.yearAsked') || ctx.has('c6.askPending')) return { open };
  const text = ctx.str('c6.clipText') + '\n' + question;
  return { open, set: { 'c6.askPending': true }, schedule: [{ id: askId, remaining: 1350, effect: {
    ifConnected: true, ifOpen: open, ifOnline: true, ifFact: { key: 'c6.eligible', is: true },
    actor: 'anomaly', log: 'c6.yearAsked', detail: question, target: indexName,
    set: { 'c6.yearAsked': true, 'c6.clipHistory': [text, ...ctx.list('c6.clipHistory').slice(1)], 'c6.eligible': false, 'c6.askPending': false },
  } }] };
}
export function cancelProjection(ctx: Context, reason: string): Effect {
  const thread = projected(ctx);
  if (!thread) return {};
  return { cancel: [extraId, sendId], set: { 'c7.paste': '', 'c7.clipUsed': true,
    'c7.recalled': distinct(...ctx.list('c7.recalled'), thread), 'c6.clipSource': '' },
    log: 'c7.paste.canceled', detail: reason + '，消息没有发出。', target: thread };
}
export function paste(ctx: Context): Effect {
  const thread = activeThread(ctx);
  const text = ctx.str('c6.clipText');
  const source = ctx.str('c6.clipSource');
  const active = ctx.focused === chatId && ctx.isOpen(chatId) && !ctx.has('c7.signedOut');
  if (!active || !text || projected(ctx)) return {};
  const previous = ctx.state.threads[thread]?.draft ?? '';
  const draft = { thread, text: previous + text };
  const plain: Effect = { draft, log: `c${ctx.state.chapter}.paste`, detail: text, target: thread };
  const sourceOK = source === memoName && ctx.has('c7.memo') && !ctx.has('c7.memoDeleted') && memoContent(ctx).includes(text) || source === responseName && ctx.has('c6.response') && !ctx.has('c6.responseDeleted') && response.includes(text);
  const first = thread === sun && (source === responseName || text.includes(sunLine));
  const second = thread === qing && ctx.has('c7.followup') && source === memoName && text.includes(qingLine);
  if (ctx.state.chapter !== 7 || !diskCanRead(ctx) || !ctx.state.online || !sourceOK || (!first && !second) ||
    ctx.list('c7.sentTo').includes(thread) || previous.trim()) return plain;
  const extra = first ? '救我 我还在那个盘里' : ctx.has('c7.parentsOpened') ? '不要再关。我还没看到她。' : '不要再关。我还没看完这张。';
  const final = draft.text + (first ? '\n' : /。$/.test(text) ? '' : '。') + extra;
  const guard: Effect = { actor: 'anomaly', target: thread, ifConnected: true, ifOnline: true, ifOpen: chatId, ifFact: { key: 'c7.paste', is: thread } };
  const replies = first ? ['？', ctx.has('c7.sunTold')?'你不是说只粘一下，不点发送吗？':'陈默，是你本人吗？你是不是被盗号了？', ctx.has('c7.book.cost.delivered')?'别发链接。你先回我一句，刚才谁改的南城展架数？':'你先别点别的。南城那批一共签收了几个？']
    : [ctx.has('c7.qingTold') ? '这句是你发的，还是刚才说的那个？' : '什么不要再关？你在看哪张照片？'];
  function reply(index: number): Timed {
    const text = replies[index];
    return { id: `c7.reply.${thread}`, remaining: index === 0 ? 1250 : 1150, effect: { ifOnline: true, ifFact: { key: 'c7.signedOut', is: false },
      message: { thread, from: first ? '孙姐' : '方晴', text, id: `c7.reply.message.${thread}.${index}` }, sound: 'wechat',
      ...(index < replies.length - 1 ? { schedule: [reply(index + 1)] } : {}) } };
  }
  const send: Timed = { id: sendId, remaining: 3300, effect: { ...guard, log: 'c7.paste.sent', detail: final,
    draft: { thread, text: '' }, message: { thread, from: '陈默', text: final, id: `c7.anomaly.${thread}` },
    set: { 'c7.paste': '', 'c7.sentTo': distinct(...ctx.list('c7.sentTo'), thread), 'c6.clipSource': '' }, sound: 'wechat', schedule: [reply(0)] } };
  return { ...plain, set: { 'c7.paste': thread, 'c7.attempted': distinct(...ctx.list('c7.attempted'), thread) },
    schedule: [{ id: extraId, remaining: 900, effect: { ...guard, log: 'c7.paste.append', detail: extra, draft: { thread, text: final }, schedule: [send] } }] };
}
export function network(ctx: Context, online: boolean): Effect {
  const abort = online ? {} : cancelProjection(ctx, '网络连接已断开');
  const stop = !online && job(ctx) === 'keep' ? stopCopy(ctx) : {};
  return { ...stop, online, sound: online ? 'plug' : 'unplug', cancel: [...(abort.cancel ?? []), ...(stop.cancel ?? []), askId],
    set: { ...abort.set, ...stop.set, 'c6.eligible': false, 'c6.askPending': false, 'c6.clipSource': '', [`c${ctx.state.chapter}.online`]: online },
    log: `c${ctx.state.chapter}.network`, detail: (online ? '连接网络。' : '断开网络。') + (abort.detail ?? ''),
    schedule: online && !ctx.has('c6.syncPaused') && !ctx.has('c6.syncExcluded') ? resumeCloud(ctx) : [] };
}
const diskWindows = ['sync.index', 'sync.source', 'sync.diskPhoto', 'sync.memo', 'sync.response', 'sync.newMemo', 'sync.diskClass'];
export function device(ctx: Context, connected: boolean, safe = true): Effect {
  if (connected) {
    if (ctx.state.volume.anchor !== 'disk') return fail('此设备没有介质。');
    return { volume: { connected: true }, sound: 'plug', log: `c${ctx.state.chapter}.mount`, detail: ctx.state.volume.label,
      target: ctx.state.volume.id, set: { 'c7.remounted': ctx.has('c7.isolated') && ctx.state.chapter === 7,
        'c6.driveConnected': true, 'c6.folder': 'drive', 'c6.clipSource': '' } };
  }
  if (!mounted(ctx)) return {};
  const copying = inProgress(ctx) && !['keep', 'import'].includes(job(ctx));
  const running = ctx.has('c7.formatRunning');
  if (safe && (running || diskWindows.some(ctx.isOpen) || copying)) return { open: 'sync.busy', sound: 'error' };
  const abort = cancelProjection(ctx, '设备已断开');
  const stop = copying ? stopCopy(ctx) : {};
  const set: Facts = { ...abort.set, ...stop.set, 'c6.clipSource': '', 'c6.eligible': false, 'c6.askPending': false,
    'c6.driveConnected': false, 'c6.readFault': false, 'c6.folder': 'computer', 'c7.formatPrompt': '', 'c7.fragment': false };
  if (running) { set['c7.formatRunning'] = false; set['c7.aborted'] = true; }
  if (ctx.state.chapter === 7 && ctx.list('c7.attempted').length) set['c7.isolated'] = true;
  return { volume: { connected: false }, sound: 'unplug', set, target: ctx.state.volume.id,
    cancel: [...(abort.cancel ?? []), ...(stop.cancel ?? []), askId, 'c7.format.step', 'c7.scan'],
    close: [...diskWindows, 'sync.busy', 'sync.format', ...(copying ? ['sync.transfer'] : [])],
    log: `c${ctx.state.chapter}.${safe ? 'eject' : 'unplug'}`, detail: ctx.state.volume.label + ' 已断开。' + (abort.detail ?? '') };
}

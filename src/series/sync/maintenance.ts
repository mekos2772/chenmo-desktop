import type { Context, Effect, Timed } from '../core/types';
import { drive, fail, inProgress, mounted, pack } from './transfer';

export const fullyBacked = (ctx: Context) => pack.every(name => ctx.list('c7.backup').includes(name));
export const maintenanceReady = (ctx: Context) => ctx.has('c7.format99') && ctx.has('c7.maintenance');
export function askFormat(ctx: Context): Effect {
  if (!mounted(ctx)) return fail('找不到指定的驱动器。');
  if (ctx.has('c7.formatRunning') || ctx.has('c7.format99')) return { open: 'sync.format' };
  return { open: 'sync.format', set: { 'c7.formatPrompt': '', 'c7.aborted': false } };
}
export function submitFormat(ctx: Context, acknowledgeUnbacked = false): Effect {
  if (ctx.state.chapter !== 7 || !mounted(ctx) || ctx.has('c7.formatRunning') || ctx.has('c7.format99')) return {};
  if (inProgress(ctx)) return { open: 'sync.transfer' };
  if (!ctx.has('c7.isolated') && !ctx.list('c7.attempted').length) {
    return fail('此设备上的文本仍在被使用。请查看日历中关于照片盘的备忘，核对微信粘贴的内容。');
  }
  if (!ctx.has('c7.isolated') || !ctx.has('c7.remounted') || !(ctx.has('c6.syncPaused') || ctx.has('c6.syncExcluded'))) {
    return fail('设备正在使用。请先暂停 OneDrive 的个人暂存同步，弹出并重新连接设备后再试。');
  }
  const prompt = ctx.str('c7.formatPrompt');
  if (!prompt) return { set: { 'c7.formatPrompt': 'erase' } };
  if (!fullyBacked(ctx) && prompt === 'erase') return { set: { 'c7.formatPrompt': 'backup' } };
  if (prompt !== 'erase' && !(prompt === 'backup' && acknowledgeUnbacked)) return {};
  const progress = [2, 11, 19, 28, 44, 57, 69, 80, 86, 94, 99];
  function tick(i: number): Timed {
    const end = i === progress.length - 1;
    const effect: Effect = { ifConnected: true, ifOpen: 'sync.format', ifFact: { key: 'c7.formatRunning', is: true },
      set: { 'c7.percent': progress[i], 'c7.hasWritten': true } };
    if (end) {
      effect.set = { ...effect.set, 'c7.format99': true, 'c7.maintenance': true, 'c7.fragment': true };
      effect.log = 'c7.format99'; effect.detail = '99%　它正被你自己使用。'; effect.actor = 'anomaly';
      effect.target = ctx.state.volume.id; effect.sound = 'disk';
    } else effect.schedule = [tick(i + 1)];
    return { id: 'c7.format.step', remaining: 550, effect };
  }
  return { ifConnected: true, log: 'c7.format.start', detail: `确认格式化 ${drive(ctx)}`, target: ctx.state.volume.id, sound: 'disk',
    close: ['sync.diskPhoto', 'sync.source', 'sync.response', 'sync.memo', 'sync.index', 'sync.diskClass'],
    set: { 'c7.formatPrompt': '', 'c7.formatRunning': true, 'c7.percent': 0, 'c7.aborted': false, 'c6.clipSource': '' }, schedule: [tick(0)] };
}
export function cancelFormat(ctx: Context): Effect {
  const running = ctx.has('c7.formatRunning');
  return { set: { 'c7.formatRunning': false, 'c7.formatPrompt': '', 'c7.fragment': false, 'c7.aborted': running || ctx.has('c7.aborted') },
    cancel: ['c7.format.step'], log: running ? 'c7.format.stop' : 'c7.format.cancel', detail: running ? `格式化未完成（${ctx.num('c7.percent')}%）。` : '取消格式化。',
    close: running ? undefined : 'sync.format' };
}
export function restart(ctx: Context): Effect {
  if (!maintenanceReady(ctx) || ctx.has('c7.reboot')) return {};
  if (!mounted(ctx)) return { open: 'sync.update', set: { 'c7.restartDialog': false } };
  if (ctx.has('c7.formatRunning')) return { open: 'sync.format', set: { 'c7.formatPrompt': 'stop' } };
  if (!ctx.has('c7.restartDialog')) return { open: 'sync.update', set: { 'c7.restartDialog': true } };
  const points = [7, 21, 38, 55, 76, 92, 100];
  function tick(i: number): Timed {
    return { id: 'c7.upgrade', remaining: i === 0 ? 1300 : 850,
      effect: { ifConnected: true, ifFact: { key: 'c7.reboot', is: true }, set: { 'c7.upgradePercent': points[i] },
        schedule: i < points.length - 1 ? [tick(i + 1)] : [{ id: 'c7.migrate', remaining: 1100, effect: {
          ifConnected: true, ifFact: { key: 'c7.reboot', is: true }, commit: 'migration', noEarlierThan: '2026-06-09T16:30:00+08:00',
          set: { 'c7.lock': true }, sound: 'startup', schedule: [{ id: 'c7.finish', remaining: 2300, effect: { complete: true } }],
        } }],
      } };
  }
  return { resetWindows: true, clearTimers: true, ifConnected: true, sound: 'shutdown', log: 'c7.restart.confirm', detail: '继续重新启动以完成更新。',
    set: { 'c7.restartDialog': false, 'c7.reboot': true, 'c7.online': ctx.state.online, 'c7.upgradePercent': 0 }, schedule: [tick(0)] };
}

import type { Effect, Facts, StoryState, Timed } from '../core/types';
import { nightFile } from '../early/yearbook';

type World = Pick<StoryState, 'online' | 'volume' | 'facts' | 'windows' | 'at'>;
export const pictureFile = nightFile;
export const originalPath = `E:\\大学\\2011-05_社团夜拍\\${pictureFile}`;
export const corridorPath = 'E:\\大学\\社团\\活动室门口.jpg';
export const screenshotFolder = 'C:\\Users\\大勇\\Pictures\\屏幕截图';
export const tabletNote = '排查记事.txt';
export const noteKey = 'note.c5.note';
export const firstNote = '换台机器看看。\n先看本地照片，再接硬盘。';
export function deskNote(facts:Facts) {
  const saved = facts[`${noteKey}.saved`];
  if (typeof saved === 'string') return saved;
  if (!facts['c5.crashed']) return firstNote;
  const count=[1,2].filter(n=>facts[`c4.capture${n}`] && facts[`c4.received${n}`]).length;
  const pictures = count ? `大勇那年截的${count===2?'两':'一'}张图在“2012排查”里，留着。\n` : '';
  const charge = facts['c5.rebootAt78'] ? '等它再亮起来，还是七十八。' : '幸好盘已经拔下来了。';
  return `${firstNote}\n\n7 月 18 日，晚上\n这台也一样。只点了一下重新加载就蓝屏了。${charge}\n${pictures}平板和线记到“旧物处理”里。硬盘别一起拿下楼。`;
}
export const togglePanel = (charm = ''): Effect => ({ set: { 'c5.charm': charm } });
export const tabletTimers = ['c5.tilePhase', 'c5.contact', 'c5.fault', 'c5.stripe'];
const local = { 'c4.shared': false, 'c4.control': false };
export const unshare = (reason = '停止共享'): Effect => ({
  set: { ...local, 'c4.stopped': true, 'c4.paused': false }, cancel: ['c4.remoteOpen'],
  log: 'remote.stop', detail: reason, target: 'qq.yong',
});
export const sharing = (s: World) => !!(s.online && s.facts['c4.shared'] && !s.facts['c4.paused']);
export function control(s: World, grant: boolean): Effect | undefined {
  if (grant && !sharing(s)) return;
  return { set: { 'c4.control': grant }, cancel: ['c4.remoteOpen'], log: grant ? 'remote.grant' : 'remote.revoke',
    detail: grant ? '允许大勇控制本次共享桌面' : '收回鼠标和键盘控制权', target: 'qq.yong' };
}

// Witnesses and copies are independent of the original read. A covered,
// minimized or closed window cannot become a frame by waiting for a timer.
export function front(s: World, id: string) {
  return [...s.windows].reverse().find(w => !w.minimized)?.id === id;
}
export function visibleFrame(s: World): 1 | 2 | undefined {
  if (!s.volume.connected || !sharing(s)) return;
  const f = s.facts;
  if (front(s, 'c4.inspect') && f['c4.source'] === 'original' && f['c4.tab'] === 'details' && f['c4.annotation'] === '大勇') return 1;
  if (front(s, 'c4.eject') && f['c4.ejectState'] === 'warning') return 2;
}
export function capture(s: World, frame: 1 | 2): Effect | undefined {
  if (visibleFrame(s) !== frame || s.facts[`c4.capture${frame}`] || s.facts[`c4.decline${frame}`]) return;
  const update = frame === 2 && !!s.facts['c4.reminder'];
  return { set: { [`c4.capture${frame}`]: true, [`c4.capture${frame}At`]: s.at,
    [frame === 1 ? 'c4.sawName' : 'c4.sawWarning']: true, ...(frame === 2 ? { 'c4.screenshotUpdate': update } : {}) },
    ifOnline: true, ifConnected: true, log: 'remote.capture', target: `c4.capture${frame}`,
    detail: `允许并截屏，留在大勇的电脑：${frame === 1 ? '照片属性 · 大勇' : `卸载提示 · 别重启${update ? '、Windows Update' : ''}`}`, sound: 'click' };
}
export function readDetails(s: World): Effect | undefined {
  const original = s.facts['c4.source'] === 'original';
  if (original && !s.volume.connected) return;
  const set: Facts = { 'c4.tab': 'details', 'c4.annotation': '' };
  if (original) set['c4.readOnce'] = true;
  if (s.facts['c4.source'] === 'copy') set['c4.copyChecked'] = true;
  const show = original && !!s.facts['c4.readOnce'];
  return { set, log: 'photo.details', detail: `查看${original ? '原盘' : s.facts['c4.source'] === 'copy' ? '本地副本' : '普通照片'}的详细信息`,
    cancel: ['c4.nameRead'], sound: original ? 'disk' : 'click',
    schedule: show ? [{ id: 'c4.nameRead', remaining: 320, effect: { actor: 'anomaly', ifOpen: 'c4.inspect', ifConnected: true,
      ifFact: { key: 'c4.tab', is: 'details' }, set: { 'c4.name': true, 'c4.annotation': '大勇' },
      log: 'photo.annotation', detail: '大勇', target: originalPath } }] : [] };
}
export function copyToTemp(s: World): Effect | undefined {
  if (!s.volume.connected || !s.facts['c4.clip'] || s.facts['c4.copying']) return;
  return { set: { 'c4.copying': true }, log: 'file.paste', detail: `将 ${pictureFile} 粘贴到本机临时文件夹`,
    sound: 'disk', schedule: [{ id: 'c4.copy', remaining: 1750, effect: { ifConnected: true, ifFact: {key:'c4.copying', is:true},
      set: { 'c4.copy': true, 'c4.copying': false, 'c4.copyAt': s.at }, log: 'file.copy', detail: '完成复制', target: `C:\\临时\\${pictureFile}` } }] };
}
export function requestEject(s: World): Effect | undefined {
  if (!s.volume.connected) return;
  const busy = !!s.facts['c4.copying'] || s.windows.some(w => w.id === 'c4.inspect' && s.facts['c4.source'] !== 'copy');
  return { open: 'c4.eject', set: { 'c4.ejectState': busy ? 'busy' : 'pending' }, cancel: ['c4.ejectRead'],
    log: 'volume.eject.request', detail: `安全删除 ${s.volume.label} (E:)`, target: s.volume.id,
    schedule: busy ? [] : [{ id: 'c4.ejectRead', remaining: 630, effect: { ifOpen: 'c4.eject', ifConnected: true,
      ifFact: {key:'c4.ejectState', is:'pending'}, actor: 'anomaly', sound:'disk', set: { 'c4.ejectState': 'warning', 'c4.warning': true },
      log: 'volume.eject.response', detail: '别重启', target: s.volume.id } }] };
}
export const cancelEject: Effect = { close: 'c4.eject', set: { 'c4.ejectState': '' }, cancel: ['c4.ejectRead'], log:'volume.eject.cancel', detail:'取消弹出，设备仍连接' };
export const deferUpdate: Effect = { close:'c4.update', set: { 'c4.reminder': false, 'c4.deferred': true, 'c4.updatePage': '' },
  log:'update.postpone', detail:'稍后提醒（10 分钟）', schedule: [{ id:'c4.updateReminder', remaining:600000,
    effect:{ ifFact:{key:'c4.deferred',is:true}, set:{ 'c4.reminder': true }, sound:'chime' } }] };
export function installUpdate(s: World): Effect {
  return { resetWindows:true, clearTimers:true, set: { ...unshare().set, 'c4.updateCut': sharing(s), 'c4.updatePage': '',
    'c4.reminder': false, 'c4.deferred': false, 'c4.reboot': 1, 'c4.copying': false, 'c4.ejectState': '' },
    log:'update.install', detail:'安装更新并重新启动', sound:'shutdown',
    schedule: [{ id:'c4.updating', remaining:2000, effect:{set:{'c4.reboot':2}} },
      { id:'c4.restarting', remaining:3900, effect:{set:{'c4.reboot':3}} },
      { id:'c4.welcome', remaining:8650, effect:{set:{'c4.reboot':4},sound:'startup'} },
      { id:'c4.restarted', remaining:10400, effect:{ set:{'c4.reboot':0,'c4.installed':true},
        log:'update.done', detail:'Windows 更新已安装', message:s.online && s.facts['c4.contacted'] ? {thread:'qq.yong',from:'大勇',text:'电脑起来没？'} : undefined } }] };
}

export type View = 'desktop' | 'start' | 'reader' | 'photos' | 'snap' | 'lock' | 'login' | 'crash' | 'boot';
export type Content = 'photos' | 'reader' | 'desktop';
export function selectedPhoto(s: World) {
  return s.volume.connected && s.facts['c5.source'] === 'drive' && s.facts['c5.photoOpen'] === true;
}
export function faultActive(s: World) {
  return selectedPhoto(s) && !!s.facts['c5.tile'] && !s.facts['c5.settled'] && !s.facts['c5.crashed'];
}
const tabletReset = { 'c5.charm': '', 'c5.phase': '', 'c5.contactPending': false };
export function showView(s: World, view: View): Effect {
  const f = s.facts;
  const set: Facts = { ...tabletReset, 'c5.view': view };
  if (view === 'start') set['c5.returnTo'] = f['c5.view'] || 'desktop';
  if (view === 'reader' || view === 'photos') {
    set[`c5.${view === 'reader' ? 'reader' : 'photo'}Open`] = true;
    set['c5.lastApp'] = view;
  }
  if (view === 'photos' && f['c5.source'] !== 'drive') set['c5.local'] = true;
  const schedule: Timed[] = [];
  if (view === 'start' && selectedPhoto(s) && f['c5.local'] && !f['c5.tileOff'] && !f['c5.tile'] && !f['c5.settled']) {
    schedule.push({ id:'c5.tilePhase', remaining:2100, effect: { actor:'anomaly', ifConnected:true, ifFact:{key:'c5.view',is:'start'},
      set:{'c5.tile':true}, sound:'disk', log:'photo.tile', detail:'照片磁贴的画面错位', target:corridorPath } });
  }
  return { set, cancel:tabletTimers, schedule, log:'tablet.view', detail:({desktop:'桌面',start:'开始',reader:'阅读器',photos:'照片',snap:'并排显示',lock:'锁定',login:'登录',crash:'系统停止',boot:'正在启动'})[view] };
}
export function openTabletPhoto(s: World, external: boolean): Effect | undefined {
  if (external && !s.volume.connected) return;
  return { set:{...tabletReset, 'c5.source':external ? 'drive' : 'local', 'c5.photoOpen':true, 'c5.view':'photos', 'c5.lastApp':'photos',
    'c5.zoom':1, 'c5.index':0, ...(external ? {'c5.read':true, 'c5.recent':corridorPath,...(!s.facts['c5.crashed']?{'c5.settled':false}:{})} : {'c5.local':true}) },
    cancel:tabletTimers, sound:external ? 'disk' : 'click', log:'photo.open', detail:external ? '用照片打开外接盘原图' : '打开本地江边相册', target:external ? corridorPath : 'C:\\图片\\江边' };
}
export function endPhoto(s: World, eject = false): Effect {
  const close = !eject || s.facts['c5.source'] === 'drive';
  const set: Facts = { ...tabletReset, ...(close ? {'c5.photoOpen':false, 'c5.source':'', 'c5.view':'desktop', 'c5.lastApp':s.facts['c5.readerOpen'] ? 'reader' : ''} : {}),
    ...(s.facts['c5.tile'] ? {'c5.settled':true} : {}) };
  return { set, cancel:[...tabletTimers,'c5.copy'], ...(eject ? {volume:{connected:false}, sound:'unplug', close:['c5.drive','c5.driveProps']} : {}),
    log:eject ? 'volume.eject' : 'photo.close', detail:eject ? `安全删除 ${s.volume.label} (E:)` : '关闭照片应用', target:eject ? s.volume.id : 'photos' };
}
export function snap(s: World, app: Content, width: number, companion: Content = 'desktop'): Effect {
  const show = app === 'photos' && faultActive(s) && !s.facts['c5.hand'];
  const companionApp = companion === app || companion === 'photos' && faultActive(s) ? 'desktop' : companion;
  const set: Facts = { ...tabletReset, 'c5.view':'snap', 'c5.left':app, 'c5.right':companionApp, 'c5.divider':Math.max(320,Math.min(944,width)),
    'c5.lastApp':app, 'c5.contactPending':show };
  return { set, cancel:tabletTimers, log:'tablet.snap', detail:`${app === 'photos' ? '照片' : '阅读器'}停靠在屏幕左侧`,
    schedule:show ? [{id:'c5.contact',remaining:1050,effect:{actor:'anomaly',ifConnected:true,ifFact:{key:'c5.contactPending',is:true},
      set:{'c5.hand':true,'c5.contactPending':false},log:'photo.snap',detail:'分屏里的图像贴近玻璃',target:corridorPath,sound:'bump'}}] : [] };
}
export function retryPhoto(s: World): Effect | undefined {
  if (!faultActive(s) || !s.facts['c5.hand'] || s.facts['c5.view'] !== 'snap' || s.facts['c5.left'] !== 'photos' || s.facts['c5.phase']) return;
  return { set:{'c5.phase':'retry'}, log:'photo.retry',detail:'重新读取照片预览',target:corridorPath,sound:'disk',schedule:[
    {id:'c5.stripe',remaining:530,effect:{ifConnected:true,ifFact:{key:'c5.phase',is:'retry'},set:{'c5.phase':'stripe'},actor:'anomaly'}},
    {id:'c5.fault',remaining:1920,effect:{ ifConnected:true,ifFact:{key:'c5.phase',is:'stripe'}, actor:'anomaly',resetWindows:true,
      set:{...tabletReset, 'c5.view':'crash','c5.progress':0,'c5.crashed':true,'c5.settled':true,'c5.photoOpen':false,'c5.source':'',
        'c5.readerOpen':false,'c5.lastApp':'',[`${noteKey}.draft`]:null,'c5.copying':false},volume:{connected:false},
      log:'system.stop',detail:'Windows 遇到问题，需要重新启动',target:corridorPath,
      schedule:[{id:'c5.collect',remaining:1350,effect:{set:{'c5.progress':47}}}, {id:'c5.collected',remaining:2650,effect:{set:{'c5.progress':100}}},
        {id:'c5.boot',remaining:3600,effect:{set:{'c5.view':'boot'}}}, {id:'c5.wake',remaining:6800,effect:{set:{'c5.view':'lock'},sound:'startup'}}] }}] };
}
/** A disposal decision only becomes available after the player has witnessed
 * the photo-read failure, and the original drive must be safely detached. */
export function canRecycleTablet(s: World) {
  return !!s.facts['c5.crashed'] && !s.volume.connected;
}

export function unlock(password: string): Effect {
  const ok = password === '0609';
  return { set: { 'c5.view':ok ? 'desktop' : 'login', 'c5.incorrect':!ok }, log:ok ? 'tablet.unlock' : 'tablet.login.failed',
    detail:ok ? '登录本地账户' : '密码不正确', sound:ok ? 'click' : 'error' };
}
export function swipe(origin: 'left' | 'right' | 'lock', dx: number, dy: number, width: number) {
  if (origin === 'lock') return dy < -48 && Math.abs(dy) > Math.abs(dx) ? 'login' : 'cancel';
  if (Math.abs(dy) > Math.abs(dx)) return 'cancel';
  if (origin === 'right') return dx < -30 ? 'charms' : 'cancel';
  return dx >= width * .17 && dx < width * .64 ? 'snap' : dx > 42 ? 'switch' : 'cancel';
}

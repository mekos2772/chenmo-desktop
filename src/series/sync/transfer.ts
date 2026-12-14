import type { Context, Effect, Facts, Timed } from '../core/types';
import { storyStamp } from '../core/story';

export const indexName = '照片整理索引.txt';
export const nightName = '社团夜拍_硬盘版.jpg';
export const sunset = 'IMG_6086.jpg';
export const parents = 'IMG_6084.jpg';
export const small = 'IMG_6086_微信图片.jpg';
export const responseName = '先别关.txt';
export const memoName = '同步核对.txt';
export const archive = 'E:\\收到的照片';
export const onedrive = 'C:\\Users\\陈默\\OneDrive\\个人暂存\\旧照片整理';
export const staging = onedrive + '\\准备归档';
export const line = '以后换电脑挑需要的，不用一上来整盘搬';
export const indexText = '社团那批在大学文件夹，原尺寸留着。压缩小图放另一层。翻目录时先认文件名，别把群里存的当原图。' + line + '。';
export const question = '现在是哪一年了';
export const response = '2026\n已经这么久了吗\n我想再看一眼';
export const memo = '只放个人文件，不放公司材料。旧资料暂存在 C 盘 OneDrive 的个人暂存。准备归档里的晚霞已手动复制到 E 盘“收到的照片”，拍摄时间是昨天 19:42。先停个人暂存同步，核完再弹盘。';
export const sunLine = '有人能看见这里吗';
export const qingLine = '那些照片真的是现在吗';
export const firstCopy = '2011春_社团合影_挑选副本.jpg';
export const rescueName = '2011-05_社团夜拍_硬盘版.jpg';
export const sourcePath = 'E:\\大学\\社团\\2011.05';
export const pack = ['高中\\毕业照.jpg', '大学\\社团\\2011.05\\' + nightName, '资料\\扫描证书.jpg', '资料\\电子书.txt', '资料\\公交路线备忘.txt', '游戏截图\\截图_03.bmp'];
export const distinct = (...items: string[]) => [...new Set(items)];
export const without = (items: string[], remove: string[]) => items.filter(item => !remove.includes(item));
export const mounted = (ctx: Context) => ctx.state.volume.connected && ctx.state.volume.anchor === 'disk';
export const drive = (ctx: Context) => `${ctx.state.volume.label} (E:)`;
export const diskCanRead = (ctx: Context) => mounted(ctx) && !ctx.has('c7.format99') && !ctx.has('c7.formatRunning');
export const onlineCloud = (ctx: Context) => ctx.state.online && !ctx.has('c6.syncPaused') && !ctx.has('c6.syncExcluded');
export const fail = (message: string): Effect => ({ set: { 'c6.error': message }, open: 'sync.error', sound: 'error' });
export const copyKinds = ['personal', 'import', 'archive', 'keep', 'oldLocal', 'rescue', 'backup'] as const;
export type CopyKind = typeof copyKinds[number];
const diskJobs: CopyKind[] = ['personal', 'archive', 'oldLocal', 'rescue', 'backup'];
export const copyNames: Record<CopyKind, [string, string]> = {
  personal: ['E:\\', onedrive], import: ['C:\\Users\\陈默\\Pictures\\手机导入', staging],
  archive: [staging, archive], keep: ['OneDrive - 个人', staging],
  oldLocal: [sourcePath, 'C:\\Users\\陈默\\Pictures\\照片待整理_旧副本'],
  rescue: [sourcePath, 'C:\\Users\\陈默\\Pictures\\照片待整理'], backup: ['E:\\', 'D:\\照片备份_20260609'],
};
const copyId = 'c6.copy.progress';
const upId = 'c6.cloud.upload';
export const addFile = (ctx: Context, name: string) => distinct(...ctx.state.volume.files, `收到的照片\\${name}`);
export const job = (ctx: Context) => ctx.str('c6.copy') as CopyKind | '';
export const inProgress = (ctx: Context) => !!job(ctx) || ctx.has('c7.badFile');

/** Each completed item is committed independently. A cancel drops the remaining
 * chain, never a previous write. Only operations on E: require a live disk. */
export function startCopy(ctx: Context, kind: CopyKind, input: string[], free = false, skipBad = false, resume = false): Effect {
  if (inProgress(ctx) && !resume) return { open: 'sync.transfer' };
  if (diskJobs.includes(kind) && !diskCanRead(ctx)) return fail('无法访问 E:\\。请检查设备是否连接且没有其他写入任务。');
  const files = distinct(...input);
  if (!files.length) return fail('未选择要复制的项目。');
  const local = ctx.list('c6.localFiles');
  const cloud = ctx.list('c6.cloudFiles');
  const pins = ctx.list('c6.pinned');
  const archiveFiles = ctx.list('c6.archived');
  const currentVolume = ctx.state.volume.files;
  const accepted: Record<CopyKind, string[]> = {
    personal: [indexName, nightName], import: [sunset, parents], archive: [sunset, parents], keep: cloud,
    oldLocal: [nightName], rescue: [nightName], backup: pack,
  };
  if (files.some(name => !accepted[kind].includes(name))) return fail('所选文件是聊天压缩图或位于其他文件夹。归档需要“准备归档”里的手机原图，保留拍摄日期和原始尺寸。');
  if ((kind === 'import' || kind === 'archive') && !ctx.has('c6.yearAsked')) return fail('请先核对旧照片整理目录的索引。');
  if (kind === 'keep' && !onlineCloud(ctx)) return fail('OneDrive 无法下载此文件。检查网络连接，并恢复该文件夹的同步。');
  if (kind === 'archive' && !files.every(file => local.includes(file))) return fail('此文件仅联机可用。在 OneDrive 中选择“始终保留在此设备上”，等完整文件下载后再复制。');
  if (kind === 'archive' && !files.every(file => cloud.includes(file))) return fail('准备归档中的原图尚未完成同步。请检查 OneDrive 的状态和网络连接。');
  if (kind === 'archive' && !files.every(file => ctx.list('c6.fileClip').includes(file))) return fail('剪贴板中没有所选文件。');
  const base = ctx.list('c7.backup');
  const bad = kind === 'backup' && !skipBad && files.includes(pack[5]);
  const cloudJob = kind === 'personal' || kind === 'import';
  const freeFiles = free ? distinct(...ctx.list('c6.freeAfter'), ...files) : without(ctx.list('c6.freeAfter'), files);
  const key = kind === 'backup' || kind === 'rescue' ? 'c7.' : 'c6.';
  function step(i: number): Timed {
    const done = files.slice(0, i + 1);
    if (bad && files[i] === pack[5]) return { id: copyId, remaining: 770, effect: {
      ifFact: { key: 'c6.copy', is: kind }, ifOpen: 'sync.transfer', ifConnected: true,
      set: { 'c6.done': files.slice(0, i), 'c7.badFile': true }, log: 'c7.backup.read-error',
      detail: `无法读取　${pack[5]}；已完成项目保留在备份位置。`, target: pack[5], sound: 'error' } };
    const last = i + 1 >= files.length;
    const set: Facts = { 'c6.done': done, 'c6.copy': last ? '' : kind };
    const effect: Effect = { ifFact: { key: 'c6.copy', is: kind }, ifOpen: 'sync.transfer',
      ifConnected: diskJobs.includes(kind) ? true : undefined, ifOnline: kind === 'keep' ? true : undefined,
      log: `${key}${kind}.write`, detail: `${copyNames[kind][1]}\\${files[i]}`, target: files[i], set };
    if (cloudJob || kind === 'keep') set['c6.localFiles'] = distinct(...local, ...done);
    if (kind === 'keep') set['c6.pinned'] = distinct(...pins, ...done);
    if (kind === 'archive') {
      set['c6.archived'] = distinct(...archiveFiles, ...done);
      effect.volume = { files: distinct(...currentVolume, ...done.map(name => `收到的照片\\${name}`)) };
      effect.detail = `已写入并校验　${archive}\\${files[i]}`;
      if (files[i] === parents) set['c6.parentsWritten'] = true;
    }
    if (kind === 'oldLocal') {
      set['c7.deletedLocal'] = without(ctx.list('c7.deletedLocal'), [firstCopy]);
      set['c6.oldCreated'] = storyStamp(ctx.state);
      set['c6.oldLocal'] = true;
      set['c6.oldFaded'] = false;
      effect.detail = `${copyNames.oldLocal[1]}\\${firstCopy}`;
    }
    if (kind === 'rescue') {
      set['c7.deletedLocal'] = without(ctx.list('c7.deletedLocal'), [rescueName]);
      set['c7.rescued'] = true;
      effect.detail = `${copyNames.rescue[1]}\\${rescueName}`;
    }
    if (kind === 'backup') set['c7.backup'] = distinct(...base, ...done);
    if (last) {
      if (bad) set['c7.badFile'] = true;
      else effect.close = 'sync.transfer';
      if (kind === 'archive') {
        set['c6.fileClip'] = [];
        set['c6.folder'] = 'received';
        effect.open = 'sync.explorer';
      }
      if (cloudJob) {
        if (kind === 'personal') { set['c6.staged'] = true; set['c6.stagedFiles'] = distinct(...ctx.list('c6.stagedFiles'), ...done); }
        set['c6.freeAfter'] = freeFiles;
        set['c6.cloudFiles'] = without(cloud, done);
        // The queue tests network state at actual execution. Disconnection
        // leaves the local file intact, with the pending upload restartable.
        if (!ctx.has('c6.syncPaused') && !ctx.has('c6.syncExcluded')) {
          effect.schedule = [upload(distinct(...local, ...done), without(cloud, done), freeFiles, pins)];
        }
      }
    } else effect.schedule = [step(i + 1)];
    return { id: copyId, remaining: kind === 'backup' ? 770 : 1550, effect };
  }
  return { open: 'sync.transfer', set: { 'c6.copy': files.length ? kind : '', 'c6.copyMode': kind,
    'c6.toCopy': files, 'c6.done': [], 'c7.badFile': !files.length && bad },
    cancel: [copyId, upId], schedule: files.length ? [step(0)] : [],
    log: `${key}${kind}.start`, detail: `${copyNames[kind][0]} → ${copyNames[kind][1]}　${input.join('、')}`,
    sound: diskJobs.includes(kind) ? 'disk' : 'click' };
}

export function stopCopy(ctx: Context): Effect {
  return { close: 'sync.transfer', cancel: [copyId], set: { 'c6.copy': '', 'c7.badFile': false },
    log: `c${ctx.state.chapter}.copy.stop`, detail: `复制中止。已完成 ${ctx.list('c6.done').length} 个项目。` };
}
function upload(local: string[], cloud: string[], free: string[], pins: string[]): Timed {
  const freed = without(free, pins);
  return { id: upId, remaining: 1600, effect: { ifOnline: true,
    set: { 'c6.cloudFiles': distinct(...cloud, ...local), 'c6.localFiles': without(local, freed), 'c6.freeAfter': [] },
    log: 'c6.cloud.synced', detail: `OneDrive - 个人　同步 ${without(local, cloud).join('、')}` } };
}
export function resumeCloud(ctx: Context): Timed[] {
  const local = ctx.list('c6.localFiles');
  const cloud = ctx.list('c6.cloudFiles');
  return !inProgress(ctx) && without(local, cloud).length ? [upload(local, cloud, ctx.list('c6.freeAfter'), ctx.list('c6.pinned'))] : [];
}
export const uploading = (ctx: Context) => ctx.state.queue.some(t => t.id === upId);
export function toggleCloud(ctx: Context, paused: boolean, excluded = ctx.has('c6.syncExcluded')): Effect {
  if (inProgress(ctx) && !['keep', 'personal', 'import'].includes(job(ctx))) return { open: 'sync.transfer' };
  const stop = (paused || excluded) && ['keep', 'personal', 'import'].includes(job(ctx)) ? stopCopy(ctx) : {};
  return { ...stop, set: { ...stop.set, 'c6.syncPaused': paused, 'c6.syncExcluded': excluded },
    cancel: [...(stop.cancel ?? []), upId], schedule: paused || excluded || !ctx.state.online ? [] : resumeCloud(ctx),
    log: `c${ctx.state.chapter}.cloud`, detail: `OneDrive - 个人　${excluded ? '个人暂存已停止同步' : paused ? '同步已暂停' : '已恢复同步'}` };
}
export type Availability = 'online' | 'pending' | 'local' | 'pinned';
export function availability(ctx: Context, file: string): Availability {
  if (!ctx.list('c6.localFiles').includes(file)) return 'online';
  if (!ctx.list('c6.cloudFiles').includes(file)) return 'pending';
  return ctx.list('c6.pinned').includes(file) ? 'pinned' : 'local';
}
export function changeCloudFiles(ctx: Context, files: string[], remove: boolean): Effect {
  if (inProgress(ctx)) return { open: 'sync.transfer' };
  if (!files.length) return fail('请选择文件。');
  if (!remove && files.some(file => !ctx.list('c6.cloudFiles').includes(file))) return fail('请等上传完成后再释放此设备上的空间。');
  const set: Facts = { 'c6.localFiles': without(ctx.list('c6.localFiles'), files), 'c6.pinned': without(ctx.list('c6.pinned'), files),
    'c6.fileClip': without(ctx.list('c6.fileClip'), files), 'c6.freeAfter': without(ctx.list('c6.freeAfter'), files) };
  if (remove) {
    if (!onlineCloud(ctx)) return fail('OneDrive 已断开。恢复同步后可从所有设备删除此文件。');
    set['c6.cloudFiles'] = without(ctx.list('c6.cloudFiles'), files);
  }
  return { set, cancel: [upId], log: `c${ctx.state.chapter}.cloud.${remove ? 'delete' : 'free'}`, detail: files.join('、') };
}
export function copyToArchive(ctx: Context, files: string[]): Effect {
  if (!files.length) return fail('请先选择文件。');
  if (files.some(name => name !== sunset && name !== parents)) return fail('归档只保留手机原图。聊天图片已压缩，没有原始拍摄日期。请对照“准备归档”里的文件属性。');
  if (files.some(file => availability(ctx, file) === 'online')) return fail('所选文件仅联机可用。请先右键选择“始终保留在此设备上”。');
  if (files.some(file => availability(ctx, file) === 'pending')) return fail('请等待个人暂存里的原图完成同步。');
  return { set: { 'c6.fileClip': files, 'c6.clipText': '', 'c6.clipSource': '' },
    log: 'c6.archive.copy', detail: `${staging}　复制 ${files.join('、')}` };
}
export function previewDisk(ctx: Context, name: string): Effect {
  if (!diskCanRead(ctx) || (name !== nightName && !ctx.list('c6.archived').includes(name))) return fail('找不到文件，原位置不可用。');
  const first = name === sunset && ctx.has('c6.yearAsked') && !ctx.has('c6.yearKnown');
  const set: Facts = { 'c6.preview': name };
  const effect: Effect = { ifConnected: true, open: 'sync.diskPhoto', set, sound: 'disk',
    log: `c${ctx.state.chapter}.archive.read`, detail: `${archive}\\${name}`, target: name };
  if (first) {
    set['c6.yearKnown'] = true;
    set['c6.response'] = true;
    set['c6.responseAt'] = storyStamp(ctx.state);
    effect.volume = { files: addFile(ctx, responseName) };
    effect.log = 'c6.yearKnown';
    effect.detail = `已验证 ${archive}\\${sunset}　拍摄日期 2026-06-08 19:42`;
  }
  const parentFlash = name === parents && !ctx.has('c6.parentsSeen');
  if (name === parents) {
    set['c6.parentsSeen'] = true;
    if (ctx.state.chapter === 7) set['c7.parentsOpened'] = true;
  }
  set['c6.readFault'] = first || parentFlash;
  if (set['c6.readFault']) effect.schedule = [{ id: 'c6.preview.end', remaining: 1850,
    effect: { ifOpen: 'sync.diskPhoto', ifConnected: true, actor: 'anomaly', set: { 'c6.readFault': false },
      log: 'c6.preview', detail: first ? '2026' : '图像边缘短暂错行。' } }];
  return effect;
}

export function skipUnreadableBackup(ctx: Context): Effect {
  const done = ctx.list('c6.done');
  const remaining = ctx.list('c6.toCopy').filter(name => !done.includes(name) && name !== pack[5]);
  if (!remaining.length) return { set: { 'c6.copy': '', 'c7.badFile': false }, close: 'sync.transfer', log: 'c7.backup.skip',
    detail: `跳过无法读取的文件　${pack[5]}` };
  return startCopy(ctx, 'backup', remaining, false, true, true);
}

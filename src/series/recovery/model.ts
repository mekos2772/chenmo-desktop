import type { Actor, Context, Entry, Facts, StoryState } from '../core/types';

export type EndingCommit = 'clean' | 'restore';

export const ENDING_EVIDENCE_KEYS = [
  'c9.originalOpened',
  'c9.reflectionSeen',
  'c9.questionRead',
  'c9.memoryRead',
  'c9.identitySaved',
  'c9.returnRead',
] as const;

export const CLEANUP_ITEMS = [
  { id: 'temporary', name: '临时文件', sizeMB: 684, description: '系统临时文件' },
  { id: 'delivery', name: '传递优化文件', sizeMB: 1100, description: '传递优化缓存' },
  { id: 'thumbnails', name: '缩略图缓存', sizeMB: 93, description: '可重新生成的预览缓存' },
  { id: 'old-installation', name: '以前的 Windows 安装文件', sizeMB: 42800, description: '包括以前的 Windows 安装和旧用户文件', protected: true },
] as const;

export const DOWNLOAD_FILES = [
  { id: 'printer-driver-copy', name: '打印机驱动_旧版(重复).exe', path: 'C:\\Users\\陈默\\Downloads\\打印机驱动_旧版(重复).exe', date: '2026-05-21' },
  { id: 'meeting-materials', name: '上月会议资料.zip', path: 'C:\\Users\\陈默\\Downloads\\上月会议资料.zip', date: '2026-05-27' },
  { id: 'bookcase-instructions', name: '家具安装说明_书架.pdf', path: 'C:\\Users\\陈默\\Downloads\\家具安装说明_书架.pdf', date: '2026-06-01' },
  { id: 'cabinet-instructions', name: '家具安装说明_边柜.pdf', path: 'C:\\Users\\陈默\\Downloads\\家具安装说明_边柜.pdf', date: '2026-06-01' },
  { id: 'reimbursed-ticket', name: '已报销电子车票.pdf', path: 'C:\\Users\\陈默\\Downloads\\已报销电子车票.pdf', date: '2026-05-18' },
  { id: 'qing-recipe', name: '方晴发的菜谱_番茄.pdf', path: 'C:\\Users\\陈默\\Downloads\\方晴发的菜谱_番茄.pdf', date: '2026-05-30' },
] as const;

export type DownloadFileId = (typeof DOWNLOAD_FILES)[number]['id'];

export type CleanupItemId = (typeof CLEANUP_ITEMS)[number]['id'] | 'recycle-bin';

export interface RecoveryFile {
  id: string;
  name: string;
  path: string;
  source: string;
  size: string;
  date: string;
  status: string;
  protected?: boolean;
  body?: string;
}

export const WINDOWS_OLD_ROOT = 'C:\\Windows.old';
export const WINDOWS_OLD_DOCS = 'C:\\Windows.old\\Users\\陈默\\Documents';
export const SESSION_DOCUMENT_PATH = `${WINDOWS_OLD_DOCS}\\未完成的文本.txt`;
export const ADJUSTED_FILENAME = 'DSC_0518_调整.jpg';
export const ADJUSTED_PATH = `C:\\Users\\陈默\\Pictures\\${ADJUSTED_FILENAME}`;

export const RECOVERY_FILES: RecoveryFile[] = [
  {
    id: 'windows-folder', name: 'Windows', path: `${WINDOWS_OLD_ROOT}\\Windows`,
    source: '本次 Windows 安装保留区', size: '未逐项读取', date: '2026-06-09', status: '目录',
  },
  {
    id: 'program-files-folder', name: 'Program Files', path: `${WINDOWS_OLD_ROOT}\\Program Files`,
    source: '本次 Windows 安装保留区', size: '未逐项读取', date: '2026-06-09', status: '目录',
  },
  {
    id: 'users-folder', name: 'Users', path: `${WINDOWS_OLD_ROOT}\\Users`,
    source: '本次 Windows 安装保留区', size: '未逐项读取', date: '2026-06-09', status: '目录',
  },
  {
    id: 'chenmo-folder', name: '陈默', path: `${WINDOWS_OLD_ROOT}\\Users\\陈默`,
    source: '旧用户目录', size: '未逐项读取', date: '2026-06-09', status: '目录',
  },
  {
    id: 'documents-folder', name: 'Documents', path: WINDOWS_OLD_DOCS,
    source: '旧用户目录', size: '未逐项读取', date: '2026-06-09', status: '目录',
  },
  {
    id: 'recovery-index', name: '旧磁盘恢复记录.html', path: `${WINDOWS_OLD_DOCS}\\旧磁盘恢复记录.html`,
    source: '本次保留区的独立导出文件', size: '未读取属性', date: '2026-06-09', status: '待核查', protected: true,
  },
  {
    id: 'unfinished-text', name: '未完成的文本.txt', path: SESSION_DOCUMENT_PATH,
    source: 'Windows.old 中的会话文本', size: '未读取属性', date: '2026-06-09', status: '待核查', protected: true,
  },
  {
    id: 'session-2008', name: '2008-06-09_会话状态.txt', path: `${WINDOWS_OLD_DOCS}\\2008-06-09_会话状态.txt`,
    source: '本次恢复时保留的独立导出文件', size: '未读取属性', date: '2026-06-09', status: '待核查', protected: true,
  },
  {
    id: 'handoff-table', name: '交接表.docx', path: `${WINDOWS_OLD_DOCS}\\交接表.docx`,
    source: '旧用户的 Office 自动恢复内容', size: '未读取属性', date: '2026-06-09', status: '尚未打开',
    body: '东城活动的现场负责人已换。南城印刷余量等采购回数。供应商电话别留在群里截图，交接人自己开表。周五之前把素材源文件的字体说明补上，不能只给导出图片，下一次还得重做。',
  },
];

export const ACTOR_LABELS: Record<Actor, string> = {
  player: '本机用户', system: '系统', anomaly: '外部写入',
};

const DETAIL_LABELS: Record<string, string> = {
  actor: '发起方', action: '操作', after: '之后', before: '之前', bytes: '字节数', chapter: '章节',
  count: '数量', exposure: '曝光', file: '文件', files: '文件', from: '来源', item: '项目',
  name: '名称', path: '路径', result: '结果', selected: '选择项', size: '大小', source: '来源',
  status: '状态', target: '目标', to: '目标', value: '数值', version: '版本',
};

export function getFactString(facts: Facts, key: string): string | undefined {
  const value = facts[key];
  return typeof value === 'string' ? value : undefined;
}

export function getFactList(facts: Facts, key: string): string[] {
  const value = facts[key];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function getFactNumber(facts: Facts, key: string, fallback = 0): number {
  const value = facts[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function isFactTrue(facts: Facts, key: string): boolean {
  return facts[key] === true;
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '未记录';
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(formatValue).join('、');
  if (typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .map(([key, item]) => `${DETAIL_LABELS[key] ?? key.replace(/[._-]+/g, ' ')}：${formatValue(item)}`)
      .join('；');
  }
  return '未记录';
}

/** Event details are player-facing copy; never leak serialized object syntax. */
export function formatEventDetail(detail: string): string {
  const trimmed = detail.trim();
  if (!trimmed) return '没有附加说明。';
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return detail;
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (typeof parsed === 'string') return parsed;
    if (Array.isArray(parsed)) return parsed.map(formatValue).filter(Boolean).join('；') || '没有附加说明。';
    if (parsed && typeof parsed === 'object') return formatValue(parsed) || '没有附加说明。';
  } catch {
    // A malformed structured value is not shown verbatim to players.
  }
  return '记录内容无法以文字形式显示。';
}

export function formatMegabytes(sizeMB: number): string {
  if (sizeMB >= 1000) return `${(sizeMB / 1000).toFixed(1).replace(/\.0$/, '')} GB`;
  return `${sizeMB} MB`;
}

export function parseEventSnapshot(serialized: string | undefined): Entry[] {
  if (!serialized) return [];
  try {
    const parsed: unknown = JSON.parse(serialized);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((row): row is Entry => {
      if (!row || typeof row !== 'object') return false;
      const entry = row as Partial<Entry>;
      return Number.isInteger(entry.seq) && typeof entry.chapter === 'number' && typeof entry.at === 'string'
        && (entry.actor === 'player' || entry.actor === 'system' || entry.actor === 'anomaly')
        && typeof entry.type === 'string' && typeof entry.detail === 'string';
    });
  } catch {
    return [];
  }
}

export function getCurrentEntries(state: StoryState): Entry[] {
  return state.events.filter((entry) => entry.seq > Number(state.facts['system.lastClearedSeq'] ?? 0));
}

export function displayTime(at:string){
  const instant=Date.parse(at);
  const stamp=Number.isFinite(instant)&&/(Z|[+-]\d\d:\d\d)$/.test(at)?new Date(instant+8*3600000).toISOString():at;
  return stamp.slice(0,19).replace('T',' ');
}

export function displayEvent(entry: Entry) {
  const kind = entry.type;
  if(kind==='c8.recovery.session')return '恢复会话';
  if(kind==='volume.migration')return '设备迁移';
  if(kind==='xp.transfer')return '写入状态';
  if(kind==='message.sent')return '已发送';
  if(kind==='message.received')return '收到消息';
  if(kind.includes('window.'))return kind.includes('open')?'打开窗口':'关闭窗口';
  if(kind.includes('network.'))return '网络连接';
  if(kind.includes('session.'))return '用户会话';
  if(kind.includes('drive.'))return '移动磁盘';
  if(kind.includes('photo'))return '照片';
  if(kind.includes('format'))return '磁盘格式化';
  if(kind.includes('reboot') || kind.includes('restart'))return '重启';
  if(kind.includes('clip'))return '剪贴板';
  if(kind.includes('remote'))return '远程协助';
  if(kind.includes('read'))return '读取文件';
  if(kind.includes('save') || kind.includes('write'))return '写入文件';
  return '应用程序';
}

export const eventTarget=(entry: Entry)=>entry.target && !/^[a-z][\w.-]+$/i.test(entry.target) ? entry.target : '';

export function canReadRecoveryFile(state: StoryState, fileId: string): boolean {
  if(state.ending === 'clean')return false;
  const deleted = getFactList(state.facts, 'c8.recovery.deletedFiles');
  if (deleted.includes(fileId)) return false;
  if (fileId === 'recovery-index') return typeof state.facts['c8.recovery.indexSnapshot'] === 'string';
  if (fileId === 'session-2008') return typeof state.facts['c8.recovery.sessionSnapshot'] === 'string';
  if (fileId === 'unfinished-text') return state.facts['c8.recovery.sessionTextPresent'] !== false
    || typeof state.facts['c8.recovery.initialSessionText'] === 'string'
    || typeof state.facts['c9.session.document'] === 'string';
  return true;
}

export function recoverySnapshotText(state: StoryState, fileId: string): string | undefined {
  if (!canReadRecoveryFile(state, fileId)) return undefined;
  if (fileId === 'recovery-index') return getFactString(state.facts, 'c8.recovery.indexSnapshot');
  if (fileId === 'session-2008') return getFactString(state.facts, 'c8.recovery.sessionSnapshot');
  if (fileId === 'unfinished-text') return getFactString(state.facts, 'c9.session.document')
    ?? getFactString(state.facts, 'c8.recovery.initialSessionText');
  return RECOVERY_FILES.find((file) => file.id === fileId)?.body;
}

export interface EndingStatus {
  allowed: boolean;
  missing: string[];
  reason?: string;
}

export function endingStatus(state: StoryState, commit: EndingCommit, actor: Actor = 'player'): EndingStatus {
  if (actor !== 'player') return { allowed: false, missing: [], reason: '最终确认必须由玩家当下操作。' };
  if (state.chapter !== 9) return { allowed: false, missing: [], reason: '当前不在最终确认阶段。' };
  if (state.volume.anchor !== 'old' || state.ending) return { allowed: false, missing: [], reason: '当前保留状态已经改变，不能提交此操作。' };
  if (state.facts['c9.confirming'] !== commit) return { allowed: false, missing: [], reason: '请先阅读本项后果并完成第一次确认。' };
  const missing = ENDING_EVIDENCE_KEYS.filter((key) => state.facts[key] !== true);
  return missing.length ? { allowed: false, missing } : { allowed: true, missing: [] };
}

export function recordPlayerAction(
  ctx: Context,
  type: string,
  detail: string,
  target: string,
  set: Facts = {},
): void {
  ctx.act({ actor: 'player', set, log: type, detail, target });
}

export function buildRecoveryStartFacts(state: StoryState): Facts {
  const historical = getCurrentEntries(state).filter((entry) => entry.chapter >= 2 && entry.chapter <= 7);
  const snapshots = JSON.stringify([...historical, makeRecoverySnapshotRow(state)]);
  return {
    'c8.storage.selected': [],
    'c8.cleanup.deleted': [],
    'c8.storage.freedMB': 0,
    'c8.recovery.deletedFiles': [],
    'c8.recovery.indexPresent': true,
    'c8.recovery.sessionTextPresent': true,
    'c8.recovery.eventPresent': true,
    'c8.recovery.snapshotAt': state.at,
    'c8.recovery.indexSnapshot': snapshots,
    'c8.recovery.sessionSnapshot': JSON.stringify(historical.filter(entry=>entry.chapter===2)),
    'c8.oldRemovalRequested': false,
  };
}

export function makeRecoverySnapshotRow(state: StoryState): Entry {
  const prior = state.events.at(-1)?.seq ?? Number(state.facts['system.lastClearedSeq'] ?? 0);
  return {
    seq: prior + 1,
    chapter: 8,
    at: state.at,
    actor: 'system',
    type: 'c8.recovery.session',
    detail: '本次系统维护中发现 Windows.old 保留目录，内容尚未核查。',
    target: `${WINDOWS_OLD_DOCS}`,
  };
}

export function cleanupResult(selected: string[], existingRecycleFiles: string[]) {
  const valid = new Set<string>(CLEANUP_ITEMS.map((item) => item.id));
  if (existingRecycleFiles.length) valid.add('recycle-bin');
  const requested = [...new Set(selected.filter((id) => valid.has(id)))];
  const legacyRequested = requested.includes('old-installation');
  const recycleRequested = requested.includes('recycle-bin');
  const ordinary = requested.filter((id) => id !== 'old-installation');
  const freedMB = ordinary.reduce((total, id) => {
    if (id === 'recycle-bin') return total;
    const item = CLEANUP_ITEMS.find((candidate) => candidate.id === id);
    return total + (item && !('protected' in item && item.protected) ? item.sizeMB : 0);
  }, 0);
  return { requested, ordinary, legacyRequested, recycleRequested, freedMB };
}

export function readLegacyEventSnapshot(state: StoryState): Entry[] {
  return parseEventSnapshot(recoverySnapshotText(state,'recovery-index'));
}

export function wasRecoveryEventCleared(state: StoryState): boolean {
  const recovery = Number(state.facts['system.lastClearedSeq'] ?? 0);
  const row = state.events.find((entry) => entry.type === 'c8.recovery.session');
  return Boolean((row && recovery >= row.seq) || state.facts['c8.recovery.eventPresent']===false);
}

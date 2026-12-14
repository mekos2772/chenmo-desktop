import { useState } from 'react';
import type { Actor, Context, Entry } from '../core/types';
import {
  ACTOR_LABELS, canReadRecoveryFile, displayEvent, displayTime, eventTarget, formatEventDetail, getCurrentEntries, parseEventSnapshot, recordPlayerAction,
} from './model';
import './recovery.css';

type Tab = 'current' | 'exported';

export interface EventViewerProps { ctx: Context; chapter: 8 | 9; }

function EventRow({ entry }: { entry: Entry }) {
  return (
    <article className="sy-old-event" data-testid={`sy-old-event-${entry.seq}`}>
      <time>{displayTime(entry.at)}</time>
      <div><strong>{displayEvent(entry)}</strong><div className="sy-old-small">{ACTOR_LABELS[entry.actor]}{eventTarget(entry) ? ` · ${eventTarget(entry)}` : ''}</div></div>
      <div className="sy-old-event-detail">{formatEventDetail(entry.detail)}</div>
    </article>
  );
}

export function EventViewer({ ctx, chapter }: EventViewerProps) {
  const [tab, setTab] = useState<Tab>('current');
  const [openedExport, setOpenedExport] = useState<'recovery-index' | 'session-2008'>();
  const [actorFilter, setActorFilter] = useState<'all' | Actor>('all');
  const [chapterFilter, setChapterFilter] = useState<'all' | string>('all');
  const [search, setSearch] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const current = getCurrentEntries(ctx.state).filter(row=>chapter===9 || row.chapter===8);
  const snapshotName = canReadRecoveryFile(ctx.state, 'recovery-index') ? 'recovery-index'
    : canReadRecoveryFile(ctx.state, 'session-2008') ? 'session-2008' : null;
  const missing = openedExport && !canReadRecoveryFile(ctx.state, openedExport);
  const snapshotRaw = !openedExport || missing ? '' : openedExport === 'recovery-index'
    ? ctx.str('c8.recovery.indexSnapshot') : ctx.str('c8.recovery.sessionSnapshot');
  const snapshot = snapshotRaw ? parseEventSnapshot(snapshotRaw) : [];
  const rows = tab === 'current' ? current : chapter===9 ? snapshot : [];
  const dates = [...new Set(rows.map((entry) => entry.at.slice(0,10)))].sort();
  const filtered = rows.filter((entry) => {
    if (actorFilter !== 'all' && entry.actor !== actorFilter) return false;
    if (chapterFilter !== 'all' && entry.at.slice(0,10) !== chapterFilter) return false;
    const needle = search.trim().toLocaleLowerCase();
    if (!needle) return true;
    return [displayEvent(entry), eventTarget(entry), entry.detail, ACTOR_LABELS[entry.actor]]
      .some((value) => value.toLocaleLowerCase().includes(needle));
  });

  const clearLogs = () => {
    ctx.act({ clearLog: true,set:{'c8.recovery.eventPresent':false} });
    setConfirmClear(false);
    setTab('current');
    setSearch('');
    setActorFilter('all');
    setChapterFilter('all');
  };

  const openExport = () => {
    if (!snapshotName) return;
    recordPlayerAction(ctx, chapter === 8 ? 'c8.recovery.export-opened' : 'c9.recovery.export-opened', '打开仍存在的独立导出文件；以下内容是当时导出的版本，不是当前日志。', snapshotName === 'recovery-index'
      ? 'C:\\Windows.old\\Users\\陈默\\Documents\\旧磁盘恢复记录.html'
      : 'C:\\Windows.old\\Users\\陈默\\Documents\\2008-06-09_会话状态.txt', {
      [`c${chapter}.recovery.exportOpened`]: true,
    });
    setOpenedExport(snapshotName);
    setTab('exported');
  };

  return (
    <main className="sy-old" data-sy-old="recovery-log">
      <header className="sy-old-header">
        <div className="sy-old-heading"><h1>事件查看器</h1><p>Windows 日志　›　{chapter===8?'本次系统维护':'应用程序和系统'}</p></div>
        <button type="button" data-testid="sy-old-clear-log" disabled={current.length === 0} onClick={() => setConfirmClear(true)}>清除日志</button>
      </header>

      <div className="sy-old-tabs" role="tablist" aria-label="记录来源">
        <button type="button" className="sy-old-tab" role="tab" aria-selected={tab === 'current'} data-testid="sy-old-log-tab-current" onClick={() => setTab('current')}>当前日志</button>
        {chapter===9 && <button type="button" className="sy-old-tab" role="tab" aria-selected={tab === 'exported'} data-testid="sy-old-log-tab-exported" disabled={!snapshotName} onClick={openExport}>已保存的日志</button>}
      </div>

      {tab === 'exported' && <section className="sy-old-warning">{openedExport==='recovery-index'?'旧磁盘恢复记录.html':'2008-06-09_会话状态.txt'}　·　{missing?'找不到原文件':'只读'}</section>}

      <section className="sy-old-toolbar" aria-label="筛选">
        <label>发起方 <select value={actorFilter} data-testid="sy-old-log-filter-actor" onChange={(event) => setActorFilter(event.currentTarget.value as 'all' | Actor)}>
          <option value="all">全部</option><option value="player">本机用户</option><option value="system">系统</option><option value="anomaly">外部写入</option>
        </select></label>
        <label>日期 <select value={chapterFilter} data-testid="sy-old-log-filter-chapter" onChange={(event) => setChapterFilter(event.currentTarget.value)}>
          <option value="all">全部</option>{dates.map((value) => <option key={value} value={value}>{value}</option>)}
        </select></label>
        <label>查找 <input value={search} data-testid="sy-old-log-search" onChange={(event) => setSearch(event.currentTarget.value)} placeholder="类型、来源或内容" /></label>
      </section>

      <section className="sy-old-card" aria-label={tab === 'current' ? '当前日志记录' : '已导出事件'}>
        <div className="sy-old-table-head sy-old-row"><span className="sy-old-row-main">时间 / 事件</span><span>{filtered.length} 条可显示</span></div>
        <div className="sy-old-event-list">
          {filtered.map((entry) => <EventRow key={`${tab}-${entry.seq}-${entry.type}`} entry={entry} />)}
          {!filtered.length && <div className="sy-old-empty" data-testid="sy-old-log-empty">{tab === 'current' ? '没有可查看的日志记录。' : missing ? '原文件已被移除。' : '没有与筛选条件相符的事件。'}</div>}
        </div>
      </section>

      {confirmClear && (
        <div className="sy-old-modal-backdrop" role="presentation">
          <section className="sy-old-modal" role="dialog" aria-modal="true" aria-labelledby="sy-old-clear-confirm-title">
            <h2 id="sy-old-clear-confirm-title">清除当前日志？</h2>
            <p>清除后无法还原这些事件。已保存的日志文件不受影响。</p>
            <div className="sy-old-modal-actions"><button type="button" onClick={() => setConfirmClear(false)}>取消</button><button type="button" className="sy-old-primary" data-testid="sy-old-clear-confirm" onClick={clearLogs}>清除日志</button></div>
          </section>
        </div>
      )}
    </main>
  );
}

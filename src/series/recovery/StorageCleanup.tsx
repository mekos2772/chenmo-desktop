import { useState } from 'react';
import { decisionReady } from './session';
import type { Context } from '../core/types';
import {
  CLEANUP_ITEMS, DOWNLOAD_FILES, cleanupResult, formatMegabytes, getFactList, getFactNumber,
  recordPlayerAction, type CleanupItemId,
} from './model';
import './recovery.css';

export interface StorageCleanupProps {
  ctx: Context;
  chapter: 8 | 9;
  onViewRecovery?: () => void;
}

export function StorageCleanup({ ctx, chapter, onViewRecovery }: StorageCleanupProps) {
  const [confirming, setConfirming] = useState(false);
  const selected = getFactList(ctx.state.facts, 'c8.storage.selected');
  const deleted = getFactList(ctx.state.facts, 'c8.cleanup.deleted');
  const deletedDownloads = getFactList(ctx.state.facts, 'c8.downloads.deletedFiles');
  const selectedDownloads = getFactList(ctx.state.facts, 'c8.storage.selectedDownloads');
  const recycleFiles = ctx.list('c7.bin');
  const freedMB = getFactNumber(ctx.state.facts, 'c8.storage.freedMB');
  const viewRecovery = onViewRecovery ?? (() => ctx.open('old-recovery'));
  const plan = cleanupResult(selected, recycleFiles);
  const selectedDownloadRows = DOWNLOAD_FILES.filter((file) => selectedDownloads.includes(file.id) && !deletedDownloads.includes(file.id));
  const visibleOptions = CLEANUP_ITEMS.filter((item) => !deleted.includes(item.id) && (!ctx.state.ending || !('protected' in item && item.protected)));

  const toggle = (id: CleanupItemId, checked: boolean) => {
    const next = checked ? [...selected, id] : selected.filter((item) => item !== id);
    const unique = [...new Set(next)];
    const item = id === 'recycle-bin' ? { name: '回收站内容' }
      : CLEANUP_ITEMS.find((candidate) => candidate.id === id);
    recordPlayerAction(ctx, chapter === 8 ? 'c8.storage.selection' : 'c9.storage.selection', `${checked ? '选中' : '取消选择'}“${item?.name ?? id}”。`, `storage-cleanup.${id}`, {
      'c8.storage.selected': unique,
    });
  };

  const toggleDownload = (id: string, checked: boolean) => {
    const next = checked ? [...selectedDownloads, id] : selectedDownloads.filter((item) => item !== id);
    const file = DOWNLOAD_FILES.find((item) => item.id === id);
    recordPlayerAction(ctx, chapter === 8 ? 'c8.download.selection' : 'c9.download.selection', `${checked ? '选中' : '取消选择'}下载文件“${file?.name ?? id}”。`, file?.path ?? id, {
      'c8.storage.selectedDownloads': [...new Set(next)],
    });
  };

  const confirmDelete = () => {
    const current = cleanupResult(selected, recycleFiles);
    const actuallyRemoved = current.ordinary.filter((id) => id !== 'recycle-bin' && !deleted.includes(id));
    const recycledNow = current.recycleRequested && recycleFiles.length > 0;
    const nextDeleted = [...new Set([...deleted, ...actuallyRemoved, ...(recycledNow ? ['recycle-bin'] : [])])];
    const downloadsNow = selectedDownloadRows;
    const nextDeletedDownloads = [...new Set([...deletedDownloads, ...downloadsNow.map((file) => file.id)])];
    const nextBin = [...new Set([...(recycledNow ? [] : recycleFiles),...downloadsNow.map(file=>file.name)])];
    const set: Record<string, string[] | number | boolean> = {
      'c8.cleanup.deleted': nextDeleted,
      'c8.storage.selected': current.legacyRequested ? ['old-installation'] : [],
      'c8.storage.selectedDownloads': [],
      'c8.storage.freedMB': freedMB + current.freedMB,
      'c8.downloads.deletedFiles': nextDeletedDownloads,
      'c7.bin': nextBin,
    };
    if (current.legacyRequested) {
      set['c8.oldRemovalRequested'] = true;
      if (chapter === 9) set['c9.cleanupRequested'] = true;
    }
    const names = [
      ...actuallyRemoved.map((id) => CLEANUP_ITEMS.find((item) => item.id === id)?.name ?? id),
      ...downloadsNow.map((file) => file.name),
      ...(recycledNow ? [`回收站 ${recycleFiles.length} 个文件`] : []),
    ];
    if (current.legacyRequested) names.push('旧安装文件仅进入核查流程，未删除');
    const type = chapter === 9 ? 'c9.storage.cleanup' : 'c8.storage.cleanup';
    recordPlayerAction(ctx, type, names.length ? `已确认：${names.join('、')}。${current.freedMB ? `本次释放 ${formatMegabytes(current.freedMB)}。` : ''}` : '本次未删除任何文件。', 'storage-cleanup', set);
    setConfirming(false);
    if (current.legacyRequested) {
      if(decisionReady(ctx.state))ctx.open('ending-confirm');
      else viewRecovery();
    }
  };

  return (
    <main className="sy-old" data-sy-old="storage-cleanup">
      <header className="sy-old-header">
        <div className="sy-old-heading">
          <h1>系统 · 存储</h1>
          <p>本地磁盘（C:）　·　管理临时文件和以前的 Windows 安装</p>
        </div>
        {!ctx.state.ending && <button type="button" className="sy-old-subtle" data-testid="sy-old-storage-review" onClick={viewRecovery}>查看保留内容</button>}
      </header>

      <section className="sy-old-card" aria-label="磁盘空间">
        <div className="sy-old-header" style={{ marginBottom: 8 }}>
          <h2>C: 本地磁盘</h2>
          <span className="sy-old-small">已释放 {formatMegabytes(freedMB)}</span>
        </div>
        <div className="sy-old-meter" aria-label={`已释放 ${formatMegabytes(freedMB)}`}><span style={{ width: `${100-(freedMB+1540)/2560}%`,background:freedMB<23000?'#cb402e':'#107ac1' }} /></div>
        <p className="sy-old-small" style={{ marginTop: 8 }}>{formatMegabytes(freedMB+1540)} 可用，共 256 GB</p>
      </section>

      <section className="sy-old-card" aria-label="可清理项目">
        <h2>临时文件</h2>
        <p style={{ marginTop: 4 }}>选择要删除的项目。</p>
        {visibleOptions.map((item) => {
          const checked = selected.includes(item.id);
          return (
            <div className="sy-old-row" key={item.id}>
              <label className="sy-old-check">
                <input
                  type="checkbox"
                  checked={checked}
                  data-testid={`sy-old-storage-select-${item.id}`}
                  onChange={(event) => toggle(item.id, event.currentTarget.checked)}
                />
                <span className="sy-old-row-main">
                  <strong>{item.name}</strong>
                  <span className="sy-old-meta" style={{ display: 'block' }}>{item.description}</span>
                </span>
              </label>
              {item.id==='old-installation' && <button type="button" onClick={viewRecovery}>查看文件</button>}<span className="sy-old-meta">{formatMegabytes(item.sizeMB)}</span>
            </div>
          );
        })}
        {recycleFiles.length > 0 && (
          <div className="sy-old-row" data-testid="sy-old-recycle-bin">
            <label className="sy-old-check">
              <input type="checkbox" checked={selected.includes('recycle-bin')} data-testid="sy-old-storage-select-recycle-bin" onChange={(event) => toggle('recycle-bin', event.currentTarget.checked)} />
              <span className="sy-old-row-main"><strong>回收站</strong><span className="sy-old-meta" style={{ display: 'block' }}>{recycleFiles.length} 个文件</span></span>
            </label>
            <button type="button" data-testid="sy-old-open-bin" onClick={() => ctx.open('recycle-bin')}>查看内容</button>
          </div>
        )}
        {visibleOptions.length === 0 && recycleFiles.length === 0 && <div className="sy-old-empty">没有需要清理的临时文件。</div>}
          <h2 style={{ marginTop: 18 }}>下载目录</h2>
          <p style={{ marginTop: 4 }}>选择要移入回收站的文件。</p>
        {DOWNLOAD_FILES.filter((file) => !deletedDownloads.includes(file.id)).map((file) => (
          <div className="sy-old-row" key={file.id} data-testid={`sy-old-download-${file.id}`}>
            <label className="sy-old-check">
              <input type="checkbox" checked={selectedDownloads.includes(file.id)} data-testid={`sy-old-download-select-${file.id}`} onChange={(event) => toggleDownload(file.id, event.currentTarget.checked)} />
              <span className="sy-old-row-main"><strong>{file.name}</strong><span className="sy-old-meta" style={{ display: 'block' }}>{file.date} · {file.path}</span></span>
            </label>
          </div>
        ))}
        <div className="sy-old-toolbar">
          <button type="button" className="sy-old-primary" data-testid="sy-old-storage-delete" disabled={selected.length === 0 && selectedDownloadRows.length === 0} onClick={() => setConfirming(true)}>删除文件</button>
          {ctx.has('c8.oldRemovalRequested') || ctx.has('c9.cleanupRequested') ? <span className="sy-old-status">旧安装文件仍保留，已进入内容核查。</span> : null}
        </div>
      </section>

      {confirming && (
        <div className="sy-old-modal-backdrop" role="presentation">
          <section className="sy-old-modal" role="dialog" aria-modal="true" aria-labelledby="sy-old-storage-confirm-title">
            <h2 id="sy-old-storage-confirm-title">{plan.legacyRequested?'以前的 Windows 安装文件':'确认删除所选文件？'}</h2>
            {(plan.ordinary.length > 0 || selectedDownloadRows.length > 0) && <p>将删除：{[...plan.ordinary.map((id) => id === 'recycle-bin' ? `回收站中的 ${recycleFiles.length} 个文件` : CLEANUP_ITEMS.find((item) => item.id === id)?.name).filter(Boolean), ...selectedDownloadRows.map((file) => file.name)].join('、')}。可释放 {formatMegabytes(plan.freedMB)}。</p>}
            {plan.legacyRequested && <p className="sy-old-risk">旧版本占用 42.8 GB。删除后将无法回退至之前的系统。此安装中有未完成的应用恢复内容，请先查看旧用户文件。</p>}
            <div className="sy-old-modal-actions">
              <button type="button" data-testid="sy-old-storage-cancel" onClick={() => setConfirming(false)}>取消</button>
              <button type="button" className="sy-old-primary" data-testid="sy-old-storage-confirm" onClick={confirmDelete}>{plan.legacyRequested ? plan.ordinary.length || selectedDownloadRows.length ? '删除其他项目并查看保留内容':'查看保留内容':'删除文件'}</button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

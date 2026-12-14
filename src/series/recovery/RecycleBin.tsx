import { useState } from 'react';
import type { Context } from '../core/types';
import { recordPlayerAction } from './model';
import './recovery.css';

export interface RecycleBinProps { ctx: Context; chapter: 8 | 9; }

export function RecycleBin({ ctx, chapter }: RecycleBinProps) {
  const items = ctx.list('c7.bin');
  const [confirming, setConfirming] = useState(false);
  const clear = () => {
    const actual = ctx.list('c7.bin');
    recordPlayerAction(ctx, chapter === 8 ? 'c8.recycle-bin.cleared' : 'c9.recycle-bin.cleared', `清空回收站中的 ${actual.length} 个实际文件。`, 'C:\\$Recycle.Bin', {
      'c7.bin': [],
    });
    setConfirming(false);
  };

  return (
    <main className="sy-old" data-sy-old="recycle-bin">
      <header className="sy-old-header"><div className="sy-old-heading"><h1>回收站</h1><p>共 {items.length} 个项目</p></div><button type="button" data-testid="sy-old-empty-bin" disabled={!items.length} onClick={() => setConfirming(true)}>清空回收站</button></header>
      <section className="sy-old-card" aria-label="回收站文件">
        <div className="sy-old-row sy-old-table-head"><span className="sy-old-row-main">名称</span><span>状态</span></div>
        {items.map((file, index) => <div className="sy-old-row" key={`${file}-${index}`} data-testid={`sy-old-bin-item-${index}`}><span className="sy-old-row-main">{file}</span><span className="sy-old-meta">已移除原路径；尚未清空</span></div>)}
        {!items.length && <div className="sy-old-empty">回收站为空。</div>}
      </section>
      {confirming && <div className="sy-old-modal-backdrop" role="presentation"><section className="sy-old-modal" role="dialog" aria-modal="true" aria-labelledby="sy-old-empty-bin-title">
        <h2 id="sy-old-empty-bin-title">永久删除回收站中的文件？</h2><p>当前共 {items.length} 个文件。清空后不能从回收站恢复。</p>
        <div className="sy-old-modal-actions"><button type="button" onClick={() => setConfirming(false)}>取消</button><button type="button" className="sy-old-primary" data-testid="sy-old-empty-bin-confirm" onClick={clear}>清空回收站</button></div>
      </section></div>}
    </main>
  );
}

import { useState } from 'react';
import type { Context } from '../core/types';
import { getFactList, recordPlayerAction } from './model';
import { bill, bookValues, money, sheets } from '../sync/book';
import './recovery.css';

export interface Win11DailyProps { ctx: Context; chapter?: 8 | 9; }

export function Win11Daily({ ctx, chapter = 8 }: Win11DailyProps) {
  const chapterKey = `c${chapter}`;
  const sheetSelected = ctx.has('c8.work.sheetSelected');
  const preview = ctx.has('c8.work.previewOpen');
  const exported = ctx.has('c8.work.pdfExported');
  const sent = ctx.has('c8.work.pdfSent');
  const margin = ctx.str('c8.work.margin', 'fit');
  const costs=bookValues(ctx,'cost',true);
  const sheet=sheets('cost',costs)[0];
  const total=bill(costs);
  const draftKey = `${chapterKey}.daily.noteDraft`;
  const savedKey = `${chapterKey}.daily.noteSaved`;
  const checkedKey = `${chapterKey}.daily.checked`;
  const savedNote = ctx.str(savedKey);
  const noteDraft = ctx.str(draftKey, savedNote || (chapter === 8
    ? '两个番茄配三个蛋。她不喜欢太甜，糖只放一点；盐等番茄炒出汁再放。周三加班可以叫外卖，不要买菜放到周末烂。'
    : '明天先问清楚。快递箱、书架宽度和宽带迁移分开处理，不着急一次做完。'));
  const checked = getFactList(ctx.state.facts, checkedKey);
  const [tab, setTab] = useState<'work' | 'notes'>(chapter === 8 ? 'work' : 'notes');
  const tasks = chapter === 8 ? ['买两个番茄', '买鸡蛋', '周六再量书架'] : ['问清楚明天工作表的地址', '确认书架宽度', '整理快递箱'];
  const exportRows = () => {
    recordPlayerAction(ctx, 'c8.work.sheet-selected', '选择六月门店活动表用于打印预览。', '六月门店活动表.xlsx', {
      'c8.work.sheetSelected': !sheetSelected,
    });
  };

  const openPreview = () => {
    recordPlayerAction(ctx, 'c8.work.preview-opened', '打开当前已选择工作表的打印预览。', '六月门店活动表.xlsx', {
      'c8.work.previewOpen': true,
      'c8.work.previewPageCount': margin === 'fit' ? 3 : 4,
    });
  };

  const cancelPreview = () => recordPlayerAction(ctx, 'c8.work.preview-cancelled', '关闭打印预览；未创建 PDF 文件。', '六月门店活动表.xlsx', {
    'c8.work.previewOpen': false,
  });

  const savePdf = () => {
    if (!preview || !sheetSelected) return;
    const pages = margin === 'fit' ? 3 : 4;
    recordPlayerAction(ctx, 'c8.work.pdf-exported', `导出所选工作表为六月门店活动表_核对版.pdf，共 ${pages} 页；本机文件已创建。`, 'C:\\Users\\陈默\\Documents\\工作\\六月门店活动表_核对版.pdf', {
      'c8.work.previewOpen': false,
      'c8.work.pdfExported': true,
      'c8.work.pdfSent': false,
      'c8.work.pdfPages': pages,
      'c8.work.pdfTotal': Number.isFinite(total)?total:0,
      'c8.work.pdfRows':sheet.rows.map(row=>row.join('　')),
      'c8.work.pdfPath': 'C:\\Users\\陈默\\Documents\\工作\\六月门店活动表_核对版.pdf',
    });
  };

  const saveNote = () => {
    if (!noteDraft.trim()) return;
    recordPlayerAction(ctx, `${chapterKey}.daily.note-saved`, `保存日常便笺；正文共 ${noteDraft.trim().length} 个字符。`, `${chapterKey} 日常便笺.txt`, {
      [savedKey]: noteDraft.trim(),
      [draftKey]: noteDraft.trim(),
      [`${chapterKey}.daily.noteExists`]: true,
    });
  };

  const toggleTask = (task: string, value: boolean) => {
    const next = value ? [...checked, task] : checked.filter((item) => item !== task);
    recordPlayerAction(ctx, `${chapterKey}.daily.task-changed`, `${value ? '勾选' : '取消'}日常待办“${task}”。`, `${chapterKey} 日常清单`, {
      [checkedKey]: [...new Set(next)],
    });
  };

  return (
    <main className="sy-old" data-sy-old="daily-work">
      <header className="sy-old-header"><div className="sy-old-heading"><h1>文档</h1><p>C:\Users\陈默\Documents</p></div><span className="sy-old-small">最近使用</span></header>
      <nav className="sy-old-tabs" aria-label="本机文件视图">
        <button type="button" className="sy-old-tab" aria-selected={tab === 'work'} onClick={() => setTab('work')}>工作簿</button>
        <button type="button" className="sy-old-tab" aria-selected={tab === 'notes'} onClick={() => setTab('notes')}>日常便笺</button>
      </nav>
      {tab === 'work' && <>
      <section className="sy-old-card">
        <h2>618门店活动执行表_复盘.xlsx</h2>
        <label className="sy-old-check" style={{ marginTop: 10 }}>
          <input type="checkbox" checked={sheetSelected} data-testid="sy-old-work-select-sheet" onChange={exportRows} />
          <span><strong>六月门店活动表</strong><span className="sy-old-meta" style={{ display: 'block' }}>只导出当前选中的工作表。</span></span>
        </label>
        <table className="sy-old-costs"><thead><tr>{sheet.headings.map(label=><th key={label}>{label}</th>)}</tr></thead><tbody>{sheet.rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody></table>
        <p className="sy-old-small" style={{ marginTop: 9 }}>{sheet.note}</p>
        <div className="sy-old-toolbar">
          <button type="button" data-testid="sy-old-work-preview" disabled={preview} onClick={openPreview}>打印预览</button>
          {exported && <span className="sy-old-status" data-testid="sy-old-work-export-status">已保存 PDF　·　{ctx.num('c8.work.pdfPages')} 页{sent ? '　·　已发送给孙姐' : ''}</span>}
          <button type="button" data-testid="sy-old-open-chat-for-pdf" onClick={() => ctx.open('win11-chat')}>打开微信</button>
        </div>
      </section>
      {preview && <div className="sy-old-modal-backdrop" role="presentation">
        <section className="sy-old-modal" role="dialog" aria-modal="true" aria-labelledby="sy-old-pdf-preview-title">
          <h2 id="sy-old-pdf-preview-title">打印预览 · 六月门店活动表</h2>
          {sheetSelected?<div className="sy-old-card"><div className="sy-old-row"><strong className="sy-old-row-main">物料汇总</strong><span>第 1 页，共 {margin==='fit'?3:4} 页</span></div>{sheet.rows.slice(0,-1).map((row,i)=><div className="sy-old-row" key={i}><span className="sy-old-row-main">{row[0]}　{row[1]}</span><span>{row[4]} 元</span></div>)}<div className="sy-old-row"><span className="sy-old-row-main">合计</span><strong>{money(total)} 元</strong></div></div>:<div className="sy-old-empty">没有选中的工作表。</div>}
          <label className="sy-old-row"><span className="sy-old-row-main">页边距</span><select value={margin} data-testid="sy-old-work-margin" onChange={(event) => {
            const value = event.currentTarget.value;
            recordPlayerAction(ctx, 'c8.work.margin-changed', `将打印页边距设为${value === 'fit' ? '适应页面' : '普通'}。`, '六月门店活动表.xlsx', {
              'c8.work.margin': value,
              'c8.work.previewPageCount': value === 'fit' ? 3 : 4,
            });
          }}><option value="fit">适应页面</option><option value="normal">普通</option></select></label>
          <div className="sy-old-modal-actions"><button type="button" data-testid="sy-old-work-preview-cancel" onClick={cancelPreview}>返回工作簿</button><button type="button" className="sy-old-primary" data-testid="sy-old-work-save-pdf" disabled={!sheetSelected} onClick={savePdf}>导出并保存 PDF</button></div>
        </section>
      </div>}
      </>}
      {tab === 'notes' && <section className="sy-old-card" data-testid="sy-old-daily-notes">
        <h2>{chapter === 8 ? '番茄炒蛋改良记录.txt' : '明天先问清楚.txt'}</h2>
        <p className="sy-old-small" style={{ marginTop: 5 }}>{noteDraft!==savedNote?'未保存':'本机已保存'}</p>
        <textarea className="sy-old-textarea" aria-label="日常便笺正文" data-testid="sy-old-daily-note-text" value={noteDraft} onChange={(event) => ctx.act({ set: { [draftKey]: event.currentTarget.value } })} />
        <div className="sy-old-toolbar">
          <button type="button" className="sy-old-primary" data-testid="sy-old-daily-note-save" disabled={!noteDraft.trim() || noteDraft.trim() === savedNote} onClick={saveNote}>保存便笺</button>
          <button type="button" data-testid="sy-old-daily-open-chat" onClick={() => ctx.open('win11-chat')}>打开微信</button>
        </div>
        <h3 style={{ marginTop: 14 }}>{chapter === 8 ? '晚饭与周末' : '还可以慢慢处理'}</h3>
        {tasks.map((task) => <label className="sy-old-check" style={{ marginTop: 8 }} key={task}><input type="checkbox" checked={checked.includes(task)} onChange={(event) => toggleTask(task, event.currentTarget.checked)} /><span>{task}</span></label>)}
        {chapter===9 && ctx.has('c8.daily.noteExists') && <details><summary>番茄炒蛋改良记录.txt</summary><p>{ctx.str('c8.daily.noteSaved')}</p></details>}
        {ctx.has('c8.handoff.copy')&&<details><summary>交接表.docx</summary><p>{ctx.str('c8.handoff.copy')}</p></details>}
        {ctx.list('c8.copiedPaths').length>0&&<button type="button" onClick={()=>ctx.act({set:{[draftKey]:[noteDraft,...ctx.list('c8.copiedPaths')].join('\n')}})}>粘贴已复制的路径</button>}
      </section>}
    </main>
  );
}

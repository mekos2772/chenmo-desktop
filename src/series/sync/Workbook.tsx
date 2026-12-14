import { useState } from 'react';
import type { Context } from '../core/types';
import { bill, bookDirty, bookFor, bookKey, bookNames, editBook, invoice, money, saveBook, sendBook, sheets, bookValues } from './book';

export interface WorkbookProps { ctx: Context; book?: ReturnType<typeof bookFor>; }

export function Workbook({ ctx, book = bookFor(ctx) }: WorkbookProps) {
  const [active, setActive] = useState(0);
  const [sent, setSent] = useState('');
  const [selectedRow, selectRow] = useState(0);
  const [slip, showSlip] = useState(false);
  const values = bookValues(ctx, book);
  const currentSheets = sheets(book, values);
  const sheet = currentSheets[Math.min(active, currentSheets.length - 1)];
  const key = bookKey(book);
  const ask = ctx.has(key + '.prompt');
  const setAsk = (value: boolean) => ctx.act({ set: { [key + '.prompt']: value } });
  const revision = ctx.num(key + '.revision');
  const data = book === 'cost' ? `合计 ${money(bill(values))} 元` : `版本 ${Math.max(1, revision + 1)}`;
  const attach = (version: 'morning' | 'latest' | 'checked') => {
    if (!ctx.state.online || ctx.has('c7.signedOut')) { setSent('微信未连接，文件没有发出。'); return; }
    if (bookDirty(ctx, book)) { setSent('有尚未保存的更改。请先保存，再选择要发送的版本。'); return; }
    const result = sendBook(ctx, book, version);
    ctx.act(result);
    setSent(version === 'morning' ? '已将上午的版本附加到孙姐会话。' : '已将保存的文件附加到孙姐会话。');
  };
  const close = () => {
    if (bookDirty(ctx, book)) { setAsk(true); return; }
    ctx.act({ close: 'sync.workbook' });
  };
  return <section className="sy-sync sy-sheet" aria-label={bookNames[book]} data-app="sync.workbook" onKeyDown={event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      event.preventDefault(); ctx.act(saveBook(ctx, book)); setSent('已保存到本机。');
    }
  }}>
    <header className="sy-sheet__ribbon"><div className="sy-sheet__tabs"><b>文件</b><b className="is-selected">开始</b><b>插入</b><b>页面布局</b><b>公式</b><b>数据</b><b>审阅</b><b>视图</b></div>
      <div className="sy-sheet__tools"><span>粘贴</span><span>字体　宋体　　10　 <b>B</b>　<i>I</i></span><span>对齐　　自动换行　　合并居中</span><span>∑　自动求和</span><span>筛选</span><button onClick={close} aria-label="关闭工作簿">×</button></div>
    </header>
    <div className="sy-sheet__formula"><span>{Object.keys(sheet.editable)[0] ?? 'A1'}</span><b>fx</b><span>{sheet.name}</span><small>{bookNames[book]}</small></div>
    <div className="sy-sheet__grid-wrap"><table className="sy-sheet__grid"><thead><tr><th></th>{sheet.headings.map((heading, i) => <th key={heading}>{String.fromCharCode(65 + i)}</th>)}</tr><tr><th></th>{sheet.headings.map(heading => <th key={heading}>{heading}</th>)}</tr></thead><tbody>
      {sheet.rows.map((row, ri) => <tr key={`${ri}-${row[0]}`} onClick={()=>selectRow(ri+2)} onFocus={()=>selectRow(ri+2)} style={book==='cost' && selectedRow===ri+2?{outline:'2px solid #217346',outlineOffset:-2}:undefined}><th>{book==='cost'?<button type="button" style={{background:'none',color:'inherit',border:0,width:'100%',cursor:'pointer'}} aria-label={`选择第 ${ri+2} 行`}>{ri+2}</button>:ri+2}</th>{row.map((value, ci) => {
        const address = `${String.fromCharCode(65 + ci)}${ri + 2}`;
        const editIndex = sheet.editable[address];
        const isTotal = book === 'cost' && row[0] === '合计';
        return <td className={isTotal ? 'is-total' : editIndex !== undefined ? 'is-editable' : ''} key={address} data-cell={address}>
          {editIndex === undefined ? value : <input aria-label={`${sheet.name} ${address} ${sheet.headings[ci]}`} value={value}
            onChange={event => ctx.act(editBook(ctx, book, editIndex, event.target.value))} />}
        </td>;
      })}</tr>)}
    </tbody></table></div>
    <div className="sy-sheet__note"><b>单据备注</b><span>{sheet.note}</span><span className="sy-sheet__status">{ctx.has(key + '.draft') && bookDirty(ctx, book) ? '未保存' : '已保存'}　　{data}</span></div>
    <footer className="sy-sheet__footer"><div className="sy-sheet__tabs-bottom">{currentSheets.map((tab, i) => <button key={tab.name} aria-pressed={i === active} className={i === active ? 'is-selected' : ''} onClick={() => setActive(i)}>{tab.name}</button>)}</div><span>就绪　　　100%</span></footer>
    <div className="sy-sheet__actions">
      {book === 'cost' && <button type="button" onClick={() => {
        if(![3,4].includes(selectedRow)||!values[2]){setSent('这行有独立的单据，不能整行删除。可直接改数量。');return;}
        const change=editBook(ctx,book,2,'');
        if(selectedRow===3 && values[1]!==values[2]) change.set={ [key+'.draft']:[values[0],values[2],'',values[3]] };
        ctx.act(change);setSent(`已删除第 ${selectedRow} 行。请检查合计。`);selectRow(0);
      }} disabled={!selectedRow}>删除所选行</button>}
      <button type="button" onClick={() => { ctx.act(saveBook(ctx, book)); setSent('已保存新的工作簿版本。'); }}>{bookDirty(ctx, book) ? '保存' : '保存副本'}</button>
      {book === 'cost' ? <button type="button" onClick={() => attach('checked')}>发送核对版</button> : <button type="button" onClick={() => attach('latest')}>发送已保存版本</button>}
      <button type="button" className="sy-sheet__secondary" onClick={() => attach('morning')}>附加上午版本</button>
      <button type="button" className="sy-sheet__secondary" onClick={() => showSlip(true)}>查看单据</button>
      <button type="button" className="sy-sheet__secondary" onClick={() => setSent(ctx.str(key+'.receipt','本次还没有发送记录。'))}>发送回执</button>
      <span className="sy-sheet__notice" role="status">{sent}</span>
    </div>
    {slip && <div className="sy-sync__shade"><section className="sy-sync__dialog" role="dialog" aria-modal="true" aria-label="单据"><h3>{invoice(book)[0]}</h3>{invoice(book).slice(1).map(line=><p key={line}>{line}</p>)}<button onClick={()=>showSlip(false)}>返回工作簿</button></section></div>}
    {ask && <div className="sy-sync__shade"><section className="sy-sync__dialog" role="dialog" aria-modal="true" aria-label="保存工作簿？"><h3>保存对“{bookNames[book]}”的更改？</h3><p>有未保存的更改。是否保存？</p><button onClick={() => { ctx.act(saveBook(ctx, book)); setAsk(false); ctx.act({ close: 'sync.workbook' }); }}>保存</button><button onClick={() => { ctx.act(saveBook(ctx, book, true)); setAsk(false); ctx.act({ close: 'sync.workbook' }); }}>不保存</button><button onClick={() => setAsk(false)}>取消</button></section></div>}
  </section>;
}

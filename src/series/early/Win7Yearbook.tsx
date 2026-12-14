import { useRef, useState } from 'react';
import type { Context, PhotoId } from '../core/types';
import { Photo, nightCollageUrl } from '../photos/Photo';
import { aeroKeys as a, album, albumFits, albumName, canReadPhoto, description, editAlbum, insertPhoto, nightDate, nightFile, settleAlbum, stopViewer, viewerOperation, type Album } from './yearbook';
import './yearbook.css';
import './college-review.css';

export function Win7Yearbook({ ctx, onPower }: { ctx: Context; onPower?: (saving:boolean) => void }) {
  const { state } = ctx, doc = album(state), fits = albumFits(doc), page = ctx.num('c3.word.page', 1);
  const [dialog, setDialog] = useState<'insert'|'text'|''>('');
  const [picture, setPicture] = useState<PhotoId>();
  const [selected, select] = useState(false);
  const drag = useRef<{ x: number; width: number; size: number } | null>(null);
  const excerpt = useRef<HTMLTextAreaElement>(null);
  const clip = ctx.str(a.clip);
  const editable = doc.photo && page === 3;
  const update = (patch: Partial<Album>) => ctx.act(editAlbum(patch));
  const jump = (n: number) => ctx.act({ set: { 'c3.word.page': n } });
  const insert = (photo: PhotoId, via: 'paste'|'insert') => { ctx.act(insertPhoto(photo, via)); select(true); setDialog(''); };
  const settle = (choice: 'save'|'discard'|'cancel') => {
    ctx.act(settleAlbum(state, choice));
    if (ctx.str('c3.word.confirm') === 'power' && choice !== 'cancel') onPower?.(choice==='save');
  };
  const photoOptions: [PhotoId, string][] = [['campus','校门口.jpg'],['dinner','散伙饭.jpg']];
  if (canReadPhoto(state,false) || canReadPhoto(state,true)) photoOptions.unshift(['night',nightFile]);
  const caption = <div className="e3-caption"><input data-word="title" aria-label="照片标题" value={doc.title} onChange={e => update({ title:e.target.value })}/>
    <p>{doc.photo === 'night' ? '2011 年 5 月 14 日　｜　社团活动收尾' : doc.photo === 'dinner' ? '毕业聚餐' : '校园留影'}</p>
    <textarea data-word="caption" aria-label="照片说明" value={doc.caption} placeholder="单击此处添加说明" onChange={e => update({ caption:e.target.value })}/></div>;
  return <section className="e3-word" data-word-page={page} onKeyDown={e => {
    if (!e.ctrlKey && !e.metaKey) return;
    if (e.key.toLowerCase() === 's') { e.preventDefault(); settle('save'); }
    if (e.key.toLowerCase() === 'v' && clip === 'night') { e.preventDefault(); insert('night','paste'); }
  }}>
    <div className="e3-tabs"><button data-word="save" title="保存 (Ctrl+S)" onClick={() => settle('save')}><i/>保存</button><b>开始</b><button onClick={() => setDialog('insert')}>插入</button><button onClick={() => jump(3)}>页面布局</button>{!!editable && <b>图片工具　格式</b>}</div>
    <div className="e3-ribbon">
      <div><button data-word="paste" disabled={clip !== 'night'} onClick={() => insert('night','paste')}>粘贴</button><small>剪贴板</small></div>
      <div><button data-word="insert" onClick={() => { setPicture(undefined); setDialog('insert'); }}>图片…</button><button onClick={() => setDialog('text')}>文件中的文字…</button><small>插入</small></div>
      <div><label>文字环绕 <select data-word="wrap" disabled={!editable} value={doc.wrap} onChange={e => { select(true); update({ wrap:e.target.value as Album['wrap'] }); }}><option value="inline">嵌入型</option><option value="square">四周型</option><option value="above">上下型</option></select></label><small>排列</small></div>
      <div><label>宽度 <input data-word="size" type="range" min={35} max={100} value={doc.size} disabled={!editable} onChange={e => update({ size: +e.target.value })}/> {doc.size}%</label><small>大小</small></div>
    </div>
    <div className="e3-desk"><aside>{[1,2,3,...(fits ? [] : [4])].map(p => <button key={p} data-word={`page-${p}`} aria-pressed={page===p} onClick={() => jump(p)}><i>{p===1?'2008 — 2012':p===2?'目录':p===3?doc.photo ? <Photo id={doc.photo} alt=""/>:'社团':doc.title}</i>{p}</button>)}</aside>
      <div className="e3-scroll" key={page}><div className="e3-ruler"/><article className="e3-sheet" onPointerDown={e => { if (!(e.target as HTMLElement).closest('.e3-figure')) select(false); }}>
        {page === 1 ? <>
          <h1>2008 — 2012</h1>
          <div className="e3-slots" aria-hidden="true">{Array.from({length:6},(_,i) => <i key={i}/>)}</div>
          <div className="e3-cover-note" role="note"><b>批注</b>封面六格留白，社团照排在<button onClick={() => jump(3)}>第 3 页</button>。</div>
          <input className="e3-cover" aria-label="封面寄语" value={doc.cover} onChange={e => update({ cover:e.target.value })}/>
        </> : page === 2 ? <><h1>目　录</h1><button className="e3-toc" onClick={() => jump(3)}>{doc.title} ······················· {fits ? 3 : 4}</button></> : page === 4 ? caption : <>
          <div className="e3-page-title">五月　·　收工以后</div>
          {doc.photo ? <div className="e3-figure" data-word="picture" data-wrap={doc.wrap} data-selected={selected} style={{width:`${doc.size}%`}} onPointerDown={() => select(true)}>
            <Photo id={doc.photo} alt="嵌入的图片"/>
            <button aria-label="拖动调整图片大小" data-word="corner" onPointerDown={e => {
              e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, width:e.currentTarget.parentElement!.getBoundingClientRect().width, size:doc.size };
            }} onPointerMove={e => { const d=drag.current; if (d?.width) update({ size:d.size * (1+(e.clientX-d.x)/d.width) }); }} onLostPointerCapture={() => { drag.current = null; }}/>
          </div> : <button className="e3-empty" onClick={() => setDialog('insert')}>插入图片</button>}
          {fits ? caption : <div className="e3-auto-break" role="note">
            <span>自动分页</span>图下空间不足，标题和说明已一起移至<button onClick={() => jump(4)}>第 4 页</button>。
          </div>}</>}
        <small>—　{page}　—</small></article>{page === 3 && !fits && <article className="e3-sheet" data-overflow>{caption}<small>—　4　—</small></article>}
      </div>
    </div>
    <footer><span>页码　{page}/{fits?3:4}　　字数　{doc.cover.length+doc.caption.length+doc.title.length}</span><span>中文（中国）</span><span>打印布局　 80%</span></footer>
    {dialog && <div className="e3-modal"><section role="dialog" aria-label={dialog==='insert'?'插入图片':'插入文字'}><h3>{dialog === 'insert' ? '插入图片' : '纪念册文字.txt'}</h3>
      {dialog === 'insert' ? <div className="e3-choice">{photoOptions.map(([id,name]) => <button data-insert={id} key={id} aria-pressed={picture===id} onClick={() => setPicture(id)} onDoubleClick={() => insert(id,'insert')}><Photo id={id} alt=""/>{name}</button>)}</div> :
        <textarea className="e3-text" ref={excerpt} readOnly defaultValue={ctx.str('note.c3.text.saved', description)} onFocus={e => e.target.select()}/>}
      <footer><button disabled={dialog==='insert' && !photoOptions.some(([id]) => id===picture)} onClick={() => {
        if (dialog==='insert' && picture) insert(picture,'insert');
        else if (excerpt.current) {
          const t=excerpt.current;
          ctx.act({ set: { ...editAlbum({ caption:t.value.slice(t.selectionStart,t.selectionEnd) || t.value }).set, 'c3.word.page':3 } }); setDialog('');
        }
      }}>插入</button><button onClick={() => setDialog('')}>取消</button></footer></section></div>}
    {ctx.has('c3.word.confirm') && <div className="e3-modal"><section role="dialog" aria-label="保存更改"><h3>Microsoft Office Word</h3><p>是否保存对“{albumName(state).replace(' *','')}”的更改？</p>
      <footer><button data-word="yes" onClick={() => settle('save')}>是(Y)</button><button data-word="no" onClick={() => settle('discard')}>否(N)</button><button data-word="cancel" onClick={() => settle('cancel')}>取消</button></footer></section></div>}
  </section>;
}

export function AeroPhotoViewer({ ctx }: { ctx: Context }) {
  const [info, setInfo] = useState(false), [zoom,setZoom] = useState(1);
  const { state } = ctx, local = ctx.str(a.source)==='local', valid = canReadPhoto(state,local), pulse = ctx.str(a.pulse);
  const op = ctx.str(a.operation), working = op==='copy' || op==='check';
  const path = local ? '桌面临时\\纪念册预览' : `${state.volume.label} (E:)\\大学\\2011-05 社团夜拍`;
  const operation = (kind:'copy'|'check') => { const effect=viewerOperation(state,kind); if (effect) ctx.act(effect); };
  const toClipboard = () => { if (valid) ctx.act({set:{[a.clip]:'night'},log:'photo.clipboard',detail:`复制图片　${path}\\${nightFile}`,target:nightFile}); };
  return <section className="e3-viewer" data-viewer={local?'local':'disk'} onKeyDown={e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='c') { e.preventDefault(); toClipboard(); } }}>
    <div className="e3-view-tools"><button data-viewer-act="properties" disabled={!valid} onClick={() => { setInfo(true); ctx.act({log:'file.properties',detail:`${path}\\${nightFile}　${nightDate}`,target:nightFile}); }}>属性</button>
      <button data-viewer-act="copy" disabled={!valid} onClick={toClipboard}>复制图片</button>
      <button data-viewer-act="local" disabled={local || !valid} onClick={() => operation('copy')}>复制到本机…</button>
      <button data-viewer-act="check" disabled={!canReadPhoto(state,false)} onClick={() => operation('check')}>磁盘检查</button></div>
    <div className="e3-view-stage" data-redraw={valid && !local ? pulse : ''}>
      {valid ? <div className="e3-view-frame" style={{transform:`scale(${zoom})`}}><Photo id="night" alt="社团夜拍"/>
        {!local && pulse==='splice' && <img className="e3-splice" data-gentle={state.gentle} src={nightCollageUrl} alt=""/>}</div> : <p>无法显示此图片。文件可能已被移动，或设备未连接。</p>}
    </div>
    <div className="e3-view-footer"><span>{path}</span><button data-viewer-act="switch" disabled={local?!canReadPhoto(state,false):!ctx.has(a.local)} onClick={() => {
      setZoom(1); ctx.act({ set: { [a.source]:local?'disk':'local',[a.pulse]:null,...(!local?{'c3.viewer.localOpened':true}:{}) },log:'viewer.open',detail:local?'在原盘打开':'打开本机副本',target:nightFile });
    }}>{local?'查看原盘':'查看本机副本'}</button><button aria-label="缩小" onClick={() => setZoom(Math.max(1,zoom-.25))}>−</button><button aria-label="放大" onClick={() => setZoom(Math.min(3,zoom+.25))}>＋</button></div>
    {(info || op) && <div className="e3-modal"><section role="dialog"><h3>{info?'属性':op.startsWith('cop')?'复制文件':'检查磁盘'}</h3>
      {info ? <dl><dt>文件名</dt><dd>{nightFile}</dd><dt>标题</dt><dd>DSC_0518</dd><dt>位置</dt><dd>{path}</dd><dt>拍摄时间</dt><dd>{nightDate}</dd><dt>尺寸</dt><dd>1600 × 1200</dd></dl> : working ? <><p>{op==='copy'?'正在复制到 桌面临时\\纪念册预览…':'正在检查文件系统…'}</p><progress/></> : <p>{op==='copied'?'已复制到“桌面临时\\纪念册预览”。':'未发现需要修复的问题。'}</p>}
      <footer><button data-viewer-act="dismiss" onClick={() => { setInfo(false); if (op) ctx.act(stopViewer()); }}>{working?'取消':'确定'}</button></footer></section></div>}
  </section>;
}

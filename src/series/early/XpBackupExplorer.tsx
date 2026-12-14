import { useRef, useState, type ReactNode } from 'react';
import type { Context, Effect } from '../core/types';
import { XpPhoto } from './XpPhoto';
import { Folder, type FolderEntry } from '../ui/Folder';
import { backupBusy, backupKeys as k, beginTransfer, cancelBackup, createDirectory, decideConflict, fileSize, spaceRemaining, startBackup, storedPhotos, transferReady, writeProgress, type BackupPhoto } from './backup';
import './early.css';

interface BackupProps {
  ctx: Context;
  catalogue: BackupPhoto[];
  sourceIds?: string[];
  drive?: string;
  finalBatch?: boolean;
  onOpenDisk?: (file: BackupPhoto) => void;
}

function XpIcon({ name, size = 16 }: { name: string; size?: number }) {
  return <img alt="" draggable={false} width={size} height={size} src={`assets/themes/xp/shell-original/${name}-${size}.png`}/>;
}

function Dialog({ title, close, children, wide = false }: { title: string; close: () => void; children: ReactNode; wide?: boolean }) {
  const drag = useRef<{x: number; y: number} | null>(null);
  return <div className="e2-layer"><section className="e2-dialog" data-wide={wide} role="dialog" aria-label={title}>
    <header onPointerDown={e => {
      if (e.button !== 0 || (e.target as Element).closest('button')) return;
      const box = e.currentTarget.parentElement!, bounds = box.getBoundingClientRect();
      drag.current = { x: (e.clientX - bounds.left) * box.offsetWidth / bounds.width, y: (e.clientY - bounds.top) * box.offsetHeight / bounds.height };
      e.currentTarget.setPointerCapture(e.pointerId);
    }} onPointerMove={e => {
      if (!drag.current) return;
      const box = e.currentTarget.parentElement!, parent = box.parentElement!, rect = parent.getBoundingClientRect();
      const x = (e.clientX - rect.left) * parent.offsetWidth / rect.width - drag.current.x;
      const y = (e.clientY - rect.top) * parent.offsetHeight / rect.height - drag.current.y;
      box.style.left = `${Math.max(0, Math.min(x, parent.offsetWidth - box.offsetWidth))}px`;
      box.style.top = `${Math.max(0, Math.min(y, parent.offsetHeight - box.offsetHeight))}px`;
      box.style.position = 'absolute';
    }} onLostPointerCapture={() => { drag.current = null; }}>
      <strong>{title}</strong><button aria-label="关闭对话框" onClick={close}>×</button>
    </header><div className="e2-body">{children}</div>
  </section></div>;
}

function Preview({ item, path, open, close }: { item: BackupPhoto; path: string; open: boolean; close: () => void }) {
  const [zoom, setZoom] = useState(1);
  const [details, setDetails] = useState(false);
  return <Dialog title={item.name + (open ? ' - Windows 图片和传真查看器' : ' 属性')} close={close} wide={open}>
    {open ? <><div className="e2-picture"><XpPhoto item={item} zoom={zoom}/></div>
      <footer><span>{item.pixels.join(' × ')} 像素</span><button onClick={() => setZoom(Math.max(1, zoom - .5))} disabled={zoom <= 1}>缩小</button>
        <button onClick={() => setZoom(Math.min(4, zoom + .5))} disabled={zoom >= 4}>放大</button><button onClick={close}>关闭</button></footer></> : <>
      <div className="e2-tabs"><button aria-pressed={!details} onClick={() => setDetails(false)}>常规</button><button aria-pressed={details} onClick={() => setDetails(true)}>摘要</button></div>
      <div className="e2-sheet"><div className="e2-heading"><XpIcon name="image-file" size={32}/><span>{item.name}</span></div>
        <dl><dt>文件类型</dt><dd>JPEG 图像</dd><dt>位置</dt><dd>{path}</dd><dt>大小</dt><dd>{fileSize(item.bytes)} （{item.bytes.toLocaleString('zh-CN')} 字节）</dd>
          <dt>尺寸</dt><dd>{item.pixels.join(' × ')} 像素</dd><dt>修改时间</dt><dd>{item.date}</dd>
          {details && <><dt>宽度</dt><dd>{item.pixels[0]} 像素</dd><dt>高度</dt><dd>{item.pixels[1]} 像素</dd><dt>位深度</dt><dd>24</dd></>}</dl>
      </div><footer><button onClick={close}>确定</button></footer></>}
  </Dialog>;
}

function asRows(files: BackupPhoto[], dest?: string): FolderEntry[] {
  return files.map(file => ({ ...file, icon: 'photos', thumbnail:<XpPhoto item={file} thumbnail/>, type: file.pixels.join(' × '), size: fileSize(file.bytes), path: dest ?? file.path }));
}

function FileSummary({ item }: { item?: BackupPhoto }) {
  if (!item) return <div className="e2-summary"><XpIcon name="image-file" size={32}/>JPEG 图像</div>;
  return <div className="e2-summary"><div><XpPhoto item={item} thumbnail/></div>
    <span>{item.pixels.join(' × ')} 像素　{fileSize(item.bytes)}<br/>{item.date}</span></div>;
}

export function XpBackupExplorer({ ctx, catalogue, sourceIds, finalBatch, drive = 'F:', onOpenDisk }: BackupProps) {
  const { state } = ctx, { volume } = state;
  const [selectedDisk, selectDisk] = useState<string[]>([]);
  const [side, setSide] = useState<'source' | 'disk'>('source');
  const [fileDialog, setFileDialog] = useState<{ item: BackupPhoto; path: string; open: boolean }>();
  const [dialog, showDialog] = useState<'mkdir' | 'drive' | ''>('');
  const [error, setError] = useState('');
  const [input, setInput] = useState('');
  const dragging = useRef<string[]>([]);
  const sources = catalogue.filter(f => !sourceIds || sourceIds.includes(f.id));
  const paths = [...new Set(sources.map(f => f.path))];
  const path = paths.includes(ctx.str('c2.backup.path')) ? ctx.str('c2.backup.path') : paths[0];
  const active = sources.filter(file => file.path === path);
  const disk = volume.connected ? storedPhotos(state, catalogue) : [];
  const here = ctx.str(k.folder), dest = `${drive}\\${here}`;
  const selection = ctx.list(k.selection).filter(id => active.some(row => row.id === id));
  const clipboard = ctx.list(k.clipboard);
  const phase = ctx.str(k.phase), busy = backupBusy(state), details = ctx.has('c2.backup.details');
  const writing = phase === 'writing' || phase === 'fault';
  const finishing = transferReady(state) && ctx.has(k.half);
  const writable = volume.anchor === 'none' && volume.connected && !!here && !busy;
  const current = catalogue.find(row => row.id === ctx.list(k.pending)[0]);
  const old = disk.find(row => row.name.toLowerCase() === current?.name.toLowerCase());
  const selected = side === 'source' ? active.find(f => f.id === selection.at(-1)) : disk.find(f => f.id === selectedDisk.at(-1));
  const apply = (e?: Effect) => { if (e) ctx.act(e); };
  const cancel = () => apply(cancelBackup(state));
  const copy = (ids: string[]) => {
    if (!ids.length) return;
    ctx.act({ set: { [k.clipboard]: ids }, log: 'file.clipboard', detail: `复制所选的 ${ids.length} 个文件`, target: path });
  };
  const paste = (ids = clipboard) => {
    if (!writable || !ids.length) return;
    if (!ids.every(id => sources.some(file => file.id === id))) {
      setError('找不到源文件。请检查文件名和位置。');
      return;
    }
    setError('');
    apply(startBackup(state, catalogue, ids, finalBatch));
  };
  const inspect = (id: string, fromDisk: boolean, open: boolean) => {
    const item = (fromDisk ? disk : active).find(row => row.id === id);
    if (!item) return;
    if (fromDisk && open && onOpenDisk) { onOpenDisk(item); return; }
    const location = fromDisk ? dest : item.path;
    setFileDialog({ item, path: location, open });
    ctx.act({ log: open ? 'photo.open' : 'file.properties', detail: `${location}\\${item.name}　${item.pixels.join(' × ')}　${fileSize(item.bytes)}`, target: id });
  };
  const confirm = () => {
    const effect = dialog === 'mkdir' ? createDirectory(state, input) :
      volume.connected && /^[^\\/:*?"<>|]{1,32}$/.test(input.trim()) ? { volume: { label: input.trim() }, log: 'drive.label', detail: input.trim(), target: volume.id } : undefined;
    if (!effect) { setError('名称无效。请检查名称并重试。'); return; }
    ctx.act(effect); showDialog(''); setError('');
  };
  const closeDialog = () => { showDialog(''); setError(''); };
  const feedback: Record<string, string> = { done: '复制完毕', skipped: '未替换文件', cancelled: '复制已取消', removed: '设备已断开', full: '磁盘空间不足', missing: '找不到源文件', interrupted: '复制中断' };
  return <section data-backup-phase={phase || 'idle'} data-last-write={finalBatch && writing || undefined} className="early-xp-backup" onDragEnd={() => { dragging.current = []; }}>
    <div className="e2-tools">
      <button data-copy="copy" onClick={() => copy(selection)} disabled={!selection.length || busy}><XpIcon name="copy" size={24}/>复制</button>
      <button data-copy="paste" onClick={() => paste()} disabled={!writable || !clipboard.length}><XpIcon name="paste" size={24}/>粘贴</button>
      <button data-copy="select-all" onClick={() => { setSide('source'); ctx.act({ set: { [k.selection]: active.map(file => file.id) } }); }} disabled={!active.length}>全选</button>
      <i/><button data-copy="properties" disabled={!selected} onClick={() => selected && inspect(selected.id, side === 'disk', false)}><XpIcon name="properties" size={24}/>属性</button>
      <button data-copy="mkdir" onClick={() => { setInput('2008_高中'); showDialog('mkdir'); }} disabled={!!here || !volume.connected || busy || volume.anchor !== 'none'}><XpIcon name="folder" size={24}/>新建文件夹</button>
      <i/><button data-copy="details" aria-pressed={details} onClick={() => ctx.act({ set: { 'c2.backup.details': true } })}><XpIcon name="detail-view"/>详细信息</button>
      <button data-copy="thumbnails" aria-pressed={!details} onClick={() => ctx.act({ set: { 'c2.backup.details': false } })}><XpIcon name="image-file"/>缩略图</button>
    </div>
    <div className="e2-panes">
      <section data-copy-pane="source"><div className="e2-address"><label htmlFor="e2-source-path">地址(D)</label><select id="e2-source-path" value={path ?? ''} onChange={e => {
        ctx.act({ set: { 'c2.backup.path': e.target.value, [k.selection]: [] } }); setSide('source');
      }}>{paths.map(p => <option key={p}>{p}</option>)}{!paths.length && <option value="">我的图片</option>}</select></div>
        <div className="e2-list"><Folder ctx={ctx} compact path={path || '我的图片'} files={asRows(active)} selected={selection} display={details ? 'details' : 'tiles'} thumbnails={!details}
          onSelectionChange={ids => { setSide('source'); ctx.act({ set: { [k.selection]: ids } }); }} onOpen={id => inspect(id, false, true)} onProperties={id => inspect(id, false, false)}
          onCopy={copy} onDragFiles={ids => { dragging.current = selection.includes(ids[0]) ? selection : ids; }}/></div>
        <div className="e2-info">{selection.length ? `已选定 ${selection.length} 个对象　${fileSize(active.filter(f => selection.includes(f.id)).reduce((n, f) => n + f.bytes, 0))}` : `${active.length} 个对象`}</div>
      </section>
      <section data-copy-pane="disk" onDragOver={e => { if (writable && dragging.current.length) e.preventDefault(); }} onDrop={e => {
        e.preventDefault(); if (dragging.current.length) paste(dragging.current); dragging.current = [];
      }}><div className="e2-address"><XpIcon name="drive"/>{volume.connected ? <><button data-copy="drive" title="磁盘属性" onClick={() => { setInput(volume.label); showDialog('drive'); }}>{volume.label} ({drive})</button><span title={dest}>{dest}</span></> : '我的电脑'}</div>
        <div className="e2-list">{volume.connected ? here ? <Folder ctx={ctx} path={dest} compact files={asRows(disk, dest)} display={details ? 'details' : 'tiles'} thumbnails={!details}
          selected={selectedDisk} onSelectionChange={ids => { selectDisk(ids); setSide('disk'); }} onOpen={id => inspect(id, true, true)} onProperties={id => inspect(id, true, false)} onPaste={writable && clipboard.length ? () => paste() : undefined}/>
          : <div className="e2-blank"><XpIcon name="folder-open" size={48}/><p>此文件夹为空。</p><button onClick={() => { setInput('2008_高中'); showDialog('mkdir'); }}>新建文件夹</button></div>
          : <div className="e2-blank"><button data-copy="connect" title={`接入${volume.label}`} onClick={ctx.connectDrive}><XpIcon name="drive" size={48}/><span>接入{volume.label}</span></button><p>没有可移动存储设备。</p></div>}</div>
        <div className="e2-info">{volume.connected ? `${disk.length} 个对象　可用空间 ${fileSize(spaceRemaining(state, catalogue))} / 74.5 GB` : '设备已断开'}</div>
      </section>
    </div>
    <footer className="e2-foot" aria-live="polite"><span>{error || (feedback[phase] ? `${feedback[phase]}　已完成 ${ctx.list(k.written).length} 张，跳过 ${ctx.list(k.skipped).length} 张，未完成 ${ctx.list(k.failed).length} 张` : selected ? `${selected.name}　${selected.pixels.join(' × ')} 像素　${fileSize(selected.bytes)}` : '我的电脑')}</span>
      {!!clipboard.length && <span>已复制 {clipboard.length} 个对象</span>}</footer>
    {!!dialog && <Dialog title={dialog === 'mkdir' ? '新建文件夹' : `${volume.label} (${drive}) 属性`} close={closeDialog}>
      <form onSubmit={e => { e.preventDefault(); confirm(); }}><label>{dialog === 'mkdir' ? '名称(N)' : '卷标(L)'} <input data-copy="name" autoFocus onFocus={e => e.currentTarget.select()} value={input} onChange={e => setInput(e.target.value)}/></label>
        {dialog === 'drive' && <dl><dt>类型</dt><dd>本地磁盘</dd><dt>文件系统</dt><dd>NTFS</dd><dt>总容量</dt><dd>80,000,000,000 字节　74.5 GB</dd><dt>可用空间</dt><dd>{spaceRemaining(state, catalogue).toLocaleString('zh-CN')} 字节</dd></dl>}
        {error && <p role="alert">{error}</p>}<footer><button data-copy="confirm">确定</button><button type="button" onClick={closeDialog}>取消</button></footer></form></Dialog>}
    {fileDialog && <Preview {...fileDialog} close={() => setFileDialog(undefined)}/>}
    {phase === 'conflict' && current && <Dialog title="确认文件替换" close={cancel}>
      <p>此文件夹已经包含一个名为“{current.name}”的文件。是否替换现有文件？</p>
      <div>现有文件</div><FileSummary item={old}/><div>用下列文件替换</div><FileSummary item={current}/>
      <footer><button data-copy="replace" onClick={() => apply(decideConflict(state, catalogue, 'replace'))}>是(Y)</button><button data-copy="skip" onClick={() => apply(decideConflict(state, catalogue, 'skip'))}>否(N)</button><button data-copy="cancel" onClick={cancel}>取消</button></footer></Dialog>}
    {writing && current && <Dialog title={phase === 'fault' ? '正在复制... (没有响应)' : finishing ? '正在完成复制' : '正在复制...'} close={cancel}>
      <div className="e2-transfer"><XpIcon name="folder-open" size={48}/><XpIcon name="image-file" size={32}/><XpIcon name="folder" size={48}/></div>
      <p>正在复制 {current.name}<br/>从“{current.path}”到“{dest}”</p>
      <div role="progressbar" aria-valuenow={Math.round(writeProgress(state) * 100)} className="e2-progress"><i style={{ width: `${writeProgress(state) * 100}%` }}/></div>
      <footer><span>还剩 {ctx.list(k.pending).length} 个文件</span>{finishing && <button data-copy="continue" onClick={()=>apply(beginTransfer(state))}>继续</button>}<button data-copy="cancel" onClick={cancel}>取消</button></footer></Dialog>}
  </section>;
}

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { DragEvent as ReactDragEvent, KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent } from 'react';
import type { ExplorerProps, GameFile } from './contracts';
import { XpIcon, iconForFile } from '../components/XpIcons';
import './exploration.css';

const fileTime = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
function modified(file: GameFile) {
  const value = Date.parse(file.modifiedAt);
  return Number.isFinite(value) ? fileTime.format(value) : '';
}

type ViewMode = 'tiles' | 'details';
type ExplorerMenu = 'file' | 'edit' | 'view';

function parentOf(path: string) { const slash = path.lastIndexOf('/'); return slash < 0 ? '' : path.slice(0, slash); }
function displaySize(file: GameFile) { return file.kind === 'directory' ? '' : file.size < 1024 ? file.size + ' 字节' : Math.ceil(file.size / 1024).toLocaleString('zh-CN') + ' KB'; }
function displayType(file: GameFile) {
  if (file.kind === 'directory') return '文件夹';
  if (file.kind === 'shortcut') return '快捷方式';
  if (file.mime?.startsWith('image/')) return 'JPEG 图像';
  if (file.mime === 'audio/wav') return '波形声音';
  if (file.mime?.startsWith('audio/')) return '音频文件';
  return '文本文档';
}

export function Explorer({ currentPath, currentDirectoryId, items, onNavigate, onOpen, onCreateText, onCreateFolder, onDelete, onRename, onProperties, onCopy, onCut, onPaste, onDropFile }: ExplorerProps) {
  const appRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<ViewMode>('tiles');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menu, setMenu] = useState<ExplorerMenu | null>(null);
  const [context, setContext] = useState<{ x: number; y: number; file?: GameFile } | null>(null);
  const [renameTarget, setRenameTarget] = useState<GameFile | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [history, setHistory] = useState<string[]>([currentPath]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const visible = useMemo(() => items.filter(file => parentOf(file.path) === currentPath && !file.deleted)
    .sort((a, b) => Number(b.kind === 'directory') - Number(a.kind === 'directory') || a.name.localeCompare(b.name, 'zh-CN')), [items, currentPath]);
  const selectedFile = visible.find(file => file.id === selectedId) ?? null;
  const folderTitle = currentPath.split('/').pop() || '本地磁盘 (C:)';
  const parentPath = parentOf(currentPath);
  const address = currentPath ? 'C:\\' + currentPath.replaceAll('/', '\\') : 'C:\\';

  const listRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const list = listRef.current!;
    list.scrollTop = 0;
    list.scrollLeft = 0;
    if (list.closest('.xp-window.focused:not([inert])')) list.focus({ preventScroll: true });
  }, [currentPath]);
  useLayoutEffect(() => {
    if (!selectedFile) return;
    const list = listRef.current!;
    const row = list.querySelector<HTMLElement>('.file-entry.selected');
    if (!row) return;
    const reveal = () => {
      const header = list.querySelector<HTMLElement>('.details-header')?.offsetHeight ?? 0;
      if (row.offsetTop < list.scrollTop + header) list.scrollTop = row.offsetTop - header;
      else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) {
        list.scrollTop = Math.min(row.offsetTop - header, row.offsetTop + row.offsetHeight - list.clientHeight);
      }
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(list);
    observer.observe(row);
    return () => observer.disconnect();
  }, [selectedFile, view]);

  function moveSelection(key: string) {
    const entries = Array.from(listRef.current!.querySelectorAll<HTMLButtonElement>('.file-entry'));
    if (!entries.length) return;
    const index = entries.findIndex(entry => entry === document.activeElement || entry.classList.contains('selected'));
    let next = 0;
    if (key === 'End') next = entries.length - 1;
    else if (index >= 0 && key !== 'Home') {
      const columns = view === 'tiles' ? entries.filter(entry => entry.offsetTop === entries[0].offsetTop).length : 1;
      const distance = key === 'ArrowUp' || key === 'ArrowDown' ? columns : 1;
      next = index + (key === 'ArrowLeft' || key === 'ArrowUp' ? -distance : distance);
    }
    const entry = entries[Math.max(0, Math.min(next, entries.length - 1))];
    entry.focus({ preventScroll: true });
    setSelectedId(entry.dataset.vfsId!);
  }

  function navigate(path: string) {
    if (path !== currentPath) {
      const next = [...history.slice(0, historyIndex + 1), path];
      setHistory(next); setHistoryIndex(next.length - 1);
    }
    setSelectedId(null); setContext(null); setMenu(null); onNavigate(path);
  }
  function stepHistory(direction: -1 | 1) {
    const next = historyIndex + direction;
    if (next < 0 || next >= history.length) return;
    setHistoryIndex(next); setSelectedId(null); setContext(null); setMenu(null); onNavigate(history[next]);
  }
  function open(file: GameFile) { if (file.kind === 'directory') navigate(file.path); else onOpen(file); }
  function rename(file: GameFile) { setRenameTarget(file); setRenameValue(file.name); setContext(null); setMenu(null); }
  function run(action: () => void) { setContext(null); setMenu(null); action(); }
  function showContext(event: ReactMouseEvent<HTMLElement>, file?: GameFile) {
    event.preventDefault(); event.stopPropagation();
    const app = appRef.current;
    if (!app) return;
    const rect = app.getBoundingClientRect(); const scale = rect.width / app.offsetWidth || 1;
    setContext({ x: Math.max(0, Math.min((event.clientX - rect.left) / scale, app.offsetWidth - 174)), y: Math.max(0, Math.min((event.clientY - rect.top) / scale, app.offsetHeight - (file ? 170 : 112))), file });
    if (file) setSelectedId(file.id); setMenu(null);
  }
  function beginDrag(event: ReactDragEvent<HTMLButtonElement>, file: GameFile) {
    setContext(null); setMenu(null); setSelectedId(file.id);
    event.dataTransfer.setData('text/plain', file.id);
    event.dataTransfer.setData('application/x-chenmo-operation', event.ctrlKey || event.metaKey ? 'copy' : 'move');
    event.dataTransfer.effectAllowed = 'copyMove';
  }
  function dropOnDirectory(event: ReactDragEvent<HTMLElement>, directoryId: string) {
    event.preventDefault(); event.stopPropagation(); setDragTarget(null);
    const sourceId = event.dataTransfer.getData('text/plain');
    if (!sourceId) return;
    onDropFile(sourceId, directoryId, event.dataTransfer.getData('application/x-chenmo-operation') === 'copy' || event.ctrlKey || event.metaKey ? 'copy' : 'move');
  }
  function allowDrop(event: ReactDragEvent<HTMLElement>) { if (event.dataTransfer.types.includes('text/plain')) event.preventDefault(); }
  function keyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.isDefaultPrevented() || event.nativeEvent.isComposing || (event.target as HTMLElement).closest('input,textarea')) return;
    if (event.key === 'Escape' && (context || menu || renameTarget)) { event.preventDefault(); event.stopPropagation(); setContext(null); setMenu(null); setRenameTarget(null); return; }
    if (renameTarget) return;
    const command = event.ctrlKey || event.metaKey;
    let handled = true;
    if (command && event.key.toLowerCase() === 'c' && selectedFile) onCopy(selectedFile);
    else if (command && event.key.toLowerCase() === 'x' && selectedFile) onCut(selectedFile);
    else if (command && event.key.toLowerCase() === 'v') onPaste();
    else if (event.key === 'Delete' && selectedFile && !selectedFile.readOnly) onDelete(selectedFile);
    else if (event.key === 'F2' && selectedFile && !selectedFile.readOnly) rename(selectedFile);
    else if (event.altKey && event.key === 'ArrowLeft') stepHistory(-1);
    else if (event.altKey && event.key === 'ArrowRight') stepHistory(1);
    else if (!context && !menu && !command && !event.altKey && listRef.current?.contains(event.target as Node) && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) moveSelection(event.key);
    else if (event.key === 'Enter' && event.target === listRef.current && selectedFile) open(selectedFile);
    else handled = false;
    if (handled) { event.preventDefault(); event.stopPropagation(); }
  }

  return <div className="explorer-app" ref={appRef} onKeyDown={keyDown} onClick={() => { setContext(null); setMenu(null); }}>
    <div className="app-menu-bar explorer-menubar" onClick={event => event.stopPropagation()}>
      {(['file', 'edit', 'view'] as const).map((id, index) => <button key={id} aria-haspopup="menu" aria-expanded={menu === id} onClick={() => { setContext(null); setMenu(menu === id ? null : id); }}>{['文件(F)', '编辑(E)', '查看(V)'][index]}</button>)}
      <button disabled>收藏(A)</button><button disabled>工具(T)</button><button disabled>帮助(H)</button>
      <span className="xp-throbber" aria-hidden="true"><XpIcon name="xp-flag" size={16} /></span>
      {menu && <div className={'app-menu-dropdown explorer-menu-' + menu} role="menu" aria-label={menu === 'file' ? '文件' : menu === 'edit' ? '编辑' : '查看'}>
        {menu === 'file' && <>
          <button disabled={!selectedFile} onClick={() => selectedFile && run(() => open(selectedFile))}>打开(O)</button>
          <button onClick={() => run(onCreateFolder)}>新建文件夹</button><button onClick={() => run(onCreateText)}>新建文本文档</button><hr />
          <button disabled={!selectedFile || selectedFile.readOnly} onClick={() => selectedFile && run(() => onDelete(selectedFile))}>删除(D)</button>
          <button disabled={!selectedFile || selectedFile.readOnly} onClick={() => selectedFile && rename(selectedFile)}>重命名(M)</button>
          <button disabled={!selectedFile} onClick={() => selectedFile && run(() => onProperties(selectedFile))}>属性(R)</button>
        </>}
        {menu === 'edit' && <>
          <button disabled={!selectedFile} onClick={() => selectedFile && run(() => onCut(selectedFile))}>剪切(T)<span>Ctrl+X</span></button>
          <button disabled={!selectedFile} onClick={() => selectedFile && run(() => onCopy(selectedFile))}>复制(C)<span>Ctrl+C</span></button>
          <button onClick={() => run(onPaste)}>粘贴(P)<span>Ctrl+V</span></button>
        </>}
        {menu === 'view' && <>
          <button onClick={() => run(() => setView('tiles'))}>{view === 'tiles' ? '● ' : '　'}图标</button>
          <button onClick={() => run(() => setView('details'))}>{view === 'details' ? '● ' : '　'}详细信息</button>
        </>}
      </div>}
    </div>
    <div className="explorer-toolbar">
      <button className="xp-tool-btn explorer-back" aria-label="后退" disabled={historyIndex === 0} onClick={() => stepHistory(-1)}><XpIcon name="nav-back" size={24} /><span>后退</span><small aria-hidden="true">▾</small></button>
      <button className="xp-tool-btn explorer-icon-tool" aria-label="前进" title="前进" disabled={historyIndex >= history.length - 1} onClick={() => stepHistory(1)}><XpIcon name="nav-forward" size={24} /></button>
      <button className="xp-tool-btn explorer-icon-tool" aria-label="向上" title="向上" disabled={!currentPath} onClick={() => navigate(parentPath)}><XpIcon name="nav-up" size={16} /></button>
      <span className="explorer-tool-separator" />
      <button className="xp-tool-btn" onClick={() => setView(view === 'tiles' ? 'details' : 'tiles')}><XpIcon name={view === 'tiles' ? 'detail-view' : 'folder'} size={24} /><span>{view === 'tiles' ? '详细信息' : '图标'}</span></button>
      <span className="explorer-tool-separator" />
      <button className="xp-tool-btn explorer-icon-tool" aria-label="新建文本文档" title="新建文本文档" onClick={onCreateText}><XpIcon name="text" size={20} /></button>
      <button className="xp-tool-btn explorer-icon-tool" aria-label="新建文件夹" title="新建文件夹" onClick={onCreateFolder}><XpIcon name="folder" size={20} /></button>
      <button className="xp-tool-btn explorer-icon-tool" aria-label="粘贴" title="粘贴" onClick={onPaste}><XpIcon name="paste" size={20} /></button>
    </div>
    <div className="explorer-addressbar"><span className="address-label">地址(D)</span><div className="address-box"><XpIcon name={currentPath ? 'folder' : 'drive'} size={16} /><span>{address}</span><span className="address-dropdown" aria-hidden="true">▾</span></div><button className="address-go" onClick={() => navigate(currentPath)}><XpIcon name="nav-go" size={16} /><span>转到</span></button></div>
    <div className="explorer-body">
      <aside className="xp-taskpane" aria-label="常见任务">
        <section className="xp-taskcard"><header>文件和文件夹任务<span aria-hidden="true"/></header><div>
          {selectedFile ? <>
            <button onClick={() => open(selectedFile)}><XpIcon name={iconForFile(selectedFile.kind, selectedFile.mime, selectedFile.appId, selectedFile.path)} size={16} />打开这个{selectedFile.kind === 'directory' ? '文件夹' : '文件'}</button>
            <button disabled={selectedFile.readOnly} onClick={() => rename(selectedFile)}><XpIcon name="text" size={16} />重命名这个文件</button>
            <button disabled={selectedFile.readOnly} onClick={() => onDelete(selectedFile)}><XpIcon name="delete" size={16} />删除这个文件</button>
          </> : <>
            <button onClick={onCreateFolder}><XpIcon name="folder" size={16} />创建新文件夹</button>
            <button onClick={onCreateText}><XpIcon name="text" size={16} />创建文本文件</button>
            <button onClick={onPaste}><XpIcon name="paste" size={16} />移入剪贴板项目</button>
          </>}
        </div></section>
        <section className="xp-taskcard"><header>其它位置<span aria-hidden="true"/></header><div>
          <button onClick={() => navigate('')}><XpIcon name="computer" size={16} />我的电脑</button>
          <button onClick={() => navigate('桌面')}><XpIcon name="folder" size={16} />桌面</button>
          <button onClick={() => navigate('我的文档')}><XpIcon name="documents" size={16} />我的文档</button>
          <button onClick={() => navigate('我的文档/我的图片')}><XpIcon name="folder-pictures" size={16} />我的图片</button>
        </div></section>
        <section className="xp-taskcard xp-details-card"><header>详细信息<span aria-hidden="true"/></header><div><strong>{selectedFile?.name ?? folderTitle}</strong><small>{selectedFile ? displayType(selectedFile) : '系统文件夹'}</small>{selectedFile && <small>修改日期：<br /><time dateTime={selectedFile.modifiedAt}>{modified(selectedFile)}</time></small>}{selectedFile?.kind === 'file' && <small>大小：{displaySize(selectedFile)}</small>}</div></section>
      </aside>
      <div className="explorer-pane">
        <div ref={listRef} tabIndex={0} aria-label="文件列表" className={'explorer-list ' + (view === 'details' ? 'details-view' : 'tile-view')} onClick={() => setSelectedId(null)} onContextMenu={event => showContext(event)} onDragOver={allowDrop} onDrop={event => dropOnDirectory(event, dragTarget ?? currentDirectoryId)}>
          {view === 'details' && <div className="details-header"><span>名称</span><span>大小</span><span>类型</span><span>修改日期</span></div>}
          {visible.map(file => <button key={file.id} draggable title={`${file.name}\n${displayType(file)}\n修改日期：${modified(file)}`} data-vfs-id={file.id} data-vfs-kind={file.kind} className={'file-entry ' + (selectedId === file.id ? 'selected ' : '') + (dragTarget === file.id ? 'drag-target' : '')}
            onClick={event => { event.stopPropagation(); setSelectedId(file.id); setContext(null); setMenu(null); }}
            onDragStart={event => beginDrag(event, file)} onDragOver={event => { if (file.kind === 'directory') { allowDrop(event); setDragTarget(file.id); } }} onDragLeave={() => setDragTarget(null)} onDragEnd={() => setDragTarget(null)}
            onDrop={event => { if (file.kind === 'directory') dropOnDirectory(event, file.id); }} onDoubleClick={() => open(file)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); open(file); } }} onContextMenu={event => showContext(event, file)}>
            <span className="file-glyph"><XpIcon name={iconForFile(file.kind, file.mime, file.appId, file.path)} size={view === 'details' ? 16 : 32} />{file.kind==='shortcut'&&<img className="shortcut-overlay" src={new URL(`assets/themes/xp/shell-original/shortcut-overlay-${view==='details'?16:32}.png`,document.baseURI).href} width={view==='details'?16:32} height={view==='details'?16:32} alt="" draggable={false}/>}</span>
            <span className="file-name">{file.kind==='shortcut'?file.name.replace(/\.lnk$/i,''):file.name}</span>{view === 'details' && <><span className="file-meta">{displaySize(file)}</span><span className="file-type">{displayType(file)}</span><time className="file-modified" dateTime={file.modifiedAt}>{modified(file)}</time></>}
          </button>)}
          {visible.length === 0 && <span className="empty-folder">此文件夹为空。</span>}
        </div>
      </div>
    </div>
    <div className="explorer-status"><span>{visible.length} 个对象{selectedFile && <>　已选择 1 个对象<time className="selection-time" dateTime={selectedFile.modifiedAt}>修改日期：{modified(selectedFile)}</time></>}</span><span><XpIcon name="computer" size={16} />我的电脑</span></div>
    {context && <div className="context-menu" style={{ left: context.x, top: context.y }} onClick={event => event.stopPropagation()}>
      {context.file ? <>
        <button className="context-default" onClick={() => run(() => open(context.file!))}>打开(O)</button><hr />
        <button disabled={context.file.readOnly} onClick={() => rename(context.file!)}>重命名(M)</button>
        <button onClick={() => run(() => onCopy(context.file!))}>复制(C)</button><button onClick={() => run(() => onCut(context.file!))}>剪切(T)</button>
        <button disabled={context.file.readOnly} onClick={() => run(() => onDelete(context.file!))}>删除(D)</button><hr />
        <button onClick={() => run(() => onProperties(context.file!))}>属性(R)</button>
      </> : <><button onClick={() => run(onCreateText)}>新建文本文档</button><button onClick={() => run(onCreateFolder)}>新建文件夹</button><button onClick={() => run(onPaste)}>粘贴(P)</button><hr /><button onClick={() => run(() => setView('details'))}>详细信息</button></>}
    </div>}
    {renameTarget && <div className="inline-dialog-shade" onClick={event => event.stopPropagation()}><form className="inline-dialog" onSubmit={event => { event.preventDefault(); if (renameValue.trim()) onRename(renameTarget, renameValue.trim()); setRenameTarget(null); }} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setRenameTarget(null); } }}><strong>重命名</strong><label>新名称：<input autoFocus aria-label="重命名文件" value={renameValue} onChange={event => setRenameValue(event.target.value)} /></label><footer><button className="xp-button" type="submit" disabled={!renameValue.trim()}>确定</button><button className="xp-button" type="button" onClick={() => setRenameTarget(null)}>取消</button></footer></form></div>}
  </div>;
}

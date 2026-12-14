import { useState } from 'react';
import type { ReactNode } from 'react';
import type { GameFile } from './contracts';
import type { VfsVolumeInfo } from '../engine/vfs';
import { XpIcon, iconForFile } from '../components/XpIcons';

function diskBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return (bytes / 1024 ** 3).toFixed(1) + ' GB';
  if (bytes >= 1024 ** 2) return (bytes / 1024 ** 2).toFixed(1) + ' MB';
  if (bytes >= 1024) return Math.ceil(bytes / 1024).toLocaleString('zh-CN') + ' KB';
  return bytes + ' 字节';
}

function FolderAddress({ name, icon }: { name: string; icon: 'computer' | 'recycle' | 'recycle-full' }) {
  return <div className="explorer-addressbar"><span className="address-label">地址(D)</span><div className="address-box"><XpIcon name={icon} size={16} /><span>{name}</span><span className="address-dropdown" aria-hidden="true">▾</span></div></div>;
}
function TaskGroup({ title, children }: { title: string; children: ReactNode }) {
  return <section className="xp-taskcard"><header>{title}<span aria-hidden="true"/></header><div>{children}</div></section>;
}

export function MyComputer({ volumeInfo, onOpenDrive, onOpenDocs, onOpenPictures, onOpenRecycle }: {
  volumeInfo: VfsVolumeInfo | null;
  onOpenDrive: () => void;
  onOpenDocs: () => void;
  onOpenPictures: () => void;
  onOpenRecycle: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [selected, setSelected] = useState<'docs' | 'pictures' | 'drive' | null>(null);
  const openSelected = () => { if (selected === 'docs') onOpenDocs(); if (selected === 'pictures') onOpenPictures(); if (selected === 'drive') onOpenDrive(); setMenuOpen(false); };
  const capacity = volumeInfo?.capacityBytes ?? 0;
  const free = volumeInfo?.freeBytes ?? 0;
  return <div className="mycomputer-app" onClick={() => setMenuOpen(false)} onKeyDown={event => { if (event.key === 'Escape' && menuOpen) { event.preventDefault(); event.stopPropagation(); setMenuOpen(false); } }}>
    <div className="app-menu-bar explorer-menubar" onClick={event => event.stopPropagation()}><button aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>文件(F)</button><button disabled>编辑(E)</button><button disabled>查看(V)</button><button disabled>收藏(A)</button><button disabled>工具(T)</button><button disabled>帮助(H)</button><span className="xp-throbber" aria-hidden="true"><XpIcon name="xp-flag" size={16} /></span>
      {menuOpen && <div className="app-menu-dropdown"><button disabled={!selected} onClick={openSelected}>打开(O)</button><hr /><button onClick={() => { setMenuOpen(false); onOpenDocs(); }}>我的文档</button><button onClick={() => { setMenuOpen(false); onOpenRecycle(); }}>回收站</button></div>}
    </div>
    <div className="explorer-toolbar system-folder-toolbar"><button className="xp-tool-btn" onClick={onOpenDocs}><XpIcon name="documents" size={24} /><span>我的文档</span></button><span className="explorer-tool-separator" /><button className="xp-tool-btn" onClick={onOpenDrive}><XpIcon name="drive" size={24} /><span>本地磁盘</span></button></div>
    <FolderAddress name="我的电脑" icon="computer" />
    <div className="explorer-body"><aside className="xp-taskpane" aria-label="常见任务">
      <TaskGroup title="系统任务"><button onClick={onOpenDrive}><XpIcon name="drive" size={16} />查看本地磁盘 (C:)</button><button onClick={onOpenDocs}><XpIcon name="documents" size={16} />打开我的文档</button></TaskGroup>
      <TaskGroup title="其它位置"><button onClick={onOpenDocs}><XpIcon name="documents" size={16} />我的文档</button><button onClick={onOpenPictures}><XpIcon name="folder-pictures" size={16} />我的图片</button><button onClick={onOpenRecycle}><XpIcon name="recycle" size={16} />回收站</button></TaskGroup>
      <TaskGroup title="详细信息"><strong>我的电脑</strong><small>系统文件夹</small>{selected === 'drive' && <><small>文件系统：NTFS</small><small>可用空间：{diskBytes(free)}</small><small>总大小：{diskBytes(capacity)}</small></>}</TaskGroup>
    </aside><div className="mycomputer-main">
      <div className="drive-section-title">存储在此计算机上的文件</div><div className="mycomputer-group">
        <button className={'folder-shortcut-entry compact-entry' + (selected === 'docs' ? ' selected' : '')} onClick={() => setSelected('docs')} onDoubleClick={onOpenDocs} onKeyDown={event => { if (event.key === 'Enter') onOpenDocs(); }}><XpIcon name="documents" size={48} /><span>我的文档</span></button>
        <button className={'folder-shortcut-entry compact-entry' + (selected === 'pictures' ? ' selected' : '')} onClick={() => setSelected('pictures')} onDoubleClick={onOpenPictures} onKeyDown={event => { if (event.key === 'Enter') onOpenPictures(); }}><XpIcon name="folder-pictures" size={48} /><span>我的图片</span></button>
      </div>
      <div className="drive-section-title">硬盘驱动器</div><div className="mycomputer-group"><button className={'drive-entry' + (selected === 'drive' ? ' selected' : '')} onClick={() => setSelected('drive')} onDoubleClick={onOpenDrive} onKeyDown={event => { if (event.key === 'Enter') onOpenDrive(); }}><XpIcon name="drive" size={48} /><span className="drive-label"><strong>本地磁盘 (C:)</strong><small>共 {diskBytes(capacity)}</small><small>可用空间 {diskBytes(free)}</small></span></button></div>
    </div></div><footer className="mycomputer-status"><span>3 个对象</span><span><XpIcon name="computer" size={16} />我的电脑</span></footer>
  </div>;
}

export function RecycleBin({ items, onRestore, onDelete, onClear }: {
  items: GameFile[];
  onRestore: (file: GameFile) => void;
  onDelete: (file: GameFile) => void;
  onClear: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const selected = items.find(file => file.id === selectedId);
  const restoreAll = () => items.forEach(onRestore);
  return <div className="recycle-app" onClick={() => setMenuOpen(false)} onKeyDown={event => {
    if (event.key === 'Escape' && menuOpen) { event.preventDefault(); event.stopPropagation(); setMenuOpen(false); }
    if (event.key === 'Delete' && selected) { event.preventDefault(); event.stopPropagation(); onDelete(selected); }
  }}><div className="app-menu-bar explorer-menubar" onClick={event => event.stopPropagation()}><button aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>文件(F)</button><button disabled>编辑(E)</button><button disabled>查看(V)</button><button disabled>帮助(H)</button><span className="xp-throbber" aria-hidden="true"><XpIcon name="xp-flag" size={16} /></span>
      {menuOpen && <div className="app-menu-dropdown"><button disabled={!selected} onClick={() => { if (selected) onRestore(selected); setMenuOpen(false); }}>还原所选项目</button><button disabled={!selected} onClick={() => { if (selected) onDelete(selected); setMenuOpen(false); }}>删除所选项目</button><hr /><button disabled={!items.length} onClick={() => { onClear(); setMenuOpen(false); }}>清空回收站</button></div>}
    </div>
    <div className="explorer-toolbar system-folder-toolbar"><span className="recycle-toolbar-caption"><XpIcon name={items.length ? 'recycle-full' : 'recycle'} size={24} />回收站</span><span className="explorer-tool-separator" /><button className="xp-tool-btn" disabled={!items.length} onClick={restoreAll}><XpIcon name="undo" size={20} /><span>还原全部</span></button></div>
    <FolderAddress name="回收站" icon={items.length ? 'recycle-full' : 'recycle'} />
    <div className="explorer-body"><aside className="xp-taskpane" aria-label="回收站任务">
      <TaskGroup title="回收站任务"><button disabled={!items.length} onClick={onClear}><XpIcon name="recycle" size={16} />清空回收站</button><button disabled={!items.length} onClick={restoreAll}><XpIcon name="undo" size={16} />还原所有项目</button></TaskGroup>
      <TaskGroup title="详细信息"><strong>{selected?.name ?? '回收站'}</strong><small>{selected ? selected.kind === 'directory' ? '文件夹' : diskBytes(selected.size) : items.length + ' 个已删除项目'}</small></TaskGroup>
    </aside><div className="recycle-list"><div className="recycle-column-head"><span>名称</span><span>大小</span><span>操作</span></div>
      {items.map(file => <div key={file.id} className={'recycle-row' + (selectedId === file.id ? ' selected' : '')} onClick={() => setSelectedId(file.id)}><span className="recycle-name"><XpIcon name={iconForFile(file.kind, file.mime, file.appId, file.path)} size={16} />{file.name}</span><span className="recycle-size">{file.kind === 'directory' ? '' : diskBytes(file.size)}</span><div className="recycle-row-actions"><button className="xp-button" onClick={event => { event.stopPropagation(); onRestore(file); }}>还原</button><button className="xp-button" onClick={event => { event.stopPropagation(); onDelete(file); }}>彻底删除</button></div></div>)}
      {items.length === 0 && <span className="empty-folder">回收站为空。</span>}
    </div></div><footer className="mycomputer-status"><span>{items.length} 个对象</span><span>回收站</span></footer>
  </div>;
}

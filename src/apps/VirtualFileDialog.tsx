import { useEffect, useId, useRef, useState } from 'react';
import type { GameFile } from './contracts';
import { XpIcon, iconForFile } from '../components/XpIcons';

interface VirtualFileDialogProps {
  items: readonly GameFile[];
  initialDirectory: string;
  mode?: 'audio' | 'text' | 'image' | 'transfer';
  onOpen: (file: GameFile) => void;
  onCancel: () => void;
}
function parentOf(path: string) { const slash = path.lastIndexOf('/'); return slash < 0 ? '' : path.slice(0, slash); }

/** The XP common file dialog operates only on the game volume. */
export function VirtualFileDialog({ items, initialDirectory, mode = 'audio', onOpen, onCancel }: VirtualFileDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const directories = items.filter(file => file.kind === 'directory' && !file.deleted).sort((a, b) => a.path.localeCompare(b.path, 'zh-CN'));
  const [directory, setDirectory] = useState(() => !initialDirectory || directories.some(dir => dir.path === initialDirectory) ? initialDirectory : '');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const sending = mode === 'image' || mode === 'transfer';
  const [filter, setFilter] = useState(mode);
  const entries = items.filter(file => !file.deleted && parentOf(file.path) === directory && (file.kind === 'directory' ||
    (filter === 'audio' || filter === 'transfer') && file.mime === 'audio/wav' ||
    (filter === 'image' || filter === 'transfer') && file.mime?.startsWith('image/') || filter === 'text' && file.mime?.startsWith('text/')))
    .sort((a, b) => Number(b.kind === 'directory') - Number(a.kind === 'directory') || a.name.localeCompare(b.name, 'zh-CN'));
  const selected = entries.find(file => file.id === selectedId);
  function navigate(path: string) { setDirectory(path); setSelectedId(null); setFileName(''); setError(''); }
  function open(file: GameFile) { if (file.kind === 'directory') navigate(file.path); else onOpen(file); }
  function submit() {
    const file = selected?.name === fileName ? selected : entries.find(entry => entry.name.toLocaleLowerCase() === fileName.trim().toLocaleLowerCase());
    if (file) open(file);
    else if (fileName.trim()) setError('找不到文件“' + fileName.trim() + '”。请检查文件名是否正确。');
  }
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    nameRef.current?.focus();
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, []);

  return <div className="modal-shade file-dialog-shade" onClick={event => event.stopPropagation()} onKeyDown={event => {
    if (event.key === 'Escape' || (event.altKey && event.key === 'F4')) { event.preventDefault(); event.stopPropagation(); onCancel(); return; }
    if (event.key === 'Tab') {
      const controls = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex="0"]') ?? []).filter(element => element.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  }}><div ref={dialogRef} className={'xp-dialog file-open-dialog ' + (mode === 'audio' ? 'open-audio-dialog' : sending ? 'open-image-dialog' : 'open-text-dialog')} role="dialog" aria-modal="true" aria-labelledby={titleId}>
    <header id={titleId}>{sending ? '选择文件' : '打开'}</header><button type="button" className="dialog-close" aria-label="关闭" onClick={onCancel}>×</button>
    <div className="dialog-body">
      <div className="file-dialog-location"><label htmlFor={titleId + '-location'}>查找范围：</label><div className="file-location-select"><XpIcon name={directory ? 'folder' : 'drive'} size={16} /><select id={titleId + '-location'} aria-label="查找范围" value={directory} onChange={event => navigate(event.target.value)}><option value="">本地磁盘 (C:)</option>{directories.map(file => <option key={file.id} value={file.path}>{'　'.repeat(file.path.split('/').length - 1) + file.name}</option>)}</select></div><button className="file-dialog-tool" title="向上一级" aria-label="向上" disabled={!directory} onClick={() => navigate(parentOf(directory))}><XpIcon name="nav-up" size={16} /></button></div>
      <div className="file-dialog-browser"><aside className="file-dialog-places" aria-label="位置"><button onClick={() => navigate('桌面')}><XpIcon name="desktop" size={32} /><span>桌面</span></button><button onClick={() => navigate('我的文档')}><XpIcon name="documents" size={32} /><span>我的文档</span></button><button onClick={() => navigate('')}><XpIcon name="computer" size={32} /><span>我的电脑</span></button></aside>
        <div className="file-dialog-list" role="listbox" aria-label={filter === 'audio' ? '音频文件' : filter === 'image' ? '图片文件' : filter === 'transfer' ? '图片和录音' : '文本文档'}>
          {entries.map(file => <button key={file.id} type="button" role="option" aria-selected={file.id === selectedId} className={'file-dialog-entry ' + (file.id === selectedId ? 'selected' : '')} onClick={() => { setSelectedId(file.id); setFileName(file.name); setError(''); }} onDoubleClick={() => open(file)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); open(file); } }}><XpIcon name={iconForFile(file.kind, file.mime, file.appId, file.path)} size={16} /><span>{file.name}</span></button>)}
          {!entries.length && <span className="empty-folder">{filter === 'audio' ? '此文件夹中没有波形音频文件。' : filter === 'image' ? '此文件夹中没有图片文件。' : filter === 'transfer' ? '此文件夹中没有图片或录音。' : '此文件夹中没有文本文档。'}</span>}
        </div>
      </div>
      <div className="file-dialog-bottom"><div className="file-dialog-fields"><label>文件名：<input ref={nameRef} aria-label="文件名" value={fileName} onChange={event => { setFileName(event.target.value); setSelectedId(null); setError(''); }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); submit(); } }} /></label>
        <label className="file-dialog-type">文件类型：<select aria-label="文件类型" value={filter} onChange={event => { setFilter(event.target.value as typeof filter); navigate(directory); }}>
          {mode === 'transfer' && <option value="transfer">图片和录音 (*.jpg;*.png;*.wav)</option>}
          {sending && <option value="image">图片文件 (*.jpg;*.jpeg;*.png)</option>}
          {(mode === 'audio' || mode === 'transfer') && <option value="audio">波形声音 (*.wav)</option>}
          {mode === 'text' && <option value="text">文本文档 (*.txt)</option>}
        </select></label></div><div className="dialog-actions"><button className="xp-button" disabled={!fileName.trim()} onClick={submit}>{sending ? '发送' : '打开'}</button><button className="xp-button" onClick={onCancel}>取消</button></div></div>
      {error && <p className="file-dialog-error" role="status">{error}</p>}
    </div>
  </div></div>;
}

export interface VirtualSaveDialogProps {
  items: readonly GameFile[];
  initialDirectory: string;
  value: string;
  onChange: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
  onDirectoryChange?: (path: string) => void;
  kind: 'text' | 'audio';
}

export function VirtualSaveDialog({ items, initialDirectory, value, onChange, onConfirm, onCancel, onDirectoryChange, kind }: VirtualSaveDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [directory, setDirectory] = useState(initialDirectory);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const directories = items.filter(file => file.kind === 'directory' && !file.deleted).sort((a, b) => a.path.localeCompare(b.path, 'zh-CN'));
  const entries = items.filter(file => !file.deleted && parentOf(file.path) === directory && (file.kind === 'directory' || (kind === 'audio' ? file.mime === 'audio/wav' : file.mime?.startsWith('text/'))))
    .sort((a, b) => Number(b.kind === 'directory') - Number(a.kind === 'directory') || a.name.localeCompare(b.name, 'zh-CN'));
  function navigate(path: string) { setDirectory(path); setSelectedId(null); onDirectoryChange?.(path); }
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    nameRef.current?.focus(); nameRef.current?.select();
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, []);
  return <div className="modal-shade file-dialog-shade" onClick={event => event.stopPropagation()} onKeyDown={event => {
    if (event.key === 'Escape' || (event.altKey && event.key === 'F4')) { event.preventDefault(); event.stopPropagation(); onCancel(); return; }
    if (event.key === 'Tab') {
      const controls = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled])') ?? []).filter(element => element.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  }}><div ref={dialogRef} className="xp-dialog file-open-dialog file-save-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
    <header id={titleId}>另存为</header><button type="button" className="dialog-close" aria-label="关闭" onClick={onCancel}>×</button>
    <div className="dialog-body">
      <div className="file-dialog-location"><label htmlFor={titleId + '-location'}>保存在：</label><div className="file-location-select"><XpIcon name={directory ? 'folder' : 'drive'} size={16} /><select id={titleId + '-location'} aria-label="保存在" value={directory} onChange={event => navigate(event.target.value)}><option value="">本地磁盘 (C:)</option>{directories.map(file => <option key={file.id} value={file.path}>{'　'.repeat(file.path.split('/').length - 1) + file.name}</option>)}</select></div><button className="file-dialog-tool" title="向上一级" aria-label="向上" disabled={!directory} onClick={() => navigate(parentOf(directory))}><XpIcon name="nav-up" size={16} /></button></div>
      <div className="file-dialog-browser"><aside className="file-dialog-places" aria-label="位置"><button onClick={() => navigate('桌面')}><XpIcon name="desktop" size={32} /><span>桌面</span></button><button onClick={() => navigate('我的文档')}><XpIcon name="documents" size={32} /><span>我的文档</span></button><button onClick={() => navigate('')}><XpIcon name="computer" size={32} /><span>我的电脑</span></button></aside>
        <div className="file-dialog-list" role="listbox" aria-label="文件列表">{entries.map(file => <button key={file.id} type="button" role="option" aria-selected={file.id === selectedId} className={'file-dialog-entry ' + (file.id === selectedId ? 'selected' : '')} onClick={() => { setSelectedId(file.id); if (file.kind !== 'directory') onChange(file.name); }} onDoubleClick={() => { if (file.kind === 'directory') navigate(file.path); else { onChange(file.name); nameRef.current?.focus(); } }} onKeyDown={event => { if (event.key === 'Enter' && file.kind === 'directory') { event.preventDefault(); navigate(file.path); } }}><XpIcon name={iconForFile(file.kind, file.mime, file.appId, file.path)} size={16} /><span>{file.name}</span></button>)}{!entries.length && <span className="empty-folder">此文件夹为空。</span>}</div>
      </div>
      <div className="file-dialog-bottom"><div className="file-dialog-fields"><label>文件名：<input ref={nameRef} aria-label="文件名" value={value} onChange={event => { setSelectedId(null); onChange(event.target.value); }} onKeyDown={event => { if (event.key === 'Enter' && value.trim()) { event.preventDefault(); onConfirm(); } }} /></label><label className="file-dialog-type">文件类型：<select aria-label="文件类型" value={kind} onChange={() => undefined}><option value={kind}>{kind === 'audio' ? '波形声音 (*.wav)' : '文本文档 (*.txt)'}</option></select></label></div><div className="dialog-actions"><button className="xp-button" disabled={!value.trim()} onClick={onConfirm}>保存</button><button className="xp-button" onClick={onCancel}>取消</button></div></div>
    </div>
  </div></div>;
}

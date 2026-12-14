import { useEffect, useRef } from 'react';
import type { GameFile } from '../apps/contracts';
import { playXpSound } from '../engine/xpSystemSounds';
import { XpIcon, iconForFile } from '../components/XpIcons';

export function ModalDialog({ title, text, actions, onClose, icon }: {
  title: string; text: string; actions: { label: string; run: () => void }[]; onClose: () => void;
  icon?: 'dialog-warning' | 'dialog-question';
}) {
  const lastCue = useRef('');
  useEffect(() => {
    const cue = title + '\n' + text;
    if (icon === 'dialog-warning' && lastCue.current !== cue) { lastCue.current = cue; void playXpSound('exclamation', 0.4); }
  }, [icon, title, text]);
  return <div className="modal-shade" onClick={event => event.stopPropagation()} onKeyDown={event => {
    if (event.key === 'Escape' || (event.altKey && event.key === 'F4')) { event.preventDefault(); event.stopPropagation(); onClose(); }
  }}><div className="xp-dialog" role="dialog" aria-label={title} aria-modal="true"><header>{title}</header>
    <div className="dialog-body"><div className="dialog-message-row">{icon && <XpIcon name={icon} size={32}/>}<p>{text.split('\n').map((line, index) => <span key={index}>{line}{index < text.split('\n').length - 1 && <br/>}</span>)}</p></div>
      <div className="dialog-actions">{actions.map((action, index) => <button className="xp-button" key={action.label} autoFocus={index === 0} onClick={action.run}>{action.label}</button>)}</div>
    </div><button className="dialog-close" aria-label="关闭" onClick={onClose}>×</button>
  </div></div>;
}

export function PowerDialog({ onChoice, onCancel }: { onChoice: (choice: 'standby' | 'off' | 'restart') => void; onCancel: () => void }) {
  return <div className="modal-shade power-shade" onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCancel(); } }}>
    <div className="xp-dialog power-dialog" role="dialog" aria-label="关闭计算机" aria-modal="true">
      <header><span>关闭计算机</span><XpIcon name="xp-flag" size={26}/></header><div className="power-divider"/>
      <div className="power-body"><div className="power-options">
        <button onClick={() => onChoice('standby')}><XpIcon name="standby" size={32}/><span>待机</span></button>
        <button autoFocus onClick={() => onChoice('off')}><XpIcon name="shutdown" size={32}/><span>关闭</span></button>
        <button onClick={() => onChoice('restart')}><XpIcon name="restart" size={32}/><span>重新启动</span></button>
      </div></div><footer className="power-footer"><button className="xp-button" onClick={onCancel}>取消</button></footer>
    </div>
  </div>;
}

export function PropertiesDialog({ file, onClose }: { file: GameFile; onClose: () => void }) {
  const time = (value: string) => new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(value));
  const type = file.kind === 'shortcut' ? '快捷方式' : file.kind === 'directory' ? '文件夹' : file.mime === 'text/plain' ? '文本文档' : file.mime === 'image/jpeg' ? 'JPEG 图像' : file.mime?.startsWith('audio/') ? '声音文件' : '文件';
  const parent = file.path.includes('/') ? file.path.slice(0, file.path.lastIndexOf('/')) : '';
  return <div className="modal-shade" onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); } }}>
    <div className="xp-dialog properties-dialog" role="dialog" aria-label={file.name + ' 属性'} aria-modal="true"><header>{file.name} 属性</header>
      <div className="properties-tabs"><span>常规</span></div><div className="dialog-body">
        <div className="properties-file"><XpIcon name={iconForFile(file.kind, file.mime, file.appId, file.path)} size={32}/><span>{file.name}</span></div>
        <div className="property-row"><span>文件类型：</span><span>{type}</span></div>
        <div className="property-row"><span>位置：</span><span>{'C:\\' + parent.replaceAll('/', '\\')}</span></div>
        <div className="property-row"><span>大小：</span><span>{file.size.toLocaleString('zh-CN')} 字节</span></div><hr/>
        <div className="property-row"><span>创建时间：</span><span>{time(file.createdAt)}</span></div>
        <div className="property-row"><span>修改时间：</span><span>{time(file.modifiedAt)}</span></div>
      </div><footer className="properties-footer"><button autoFocus className="xp-button" onClick={onClose}>确定</button><button className="xp-button" onClick={onClose}>取消</button></footer>
      <button className="dialog-close" aria-label="关闭" onClick={onClose}>×</button>
    </div>
  </div>;
}

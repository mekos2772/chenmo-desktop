import { IconImage } from '../../shell/IconImage';
import { Photo } from '../../photos/Photo';
import type { FolderEntry } from '../Folder';
import { filePaths, isReadOnly, modified, sizeOf, typeOf } from './file-info';
import { useState } from 'react';

interface DetailProps {
  file: FolderEntry;
  parent: string;
  detail?: string;
  close: () => void;
}

export function FileProperties({file, parent, detail, close}: DetailProps) {
  const [details, setDetails] = useState(false);
  const path = filePaths(file, parent);
  const title = `${file.name} 属性`;
  return <div className="series-folder__confirm-shade" role="presentation">
    <section className="series-folder__properties" role="dialog" aria-modal="true" aria-label={title}>
      <header><IconImage icon={file.icon} size={16}/><strong>{title}</strong><button aria-label="关闭属性" onClick={close}>×</button></header>
      <nav><button aria-pressed={!details} onClick={() => setDetails(false)}>常规</button>
        <button aria-pressed={details} onClick={() => setDetails(true)}>详细信息</button></nav>
      <div className="series-folder__property-body">
        <dl>
          <dt>名称:</dt><dd>{file.name}</dd>
          <dt>类型:</dt><dd>{typeOf(file)}</dd>
          <dt>位置:</dt><dd>{path.folder || '—'}</dd>
          <dt>大小:</dt><dd>{sizeOf(file) || '—'}{file.bytes != null && file.bytes >= 1024 && ` (${file.bytes.toLocaleString('zh-CN')} 字节)`}</dd>
          <dt>修改时间:</dt><dd>{modified(file) || '—'}</dd>
          {details && <>
            <dt>文件路径:</dt><dd>{path.full}</dd>
            <dt>说明:</dt><dd>{file.description || detail || '—'}</dd>
            <dt>属性:</dt><dd>{isReadOnly(file) ? '只读' : '常规'}</dd>
          </>}
        </dl>
        {file.photo && <div className="series-folder__property-photo"><Photo id={file.photo} alt={file.name} zoom={1}/></div>}
      </div>
      <footer><button autoFocus onClick={close}>确定</button><button onClick={close}>取消</button></footer>
    </section>
  </div>;
}

export type Confirmation = {kind:'delete'|'format'; ids:string[]};
interface ConfirmProps {
  action: Confirmation;
  files: FolderEntry[];
  confirm: () => void;
  cancel: () => void;
}

export function ConfirmFiles({action, files, confirm, cancel}: ConfirmProps) {
  const title = action.kind === 'format' ? '格式化' : '确认删除';
  return <div className="series-folder__confirm-shade">
    <div className="series-folder__confirm" role="alertdialog" aria-modal="true" aria-label={title}>
      <header>{title}</header>
      <p>{action.kind === 'format' ? '格式化将清除所选磁盘上的所有项目。确实要继续吗？' : `确实要删除所选的 ${action.ids.length} 个项目吗？`}</p>
      <small>{files.map(file => file.name).join('、')}</small>
      <footer><button type="button" disabled={files.length !== action.ids.length || files.some(isReadOnly)} onClick={confirm}>是(Y)</button>
        <button autoFocus type="button" onClick={cancel}>否(N)</button></footer>
    </div>
  </div>;
}

import { useState } from 'react';
import type { Context } from '../core/types';
import { getFactList, getFactString, recordPlayerAction } from './model';
import './recovery.css';

const TARGETS = [
  { id: 'downloads', path: 'C:\\Users\\陈默\\Downloads', writable: true, note: '当前用户的下载目录' },
  { id: 'documents', path: 'C:\\Windows.old\\Users\\陈默\\Documents', writable: true, note: '当前保留区中的可写恢复子目录' },
  { id: 'old-root', path: 'C:\\Windows.old', writable: false, note: '保留区根目录不能直接写入文件' },
  { id: 'program-files', path: 'C:\\Program Files', writable: false, note: '需要本机管理员权限' },
  { id: 'unavailable-drive', path: 'E:\\照片', writable: false, note: '设备无介质，无法写入' },
] as const;

export interface OriginalTransferProps { ctx: Context; }

export function OriginalTransfer({ ctx }: OriginalTransferProps) {
  const offerExists = ctx.has('c9.originalOfferReceived');
  const localAvailable = ctx.has('c9.originalAvailable');
  const target = ctx.str('c9.original.transferTarget', 'downloads');
  const fileNames = getFactList(ctx.state.facts, 'c9.receivedFiles');
  const path = getFactString(ctx.state.facts, 'c9.originalPath');
  const sourceStillAvailable = offerExists && !ctx.has('c9.original.sourceDeleted');
  const [error, setError] = useState('');

  const chooseTarget = (value: string) => {
    const choice = TARGETS.find((item) => item.id === value);
    if (!choice) return;
    recordPlayerAction(ctx, 'c9.original.destination-selected', `选择文件接收目录 ${choice.path}。`, choice.path, {
      'c9.original.transferTarget': value,
    });
    setError('');
  };

  const receive = () => {
    if (!sourceStillAvailable || localAvailable || !ctx.state.online || ctx.has('c7.signedOut')) return;
    const choice = TARGETS.find((item) => item.id === target);
    if (!choice) return;
    if (!choice.writable || (choice.id==='documents' && !!ctx.state.ending)) {
      const result = target === 'unavailable-drive' ? '无介质，无法写入。' : '拒绝访问；没有保存文件。';
      recordPlayerAction(ctx, 'c9.original.receive-failed', `尝试在 ${choice.path} 接收 DSC_0518.JPG；${result}`, choice.path, {
        'c9.original.lastTransferError': result,
      });
      setError(result);
      return;
    }
    const filename = 'DSC_0518.JPG';
    const fullPath = `${choice.path}\\${filename}`;
    const newNames = [...new Set([...fileNames, filename])];
    recordPlayerAction(ctx, 'c9.original.file-received', `从方晴的 SD 卡接收 ${filename}，保存到 ${fullPath}。`, fullPath, {
      'c9.originalReceived': true,
      'c9.originalAvailable': true,
      'c9.originalPath': fullPath,
      'c9.original.transferCompleted': true,
      'c9.original.lastTransferError': '',
      'c9.receivedFiles': newNames,
      'c9.original.localDeleted': false,
      'c9.photo.exposure': 0,
    });
    setError('');
  };

  const cancel = () => {
    recordPlayerAction(ctx, 'c9.original.receive-cancelled', '暂不接收 DSC_0518.JPG；方晴的附件来源仍可重新接收。', 'wx.qing', {
      'c9.original.transferCancelled': true,
    });
    ctx.close('original-transfer');
    setError('');
  };

  return (
    <main className="sy-old" data-sy-old="original-transfer">
      <header className="sy-old-header"><div className="sy-old-heading"><h1>文件传输 · 方晴</h1><p>聊天文件　›　2011 年 5 月</p></div></header>
      {!offerExists ? (
        <section className="sy-old-empty" data-testid="sy-old-original-no-offer">请联网并登录微信。<button type="button" onClick={()=>ctx.open('win11-chat')}>打开微信</button></section>
      ) : (
        <>
          <section className="sy-old-card" data-testid="sy-old-original-offer">
            <p><strong>方晴</strong>　DSC_0518.JPG</p>
            <p style={{ marginTop: 8 }}>来源：她的旧相机 SD 卡 · 原文件附件，不是聊天图片压缩件。</p>
            <p>本地状态：{localAvailable ? `已保存到 ${path ?? '本机'}` : '尚未接收'}</p>
            {fileNames.length > 0 && <p className="sy-old-small">本地接收文件：{fileNames.join('、')}</p>}
          </section>
          {!localAvailable && sourceStillAvailable && (
            <section className="sy-old-card">
              <h2>选择保存位置</h2>
              <label>目标目录　<select value={target} data-testid="sy-old-original-destination" onChange={(event) => chooseTarget(event.currentTarget.value)}>
                {TARGETS.map((destination) => <option key={destination.id} value={destination.id}>{destination.path}</option>)}
              </select></label>
              <p className="sy-old-small" style={{ marginTop: 8 }}>{TARGETS.find((item) => item.id === target)?.note}</p>
              {error && <p className="sy-old-status" data-testid="sy-old-original-transfer-error">{error}</p>}
              <div className="sy-old-toolbar">
                <button type="button" data-testid="sy-old-original-cancel" onClick={cancel}>稍后接收</button>
                <button type="button" className="sy-old-primary" data-testid="sy-old-original-receive" disabled={!ctx.state.online || ctx.has('c7.signedOut')} onClick={receive}>{ctx.state.online?'接收文件':'网络已断开'}</button>
              </div>
            </section>
          )}
          {localAvailable && <section className="sy-old-card"><h2>传输完成</h2><p className="sy-old-mono" data-testid="sy-old-original-saved-path">{path}</p><button type="button" data-testid="sy-old-view-received" onClick={()=>ctx.open('evidence-check')}>在照片中查看</button></section>}
          {!sourceStillAvailable && !localAvailable && <section className="sy-old-empty">该文件已失效。</section>}
        </>
      )}
    </main>
  );
}

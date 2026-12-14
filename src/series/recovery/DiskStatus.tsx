import type { Context } from '../core/types';
import { formatMegabytes, getFactNumber, recordPlayerAction } from './model';
import './recovery.css';

export interface DiskStatusProps { ctx: Context; chapter: 8 | 9; }

export function DiskStatus({ ctx, chapter }: DiskStatusProps) {
  const freedMB = getFactNumber(ctx.state.facts, 'c8.storage.freedMB');
  const oldSize = ctx.state.ending === 'clean' ? '已清理' : ctx.state.ending === 'restore' ? '恢复已完成' : '42.8 GB';
  const oldDescription = ctx.state.ending === 'clean' ? '旧系统内容已按最终确认处理。'
    : ctx.state.ending === 'restore' ? '本次用户状态操作已完成。'
      : '以前的 Windows 安装文件';
  const scan = () => recordPlayerAction(ctx, `c${chapter}.disk-status.scanned`, '重新扫描本机卷；旧外接设备仍为 0 B／无介质。', 'E:\\',{[`c${chapter}.disk-status.scanned`]:true});

  return <main className="sy-old" data-sy-old="disk-status">
    <header className="sy-old-header"><div className="sy-old-heading"><h1>磁盘管理</h1><p>检查本机容量和已连接设备</p></div><span className="sy-old-small">当前会话</span></header>
    <section className="sy-old-card" data-testid="sy-old-disk-c">
      <h2>本地磁盘（C:）</h2>
      <p style={{ marginTop: 7 }}>{formatMegabytes(freedMB+1540)} 可用，共 256 GB　·　NTFS</p>
      <div className="sy-old-meter" aria-label={`本次清理 ${formatMegabytes(freedMB)}`}><span style={{ width: `${100-(freedMB+1540)/2560}%`,background:freedMB<23000?'#cb402e':'#107ac1' }} /></div>
      <div className="sy-old-row"><span className="sy-old-row-main"><strong>C:\Windows.old</strong><span className="sy-old-meta" style={{ display: 'block' }}>{oldDescription}</span></span><span>{oldSize}</span></div>
      {ctx.state.ending !== 'clean' && ctx.state.ending !== 'restore' && <button type="button" data-testid="sy-old-open-disk-recovery" onClick={() => ctx.open('old-recovery')}>查看保留内容</button>}
    </section>
    <section className="sy-old-card" data-testid="sy-old-disk-e">
      <h2>USB 磁盘（E:）</h2>
      <p style={{ marginTop: 7 }}>状态：0 B　·　无介质</p>
      <p>USB 大容量存储设备　·　无可用分区</p>
      <div className="sy-old-toolbar"><button type="button" data-testid="sy-old-disk-rescan" onClick={scan}>重新扫描</button><span className="sy-old-small">上次扫描：{ctx.has(`c${chapter}.disk-status.scanned`) ? '仍为无介质' : '未重新扫描'}</span></div>
    </section>
    {ctx.list('c7.backup').length>0 && <section className="sy-old-card"><h2>本地磁盘（D:）　›　照片备份_20260609</h2>{ctx.list('c7.backup').map(name=><p key={name}>{name}</p>)}</section>}
  </main>;
}

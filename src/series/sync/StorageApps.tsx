import { useEffect, useRef, useState } from 'react';
import type { Context } from '../core/types';
import { storyStamp } from '../core/story';
import { Folder, type FolderEntry } from '../ui/Folder';
import { Photo } from '../photos/Photo';
import { archive, changeCloudFiles, copyNames, copyToArchive, diskCanRead, drive, firstCopy, indexName, indexText, job, line, memoName, mounted, nightName, onedrive, pack, parents, previewDisk, qingLine, rescueName, response, responseName, sourcePath, startCopy, stopCopy, sunset, toggleCloud, skipUnreadableBackup } from './transfer';
import { cancelProjection, clearClip, copyText, memoContent, openClipboard, device, storeAnswer, storeNote, storeText } from './channels';
import { askFormat, cancelFormat, restart, submitFormat, maintenanceReady } from './maintenance';

function App({ children, title, cls = '' }: { children: React.ReactNode; title: string; cls?: string }) {
  return <section className={`sy-sync ${cls}`} aria-label={title}>{children}</section>;
}

const folderNames = ['个人暂存', '旧照片整理', '准备归档', '收到的照片'];
const photoFiles = [sunset, parents];
const photoDate: Record<string, string> = { [sunset]: '2026-06-08 19:42', [parents]: '2026-06-06 12:26' };
const photoPath: Record<string, string> = { [sunset]: '手机导入\\IMG_6086.jpg', [parents]: '手机导入\\IMG_6084.jpg' };

export function OneDrive({ ctx }: { ctx: Context }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const folder = ctx.str('c6.cloudFolder', '个人暂存');
  const local = ctx.list('c6.localFiles');
  const cloud = ctx.list('c6.cloudFiles');
  const pinned = ctx.list('c6.pinned');
  const online = ctx.state.online;
  const paused = ctx.has('c6.syncPaused') || ctx.has('c6.syncExcluded');
  const setFolder = (name: string) => { setChosen([]); ctx.act({ set: { 'c6.cloudFolder': name } }); };
  const toggle = (name: string) => setChosen(prev => prev.includes(name) ? prev.filter(x => x !== name) : [...prev, name]);
  const localAvailable = (name: string) => local.includes(name);
  const status = (name: string) => !cloud.includes(name) ? local.includes(name) ? '↑ 等待同步' : '尚未导入'
    : pinned.includes(name) ? '✓ 始终保留在此设备上' : local.includes(name) ? '✓ 此设备上可用' : '☁ 仅联机可用';
  const cloudStatus = !online ? '未连接到网络' : paused ? '同步已暂停' : ctx.state.queue.some(t => t.id === 'c6.cloud.upload') ? '正在同步' : '文件已同步';
  const operation = (kind: 'personal' | 'import' | 'archive') => {
    const files = [...chosen];
    ctx.act(startCopy(ctx, kind, files));
    setChosen([]);
  };
  return <App title="OneDrive - 个人" cls="sy-onedrive">
    <header className="sy-appbar"><div><b>☁</b><span>OneDrive - 个人</span></div><span className={!online ? 'sy-state sy-state--offline' : paused ? 'sy-state' : 'sy-state sy-state--good'}>{cloudStatus}</span></header>
    <aside className="sy-onedrive__nav" aria-label="OneDrive 文件夹">
      {folderNames.map((name, i) => <button type="button" key={name} className={folder === name ? 'is-current' : ''} onClick={() => setFolder(name)}><span aria-hidden="true">{['▤', '▣', '▧', '▣'][i]}</span>{name}</button>)}
      <hr/><button onClick={() => ctx.act({ open: 'sync.clip' })}><span>▦</span>剪贴板</button>
      <button onClick={() => ctx.act({ open: 'sync.phone' })}><span>▣</span>手机连接</button>
      <div className="sy-onedrive__navfoot"><span>OneDrive</span><small>已用 2.1 GB，共 5 GB</small><progress max="100" value="41"/></div>
    </aside>
    <main className="sy-onedrive__main"><div className="sy-onedrive__crumb"><span>OneDrive - 个人</span><b>›</b><span>{folder}</span>{folder === '准备归档' && <b>› 原图</b>}</div>
        <div className="sy-onedrive__toolbar"><button onClick={() => ctx.act({ open: 'sync.explorer' })}>打开文件资源管理器</button>{folder === '准备归档' && <button disabled={!chosen.length} onClick={() => ctx.act(copyToArchive(ctx, chosen))}>复制选中的项目</button>}
        <button onClick={() => ctx.act(toggleCloud(ctx, !paused, false))}>{paused ? '恢复同步' : '暂停同步'}</button>
        <button disabled={ctx.has('c6.syncExcluded')} onClick={() => ctx.act(toggleCloud(ctx, true, true))}>{ctx.has('c6.syncExcluded') ? '已停止个人暂存同步' : '停止个人暂存同步'}</button></div>
      {folder === '准备归档' && <><div className="sy-onedrive__breadcrumbnote"><b>照片</b><span>归档位置　{archive}　·　原始尺寸</span></div>
        <div className="sy-onedrive__list" role="list" aria-label="准备归档原图">
          {photoFiles.filter(name => local.includes(name) || cloud.includes(name)).map(name => <label className={`sy-cloudfile ${chosen.includes(name) ? 'is-picked' : ''}`} key={name}>
            <input type="checkbox" checked={chosen.includes(name)} onChange={() => toggle(name)}/><img className="sy-cloudfile__thumb" src={`/assets/series/photos/${name === sunset ? 'sunset' : 'family'}.jpg`} alt=""/><span className="sy-cloudfile__copy"><b>{name}</b><small>{photoPath[name]}　{photoDate[name]}　JPEG</small><small className="sy-cloudfile__state">{status(name)}</small></span>
            {cloud.includes(name) && !pinned.includes(name) && <button type="button" className="sy-iconbutton" title="始终保留在此设备上" aria-label={`始终保留在此设备上 ${name}`} onClick={event => { event.preventDefault(); event.stopPropagation(); ctx.act(startCopy(ctx, 'keep', [name])); }}>☁</button>}
            {localAvailable(name) && <button type="button" className="sy-iconbutton" title="释放空间" aria-label={`释放空间 ${name}`} onClick={event => { event.preventDefault(); event.stopPropagation(); ctx.act(changeCloudFiles(ctx, [name], false)); }}>✓</button>}
            <button type="button" className="sy-iconbutton" aria-label={`删除 ${name}`} title="从 OneDrive 删除" onClick={event => { event.preventDefault(); event.stopPropagation(); ctx.act(changeCloudFiles(ctx, [name], true)); }}>⌫</button>
          </label>)}
        </div>
        {ctx.has('c6.yearAsked') && photoFiles.some(name => !local.includes(name) && !cloud.includes(name)) && <section className="sy-onedrive__import"><div><b>手机导入　　C:\Users\陈默\Pictures\手机导入</b><p>IMG_6086.jpg　拍摄于 2026-06-08 19:42　3.8 MB</p><p>IMG_6084.jpg　拍摄于 2026-06-06　4.1 MB</p></div><label><input type="checkbox" checked={chosen.includes(sunset)} onChange={() => toggle(sunset)}/>选择晚霞原图</label><label><input type="checkbox" checked={chosen.includes(parents)} onChange={() => toggle(parents)}/>额外选择父母照片</label><button onClick={() => operation('import')} disabled={!chosen.some(file => photoFiles.includes(file))}>复制所选照片到个人暂存</button></section>}
        {ctx.list('c6.fileClip').length > 0 && <p role="status">已复制 {ctx.list('c6.fileClip').length} 个项目。目标位置　{archive}</p>}
        {!ctx.has('c6.yearAsked') && <p>此文件夹为空。{ctx.str('c6.phase')==='june26'?'先核对旧盘的照片整理索引，确认个人暂存里有哪些文件。':''}</p>}
      </>}
      {(folder === '个人暂存' || folder === '旧照片整理') && <>
        <div className="sy-onedrive__breadcrumbnote"><b>{folder === '个人暂存' ? onedrive.slice(0,onedrive.lastIndexOf('\\')) : onedrive}</b></div>
        {folder === '个人暂存' && !ctx.has('c6.staged') && <section className="sy-onedrive__import"><b>{mounted(ctx) ? '从移动设备导入旧资料' : '请连接移动硬盘'}</b><p>{drive(ctx)}\资料\{indexName}</p><p>{drive(ctx)}\大学\社团\2011.05\{nightName}</p><label><input type="checkbox" checked={chosen.includes(indexName)} onChange={() => toggle(indexName)}/>选择整理索引</label><label><input type="checkbox" checked={chosen.includes(nightName)} onChange={() => toggle(nightName)}/>选择社团原图</label><button disabled={!mounted(ctx) || !chosen.some(file => file === indexName || file === nightName)} onClick={() => operation('personal')}>复制所选文件到个人暂存</button></section>}
        {folder === '个人暂存' && <button onClick={() => setFolder('旧照片整理')}>打开旧照片整理</button>}
        {folder === '旧照片整理' && [indexName, nightName].map(name => <label key={name} className={`sy-cloudfile ${chosen.includes(name) ? 'is-picked' : ''}`}>
          <input type="checkbox" checked={chosen.includes(name)} onChange={() => toggle(name)}/><span className="sy-cloudfile__thumb">{name.endsWith('.jpg') ? '▣' : '▤'}</span><span className="sy-cloudfile__copy"><b>{name}</b><small>{onedrive}\\{name}　{folder === '旧照片整理' ? '源：' + sourcePath : '文件夹'}</small><small className="sy-cloudfile__state">{name.endsWith('.jpg') || name.endsWith('.txt') ? (cloud.includes(name) ? status(name) : '尚未复制到云端') : '文件夹'}</small></span>
        </label>)}
        {folder === '个人暂存' && ctx.has('c6.yearAsked') && <button onClick={() => setFolder('准备归档')}>浏览“准备归档”里的照片</button>}
        {folder === '旧照片整理' && chosen.length > 0 && <button onClick={() => operation('personal')}>重新同步所选旧资料</button>}
      </>}
      {folder === '收到的照片' && <div className="sy-onedrive__notice"><b>此文件夹位于 OneDrive 内</b><span>“{archive}”是外置磁盘的另一个位置。它不会随 OneDrive 自动同步。</span><button onClick={() => ctx.act({ open: 'sync.explorer' })}>在资源管理器中打开</button></div>}
      <footer className="sy-onedrive__foot"><span>{chosen.length} 项已选中</span><span>{local.length} 个本机文件可用</span></footer>
    </main>
  </App>;
}

export function ClipboardCenter({ ctx }: { ctx: Context }) {
  const [settings, setSettings] = useState(false);
  const history = ctx.list('c6.clipHistory');
  const enabled = ctx.has('c6.history');
  const linked = ctx.has('c6.clipSync');
  const current = ctx.str('c6.clipText');
  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      if (!event.metaKey || event.key.toLowerCase() !== 'v' || event.repeat || ctx.focused !== 'sync.clip') return;
      event.preventDefault();
      setSettings(false); ctx.act(openClipboard(ctx));
    };
    window.addEventListener('keydown', keyDown);
    return () => window.removeEventListener('keydown', keyDown);
  }, [ctx]);
  return <App title="剪贴板" cls="sy-clip">
    <header className="sy-appbar"><div><b>▦</b><span>剪贴板历史记录</span></div><button aria-label="关闭剪贴板历史" onClick={() => ctx.close('sync.clip')}>×</button></header>
    <div className="sy-clip__toolbar"><button onClick={() => setSettings(!settings)}>⚙ 设置</button><button onClick={() => { setSettings(false); ctx.act(openClipboard(ctx)); }}>Win+V　打开剪贴板历史</button><button onClick={() => ctx.act(clearClip())}>清除全部</button></div>
    {settings ? <div className="sy-clip__settings" aria-label="剪贴板设置"><h3>剪贴板设置</h3><label><input type="checkbox" checked={enabled} onChange={event => ctx.act({ set: { 'c6.history': event.target.checked, 'c6.eligible':false, 'c6.askPending':false },cancel:['c6.ask'] })}/>剪贴板历史记录</label><label><input type="checkbox" checked={linked} onChange={event => ctx.act({ set: { 'c6.clipSync': event.target.checked, 'c6.eligible': false, 'c6.askPending':false },cancel:['c6.ask'], log: 'c6.clipSync', detail: event.target.checked ? '启用跨设备同步' : '关闭跨设备同步' })}/>跨设备同步</label><p>在你的其他设备上粘贴此后复制的文本。</p><small>陈默　·　个人账户</small></div>
      : <div className="sy-clip__items"><div className="sy-clip__current"><span>当前剪贴板</span><p>{current || '复制一段文字后会在此显示。'}</p>{ctx.has('c6.yearAsked') && current.endsWith('现在是哪一年了') && <small>来源：{indexName}　预览与原文不同</small>}</div>
        {ctx.state.chapter===6 && ctx.str('c6.phase')==='june26' && <div className="sy-onedrive__notice">
          <b>换机备忘　·　陈默</b>
          {ctx.has('c6.yearKnown')?<span>晚霞已经在照片盘上。打开“收到的照片”再看一眼，今晚就关机。</span>:
            ctx.has('c6.yearAsked')?<><span>哪一年……今晚的晚霞原图上有日期。放回照片盘，再打开看看。</span><button onClick={()=>ctx.act({open:'sync.onedrive',set:{'c6.cloudFolder':'准备归档'}})}>打开 OneDrive 的“准备归档”</button></>:
            <><span>搬家前，把旧资料放进 OneDrive 的“个人暂存”。照片盘上那份整理索引，最后一句想留给下一台电脑。</span>
              {!ctx.has('c6.staged')?<button onClick={()=>ctx.act({open:'sync.onedrive',set:{'c6.cloudFolder':'个人暂存'}})}>打开个人暂存</button>:
                !enabled||!linked?<button onClick={()=>setSettings(true)}>设置剪贴板历史和跨设备同步</button>:
                !mounted(ctx)?<button onClick={ctx.connectDrive}>接入照片盘</button>:
                !ctx.state.online?<span>连接网络后再试。</span>:
                ctx.has('c6.eligible')&&ctx.isOpen('sync.index')?<span>用 Win+V 看一眼刚复制的原句。</span>:
                <button onClick={()=>ctx.act({open:'sync.index',log:'c6.disk.read',target:indexName,detail:'从照片盘查看换机备忘',sound:'disk'})}>打开原盘的索引，复制末句</button>}
            </>}
        </div>}
        <div className="sy-clip__historyhead"><b>最近复制</b><span>{enabled ? '历史记录已打开' : '尚未打开历史记录'}</span></div>{history.map((text,i)=><article className="sy-clip__entry" key={`${i}-${text}`} data-clipboard-index={i}><div><b>{i === 0 ? '文字' : `文字　${i+1}`}</b><p>{text}</p></div><button aria-label="移除此历史项" onClick={() => ctx.act({ set: { 'c6.clipHistory': history.filter((_,n) => n !== i) } })}>×</button></article>)}
        {!enabled && <div className="sy-clip__empty"><p>剪贴板历史记录处于关闭状态。</p><button onClick={() => ctx.act({ set: { 'c6.history': true } })}>打开剪贴板历史记录</button></div>}
      </div>}
  </App>;
}

export function PhoneLink({ ctx }: { ctx: Context }) {
  const enabled = ctx.has('c6.phone');
  const threads = ctx.state.threads;
  const notices = ['wx.qing', 'wx.sun', 'wx.mom', 'wx.shao'].flatMap(thread => {
    const last = threads[thread]?.messages.at(-1);
    return last && last.from !== '陈默' && last.at.slice(0,10) === ctx.state.at.slice(0,10) ? [last] : [];
  }).sort((a,b) => b.at.localeCompare(a.at));
  return <App title="手机连接" cls="sy-phone"><header className="sy-appbar"><div><b>▣</b><span>手机连接</span></div><span className="sy-state">{enabled ? '已连接' : '已断开'}</span><button onClick={() => ctx.act({ set: { 'c6.phone': !enabled }, log: `c${ctx.state.chapter}.phone`, detail: enabled ? '断开已配对手机' : '连接已配对手机' })}>{enabled ? '断开连接' : '连接手机'}</button></header>
    <div className="sy-phone__device"><div className="sy-phone__glyph">▯</div><div><b>陈默的手机</b><span>已配对设备　·　仅通知</span></div><small>{enabled ? '在线' : '离线'}</small></div><h3>通知</h3>{!enabled ? <p className="sy-phone__empty">连接后将显示已配对手机的普通通知。此应用不发送消息，也不读取相册。</p> : !notices.length ? <p className="sy-phone__empty">今天暂无新通知。</p> : notices.map(item => <article className="sy-phone__notice" key={item.id}><b>{item.from}</b><span>{item.text}</span><small>{item.at.slice(11,16)}</small></article>)}<footer>通知预览　·　不会控制微信或访问设备内容</footer>
  </App>;
}

export function ExplorerView({ ctx }: { ctx: Context }) {
  type Place = 'pc'|'drive'|'received'|'pictures'|'documents'|'backup'|'trash'|'downloads';
  const place = ctx.str('c6.explorerPlace','pc') as Place;
  const [selected, setSelected] = useState<string[]>([]);
  const currentDrive = mounted(ctx);
  const inDrive = place === 'drive' || place === 'received';
  const showFolder = (next: Place) => { setSelected([]); ctx.act({set:{'c6.explorerPlace':next}}); };
  const copied = ctx.list('c7.copiedFiles');
  const modified=(key:string,otherwise:string)=>ctx.str(key,otherwise).slice(0,16).replace('T',' ');
  const volumeRows: FolderEntry[] = [
    ...(currentDrive ? [
      { id: 'index', name: indexName, icon: 'file' as const, path: `${drive(ctx)}\\资料`, size: '3 KB', type: '文本文档', modified: '2011-05-12 22:41', onOpen: () => ctx.act({ open: 'sync.index', log: 'c7.disk.read', detail: `${drive(ctx)}\\资料\\${indexName}`, target: indexName, sound: 'disk' }) },
      { id: 'night', name: nightName, icon: 'photos' as const, path: `${drive(ctx)}\\大学\\社团\\2011.05`, photo: 'night' as const, size: '2.8 MB', type: 'JPEG 图像', modified: '2011-05-14 22:16', onOpen: () => ctx.act(previewDisk(ctx, nightName)) },
      ...pack.filter(relative => relative !== pack[1]).map((relative): FolderEntry => ({ id: `pack.${pack.indexOf(relative)}`, name: relative.split('\\').at(-1) ?? relative, icon: relative.endsWith('.jpg') ? 'photos' : 'file', path: `${drive(ctx)}\\${relative.split('\\').slice(0, -1).join('\\')}`, size: relative.endsWith('.jpg') ? '2.8 MB' : '4 KB', type: relative.endsWith('.jpg') ? 'JPEG 图像' : '文件', modified: '2011-05-18 21:10' })),
      ...ctx.list('c6.archived').map((name): FolderEntry => ({ id: `archive.${name}`, name, icon: 'photos', path: `${drive(ctx)}\\收到的照片`, photo: name === sunset ? 'sunset' : 'family', size: name === sunset ? '3.8 MB' : '4.1 MB', type: 'JPEG 图像', modified: name === sunset ? '2026-06-08 19:42' : '2026-06-06 12:26', onOpen: () => ctx.act(previewDisk(ctx, name)) })),
      ...(ctx.has('c6.response') && !ctx.has('c6.responseDeleted') ? [{ id: 'response', name: responseName, icon: 'file' as const, path: `${drive(ctx)}\\收到的照片`, size: '96 字节', type: '文本文档', modified: modified('c6.responseAt','2026-06-08 20:50'), onOpen: () => ctx.act({ open: 'sync.response', sound: 'disk', log: 'c7.response.read', detail: responseName, target: responseName }) }] : []),
      ...(ctx.has('c7.memo') && !ctx.has('c7.memoDeleted') ? [{ id: 'memo', name: memoName, icon: 'file' as const, path: `${drive(ctx)}\\收到的照片`, size: '1 KB', type: '文本文档', modified: modified('c7.memoAt','2026-06-09 15:20'), onOpen: () => ctx.act({ open: 'sync.memo', set: { 'c7.followup': true }, sound: 'disk', log: 'c7.memo.read', detail: memoName, target: memoName }) }] : []),
      ...(ctx.has('c7.format99') ? [{ id: 'fragment', name: '未完成的文本.txt', icon: 'file' as const, path: `${drive(ctx)}\\`, size: '未读取', type: '文本文档', modified: ctx.state.events.find(row=>row.type==='c7.format99')?.at.replace('T',' ').slice(0,16), disabled: true }] : []),
      { id: 'received', name: '收到的照片', icon: 'folder' as const, type: '文件夹', path: drive(ctx), directory: true, onOpen: () => showFolder('received') },
    ] : []),
  ];
  const deletedLocal = ctx.list('c7.deletedLocal');
  const localRows: FolderEntry[] = [
    ...(ctx.state.chapter===7&&!deletedLocal.includes(storeNote)?[{id:'store-note',name:storeNote,icon:'note' as const,path:'C:\\Users\\陈默\\Documents',type:'文本文档',modified:'2026-06-09 15:10',onOpen:()=>ctx.open('sync.storeNote')}]:[]),
    ...(ctx.has('c6.oldLocal') && !deletedLocal.includes(firstCopy) ? [{ id: 'old-copy', name: firstCopy, icon: 'photos' as const, path: copyNames.oldLocal[1], photo: ctx.has('c6.oldFaded') ? 'faded' as const : 'night' as const, size: '2.8 MB', type: 'JPEG 图像', modified: ctx.str('c6.oldCreated', '2022-09-16').replace('T',' ').slice(0,16), onOpen: () => ctx.act({ open: 'sync.photo', set: { 'c6.localPreview': firstCopy }, log: 'c6.photo.local', detail: firstCopy, target: firstCopy }) }] : []),
    ...(ctx.has('c7.rescued') && !deletedLocal.includes(rescueName) ? [{ id: 'rescue', name: rescueName, icon: 'photos' as const, path: copyNames.rescue[1], photo: 'night' as const, size: '2.8 MB', type: 'JPEG 图像', modified: '2011-05-14 22:16', onOpen: () => ctx.act({ open: 'sync.photo', set: { 'c6.localPreview': rescueName }, log: 'c7.photo.open', detail: rescueName, target: 'c7.rescued' }) }] : []),
    ...ctx.list('c7.backup').map((name, index): FolderEntry => ({ id: `backup.${index}`, name: name.split('\\').at(-1) ?? name, icon: name.endsWith('.jpg') ? 'photos' : 'file', path: 'D:\\照片备份_20260609', size: '1.3 MB', type: name.endsWith('.jpg') ? 'JPEG 图像' : '文件', modified: '2026-06-09' })),
    ...(ctx.has('c6.resign') && !ctx.has('c7.resignDeleted') ? [{ id: 'resign', name: '辞职信_草稿.docx', icon: 'file' as const, path: 'C:\\Users\\陈默\\Documents', size: '8 KB', type: 'Microsoft Word 文档', modified: '2024-10-19' }] : []),
    ...ctx.list('c7.bin').map((name, index): FolderEntry => ({ id: `bin.${index}`, name, icon: 'file', path: '回收站', size: '已删除', type: '回收站文件' })),
  ];
  const pcRows: FolderEntry[] = [
    ...(ctx.state.chapter===7&&!deletedLocal.includes(storeNote)?[{id:'recent-store',name:storeNote,icon:'note' as const,path:'文档',type:'最近使用',modified:'2026-06-09 15:10',onOpen:()=>ctx.open('sync.storeNote')}]:[]),
    { id: 'drive', name: `${drive(ctx)} ${currentDrive ? '' : '(双击接入)'}`, icon: 'drive', path: '此电脑', size: currentDrive ? '74.5 GB' : '未连接', type: '移动磁盘', directory: true, onOpen: () => { if(!currentDrive)ctx.connectDrive(); showFolder('drive'); } },
    { id: 'pictures', name: '图片', icon: 'folder', path: 'C:\\Users\\陈默', type: '文件夹', directory: true, onOpen: () => showFolder('pictures') },
    ...(ctx.state.chapter===7 ? [{ id: 'backup', name: '照片备份_20260609', icon: 'folder' as const, path: 'D:\\', type: '文件夹', directory: true, onOpen: () => showFolder('backup') }] : []),
    { id: 'cloud', name: 'OneDrive - 个人', icon: 'cloud', path: 'C:\\Users\\陈默', type: '文件夹', directory: true, onOpen: () => ctx.open('sync.onedrive') },
    { id: 'documents', name: '文档', icon: 'folder', path: 'C:\\Users\\陈默', type: '文件夹', directory: true, onOpen: () => showFolder('documents') },
    { id: 'downloads', name: '下载', icon: 'folder', path: 'C:\\Users\\陈默', type: '文件夹', directory: true, onOpen: () => showFolder('downloads') },
    { id: 'trash', name: '回收站', icon: 'bin', path: '此电脑', type: '系统文件夹', directory: true, onOpen: () => showFolder('trash') },
  ];
  const rows = place === 'pc' ? pcRows : place === 'drive' ? volumeRows : place === 'received' ? volumeRows.filter(row=>row.path?.endsWith('\\收到的照片')) : place === 'pictures' ? localRows.filter(row=>row.id==='old-copy'||row.id==='rescue') : place === 'documents' ? localRows.filter(row => row.path?.includes('\\Documents')) : place === 'backup' ? localRows.filter(row => row.path?.startsWith('D:')) : place === 'trash' ? localRows.filter(row => row.id.startsWith('bin.')) : [];
  const path = place === 'pc' ? '此电脑' : inDrive ? `${drive(ctx)}\\${place === 'received' ? '收到的照片' : ''}${currentDrive ? '' : '（已断开）'}` : place === 'pictures' ? 'C:\\Users\\陈默\\Pictures' : place === 'documents' ? 'C:\\Users\\陈默\\Documents' : place === 'backup' ? 'D:\\照片备份_20260609' : place === 'trash' ? '回收站' : 'C:\\Users\\陈默\\Downloads';
  const openById = (id: string) => {
    const file = rows.find(row => row.id === id);
    if (file?.onOpen) { file.onOpen(); return; }
    if (id === 'drive') showFolder('drive');
    else if (id === 'resign') ctx.act({ open: 'sync.resign', set: { 'c7.resignOpened': true }, log: 'c7.resign.open', detail: '辞职信_草稿.docx', target: 'sync.resign' });
    else if (file) ctx.act({open:'sync.error',set:{'c6.error':`无法预览“${file.name}”。`}});
  };
  const onDelete = (ids: string[]) => {
    const names = ids.flatMap(id => { const file = rows.find(row => row.id === id); return file ? [file.name] : []; });
    if (place === 'trash') {
      ctx.act({ set:{'c7.bin':ctx.list('c7.bin').filter(name=>!names.includes(name))},log:`c${ctx.state.chapter}.bin.empty`,detail:names.join('、') }); return;
    }
    const severed=names.includes(ctx.str('c6.clipSource'));
    const cancel=severed?cancelProjection(ctx,'已删除来源文件'):{};
    const close=ids.filter(id=>id==='memo'||id==='response').map(id=>'sync.'+id);
    ctx.act({close,cancel:cancel.cancel,...(inDrive?{volume:{files:ctx.state.volume.files.filter(f=>!names.includes(f.split('\\').at(-1)??f))}}:{}),set:{...cancel.set,...(severed?{'c6.clipSource':''}:{}),
      'c7.bin': [...ctx.list('c7.bin'), ...names], 'c7.deletedLocal': [...deletedLocal, ...names], 'c7.resignDeleted': names.includes('辞职信_草稿.docx') || ctx.has('c7.resignDeleted'), 'c6.responseDeleted': names.includes(responseName) || ctx.has('c6.responseDeleted'), 'c7.memoDeleted': names.includes(memoName) || ctx.has('c7.memoDeleted'), ...(names.includes(rescueName) ? {'c7.rescued':false} : {}),
      ...(names.includes(firstCopy) ? {'c6.oldLocal':false,'c6.oldFaded':false} : {}) },
      log: `c${ctx.state.chapter}.file.delete`, detail: names.join('、'), target: path });
  };
  const oldPhotoTools = ctx.state.chapter === 6 && ctx.state.at.startsWith('2022') && place === 'drive' && currentDrive;
  const tools = <>{oldPhotoTools && <><button type="button" onClick={() => ctx.act(startCopy(ctx, 'oldLocal', [nightName]))}>复制到本机照片待整理</button><button type="button" onClick={() => ctx.act({ open: 'sync.diskCompare' })} disabled={!ctx.has('c6.oldLocal') || !ctx.state.at.startsWith('2022-09-20')}>并排核对照片</button></>}
    {inDrive && ctx.list('c6.fileClip').length > 0 && <button type="button" onClick={() => ctx.act(startCopy(ctx, 'archive', ctx.list('c6.fileClip')))}>粘贴到收到的照片</button>}
    {ctx.state.chapter === 7 && <button type="button" onClick={() => ctx.act(askFormat(ctx))} disabled={place !== 'drive' || !currentDrive}>格式化</button>}
    <button type="button" onClick={() => ctx.act({ open: 'sync.busy', set: { 'c7.safePrompt': true } })} disabled={!inDrive || !currentDrive}>安全删除硬件</button>
    <button type="button" onClick={() => ctx.act(device(ctx, false, false))} disabled={place !== 'drive' || !currentDrive}>直接拔下</button>
    <button type="button" onClick={() => ctx.act({ close: ['sync.index','sync.memo','sync.response','sync.diskPhoto','sync.source','sync.newMemo'] })}>关闭读盘窗口</button>
    {ctx.state.chapter === 7 && <button type="button" onClick={() => ctx.act({ open: 'sync.newMemo' })} disabled={!inDrive || !diskCanRead(ctx)}>新建同步核对.txt</button>}</>;
  return <App title="文件资源管理器" cls="sy-files"><Folder ctx={ctx} path={path} files={rows} selected={selected} onSelectionChange={setSelected} tools={tools} display="details" thumbnails={true}
    onUp={place === 'pc' ? undefined : () => showFolder(place === 'received' ? 'drive' : 'pc')}
    onOpen={openById} onDeleteSelected={place === 'pictures' || place === 'documents' || place === 'trash' || selected.every(id=>['memo','response'].includes(id)) && selected.length ? onDelete : undefined}
    onFormat={ctx.state.chapter === 7 && place === 'pc' && selected.includes('drive') ? () => ctx.act(askFormat(ctx)) : undefined}
     onCopy={ids => ctx.act({ set: { 'c7.copiedFiles': ids.map(id => {
       if (id === 'night') return pack[1];
       const match = /^pack\.(\d+)$/.exec(id);
       if (match) return pack[Number(match[1])];
       return rows.find(row => row.id === id)?.name;
     }).filter((name): name is string => !!name) }, log: 'file.copy', detail: ids.join('、'), target: path })}
     onPaste={() => {
       const files = ctx.list('c6.fileClip');
        if (inDrive && files.length) ctx.act(startCopy(ctx, 'archive', files));
        else if (place === 'pictures' && copied.includes(pack[1])) ctx.act(startCopy(ctx, ctx.state.chapter === 7 ? 'rescue' : 'oldLocal', [nightName]));
       else if (place === 'backup' && copied.length) ctx.act(startCopy(ctx, 'backup', copied.filter(name => pack.includes(name))));
       else ctx.act({ open: 'sync.error', set: { 'c6.error': '剪贴板中没有可粘贴的文件。' } });
     }}
    onDragFiles={ids => {
      if (place === 'drive' && ctx.list('c6.fileClip').length) ctx.act(startCopy(ctx, 'archive', ctx.list('c6.fileClip')));
      else ctx.act({ log: 'c7.file.drag', detail: ids.join(' → '), target: path });
    }}
    onSelectionCopy={text => copyText(ctx, text)}
  /></App>;
}

export function TransferWindow({ ctx }: { ctx: Context }) {
  const kind = job(ctx);
  const done = ctx.list('c6.done');
  const targets = ctx.list('c6.toCopy');
  const [confirm, setConfirm] = useState(false);
  return <App title="复制文件" cls="sy-transfer"><header className="sy-appbar"><div><b>▤</b><span>复制文件</span></div><button aria-label="关闭复制窗口" onClick={() => setConfirm(true)}>×</button></header>
    {ctx.has('c7.badFile') ? <><h3>无法复制文件</h3><p>无法从源文件或磁盘读出。已复制的文件将保留。</p><div className="sy-transfer__files">{targets.map(name => <div key={name}><span>{done.includes(name) ? '✓' : name === pack[5] ? '⚠' : '…'}　</span>{name}</div>)}</div>
      <div className="sy-transfer__choices"><button onClick={() => ctx.act(skipUnreadableBackup(ctx))}>跳过此文件继续</button><button onClick={() => ctx.act(startCopy(ctx, 'backup', targets.filter(name => !done.includes(name)), false, false, true))}>重试</button><button onClick={() => ctx.act(stopCopy(ctx))}>停止</button></div></> : <><h3>{kind === 'backup' ? '正在备份文件' : '正在复制文件'}</h3><p>{done.length} / {targets.length} 个项目</p><div className="sy-transfer__bar" role="progressbar" aria-valuenow={done.length} aria-valuemax={targets.length}><i style={{ width: `${Math.round((done.length / Math.max(1, targets.length)) * 100)}%` }}/></div>
      {kind && <div className="sy-transfer__paths"><span>{copyNames[kind][0]}</span><b>›</b><span>{copyNames[kind][1]}</span></div>}
      <ul>{targets.map(name => <li key={name} className={done.includes(name) ? 'is-done' : ''}>{done.includes(name) ? '✓ ' : '◷ '}{name}</li>)}</ul><button onClick={() => setConfirm(true)}>取消复制</button></>}
    {confirm && <div className="sy-sync__shade"><section className="sy-sync__dialog" role="dialog" aria-modal="true" aria-label="停止复制？"><h3>停止复制？</h3><p>已完成的项目不会撤销。尚未完成的项目不会复制。</p><button onClick={() => { ctx.act(stopCopy(ctx)); setConfirm(false); }}>停止复制</button><button onClick={() => setConfirm(false)}>继续复制</button></section></div>}
  </App>;
}

export function PhotoDetails({ ctx, local = false }: { ctx: Context; local?: boolean }) {
  const name = ctx.str(local ? 'c6.localPreview' : 'c6.preview');
  const readFault = !local && ctx.has('c6.readFault');
  const photo = name === sunset ? 'sunset' : name === parents ? 'family' : name === firstCopy && ctx.has('c6.oldFaded') ? 'faded' : 'night';
  const photoDetails = name === sunset ? '拍摄于 2026-06-08 19:42　手机原图' : name === parents ? '拍摄于 2026-06-06　手机原图' : name === rescueName ? copyNames.rescue[1] + '　·　2011-05-14 22:16' : name === nightName ? '拍摄于 2011-05-14 22:16　社团夜拍原图' : '照片待整理_旧副本';
  return <App title={name || nightName} cls="sy-photo"><header className="sy-appbar"><div><b>▣</b><span>{name}</span></div><button onClick={() => ctx.close(local ? 'sync.photo' : 'sync.diskPhoto')}>关闭</button></header>
    <div className={`sy-photo__surface ${readFault ? 'is-read-fault' : ''}`}><Photo id={photo} className="sy-photo__image" alt={name}/><div>{photoDetails}</div></div>
  </App>;
}

export function TextDocument({ ctx, id }: { ctx: Context; id: string }) {
  const [draft, setDraft] = useState(ctx.str('c7.memoDraft', '只放个人文件，不放公司材料。旧资料暂存在 C 盘 OneDrive 的个人暂存。\n准备归档里的晚霞已手动复制到 E 盘“收到的照片”，拍摄时间是昨天 19:42。\n先停个人暂存同步，核完再弹盘。'));
  const work = id==='sync.storeNote';
  const file = work ? storeNote : id === 'sync.index' ? indexName : id === 'sync.response' ? responseName : memoName;
  const body = work ? storeText : id === 'sync.index' ? indexText : id === 'sync.response' ? response : id === 'sync.memo' ? memoContent(ctx) : draft;
  const editable = id === 'sync.newMemo';
  const selectable = work ? storeAnswer : id === 'sync.index' ? line : id === 'sync.memo' ? ctx.has('c7.followup') ? qingLine : '拍摄时间是昨天 19:42' : id === 'sync.response' ? '我想再看一眼' : '';
  const area = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const el = area.current;
    const start = body.indexOf(selectable);
    if (el && selectable && start >= 0) { el.focus(); el.setSelectionRange(start, start + selectable.length); }
  }, [body,selectable]);
  const copy = () => {
    const el = area.current;
    if (!el) return;
    const text = body.slice(el.selectionStart,el.selectionEnd);
    if (!text) return;
    ctx.act(copyText(ctx, text, file)); setCopied(true);
  };
  const save = () => {
    if (!draft.trim() || !diskCanRead(ctx)) return;
    ctx.act({ volume: { files: [...new Set([...ctx.state.volume.files, '收到的照片\\' + memoName])] }, set: { 'c7.memo': draft, 'c7.memoAt':storyStamp(ctx.state),'c7.memoDraft': null, 'c7.memoDeleted': false },
      log: 'c7.memo.save', detail: memoName, target: memoName, close: id, sound: 'click' });
  };
  return <App title={file} cls="sy-document"><header className="sy-appbar"><div><b>▤</b><span>{file} — {work?'本机文档':drive(ctx)}</span></div><button aria-label={`关闭 ${file}`} onClick={() => ctx.act({ close: id })}>×</button></header>
    <textarea ref={area} aria-label={editable ? '同步核对正文' : `${file} 文本`} value={body} readOnly={!editable} onSelect={() => setCopied(false)} onKeyDown={e=>{if (!editable && (e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='c') { e.preventDefault(); copy(); }}} onChange={e => { setDraft(e.target.value); ctx.act({ set: { 'c7.memoDraft': e.target.value } }); }}/>
    <footer><span role="status">{editable ? '未保存' : copied ? '已复制所选文字' : '只读文件'}　　UTF-8</span><div>{editable ? <><button onClick={save} disabled={!mounted(ctx) || !draft.trim()}>保存</button><button onClick={() => ctx.act({ set: { 'c7.memoDraft': null }, close: id })}>取消</button></> : <><button onClick={copy} disabled={!selectable}>复制所选文字</button><button onClick={() => ctx.act({ close: id })}>关闭</button></>}</div></footer>
  </App>;
}

export function FormatWindow({ ctx }: { ctx: Context }) {
  const format = ctx.has('c7.formatRunning');
  const percent = ctx.num('c7.percent');
  const prompt = ctx.str('c7.formatPrompt');
  const backup = ctx.list('c7.backup');
  const selection = ctx.list('c7.backupSelection');
  return <App title={`格式化 ${drive(ctx)}`} cls="sy-format"><header className="sy-appbar"><div><b>▤</b><span>{format ? '正在格式化 ' : '格式化 '} {drive(ctx)}</span></div><button onClick={() => ctx.act(cancelFormat(ctx))}>×</button></header>
    {format ? <div className="sy-format__running"><h3>正在格式化此设备</h3><p>{percent}%　{ctx.has('c7.format99') ? '它正被你自己使用。' : '正在检查文件系统。'}</p><progress max="100" value={percent}/>{ctx.has('c7.fragment') && <div className="sy-format__fragment">它正被你自己使用。<br/>我不是坏文件。<br/>不要把我清掉。我还没有回去。</div>}<button onClick={() => ctx.act(cancelFormat(ctx))}>取消</button></div> : <>
      <div className="sy-format__drive"><b>驱动器</b><span>{drive(ctx)}</span></div><div className="sy-format__drive"><b>容量</b><span>74.5 GB</span></div><div className="sy-format__drive"><b>文件系统</b><select aria-label="文件系统"><option>NTFS</option><option>exFAT</option></select></div><div className="sy-format__drive"><b>分配单元大小</b><select aria-label="分配单元大小"><option>默认分配大小</option></select></div><label className="sy-format__quick"><input type="checkbox" defaultChecked/>快速格式化</label>
      <section className="sy-format__backup"><b>备份状态</b><p>{backup.length} 个文件已复制到 D:\照片备份_20260609。</p><div>{pack.map(name => <label key={name}><input type="checkbox" checked={selection.includes(name)} disabled={backup.includes(name)} onChange={e => ctx.act({ set: { 'c7.backupSelection': e.target.checked ? [...selection, name] : selection.filter(x => x !== name) } })}/>{name}　{backup.includes(name) ? '已复制' : ''}</label>)}</div><button onClick={() => ctx.act(startCopy(ctx, 'backup', selection))} disabled={!mounted(ctx) || !selection.length}>复制选中项目到 D 盘</button><button onClick={() => ctx.act({ set: { 'c7.backupSelection': pack.filter(name => !backup.includes(name)) } })} disabled={!mounted(ctx)}>选择尚未备份的项目</button></section>
      {ctx.has('c7.aborted') && <p className="sy-format__safe">格式化未完成。{ctx.has('c7.format99') ? '无法读取此卷。Windows 更新等待重新启动。' : '操作已取消。'}</p>}
      <div className="sy-format__actions"><button onClick={() => ctx.act(submitFormat(ctx))} disabled={!mounted(ctx) || ctx.has('c7.format99')}>开始</button><button onClick={() => ctx.act({ close: 'sync.format' })}>取消</button></div>
      {prompt === 'erase' && <div className="sy-sync__shade"><section className="sy-sync__dialog" role="dialog" aria-modal="true" aria-label="确认清除磁盘"><h3>格式化将清除此设备上的所有数据。</h3><p>设备：{drive(ctx)}　卷标：{ctx.state.volume.label}</p><p>尚未执行。确认格式化？</p><button onClick={() => ctx.act({ set: { 'c7.formatPrompt': '' } })}>返回备份</button><button onClick={() => ctx.act(submitFormat(ctx))}>确定</button><button onClick={() => ctx.act({ set: { 'c7.formatPrompt': '' } })}>取消</button></section></div>}
      {prompt === 'backup' && <div className="sy-sync__shade"><section className="sy-sync__dialog" role="dialog" aria-modal="true" aria-label="仍继续清除原盘"><h3>仍继续清除原盘？</h3><p>尚未备份：{pack.filter(name => !backup.includes(name)).join('、')}</p><button onClick={() => ctx.act({ set: { 'c7.formatPrompt': '' } })}>返回检查清单</button><button onClick={() => ctx.act({ set: { 'c7.formatPrompt': 'erase' } })}>再看一次格式化确认</button><button onClick={() => ctx.act(submitFormat(ctx, true))}>我知道仍有文件未备份</button><button onClick={() => ctx.act({ set: { 'c7.formatPrompt': '' } })}>取消</button></section></div>}
    </>}
  </App>;
}

export function UpdateWindow({ ctx }: { ctx: Context }) {
  const ready = maintenanceReady(ctx);
  const dialog = ctx.has('c7.restartDialog');
  return <App title="Windows Update" cls="sy-update"><header className="sy-appbar"><div><b>⚙</b><span>设置　›　更新和安全　›　Windows 更新</span></div><button onClick={() => ctx.act({ close: 'sync.update' })}>×</button></header>
    <nav><span>Windows 更新</span><span>传递优化</span><span>Windows 安全中心</span><span>备份</span></nav><main><h2>Windows Update</h2><div className="sy-update__card"><b>{ready ? 'Windows 11，等待重新启动' : '正在检查更新'}</b><p>{!mounted(ctx) ? `请重新连接仍在使用的外部设备 ${drive(ctx)}。` : '已下载更新。请先保存工作，再重新启动电脑。'}</p><button disabled={!ready || !mounted(ctx)} onClick={() => ctx.act(restart(ctx))}>重新启动以继续</button></div><div className="sy-update__actions"><button onClick={() => ctx.act({ close: 'sync.update' })}>返回桌面</button><button onClick={() => ctx.power()}>关机</button></div></main>
    {dialog && <div className="sy-sync__shade"><section className="sy-sync__dialog" role="dialog" aria-modal="true" aria-label="Windows 11 更新"><h3>重新启动以继续</h3><p>安装 Windows 11 期间，电脑会重启几次。</p><p>{mounted(ctx) ? `正在使用 ${drive(ctx)} 上的临时空间。请勿断开设备。` : '来源介质未连接，请重新连接。'}</p><button onClick={() => ctx.act({ set: { 'c7.restartDialog': false }, close: 'sync.update' })}>返回桌面</button><button onClick={() => ctx.act(restart(ctx))} disabled={!mounted(ctx)}>保存并继续重启</button><button onClick={() => ctx.power()}>现在关机</button></section></div>}
  </App>;
}

export function ErrorWindow({ ctx, busy = false }: { ctx: Context; busy?: boolean }) {
  const files: Record<string,string> = { 'sync.index':indexName, 'sync.response':responseName, 'sync.memo':memoName, 'sync.newMemo':memoName, 'sync.diskPhoto':ctx.str('c6.preview') };
  const open = Object.keys(files).filter(ctx.isOpen);
  const eject = device(ctx,false);
  const blocked = busy && eject.open === 'sync.busy';
  const close = () => ctx.act({ close:busy ? 'sync.busy' : 'sync.error', set:{ 'c7.safePrompt':false, 'c6.error':'' } });
  const message = !busy ? ctx.str('c6.error') : !mounted(ctx) ? '请插入磁盘。' : blocked ? '此设备正在使用。' : `弹出“${drive(ctx)}”？`;
  return <App title="设备状态" cls="sy-status"><main><h3>{message}</h3>
    {blocked && <p>{open.length ? `仍打开的文件：${open.map(id=>files[id]).join('、')}` : '有程序正在写入此设备。'}</p>}
    {blocked && open.map(id=><button key={id} onClick={()=>ctx.close(id)}>关闭 {files[id]}</button>)}
  </main><footer>{busy && mounted(ctx) && <button disabled={blocked} onClick={()=>ctx.act({...eject, set:{...eject.set,'c7.safePrompt':false}})}>弹出</button>}
    <button onClick={close}>{busy ? '取消' : '关闭'}</button></footer></App>;
}

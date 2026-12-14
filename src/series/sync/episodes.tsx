import type { ReactNode } from 'react';
import type { AppSpec, Context, Desktop, Episode, StoryState } from '../core/types';
import { Photo } from '../photos/Photo';
import { ChatRoom, Calendar, DailyLife, FilePicker } from './LifeApps';
import { Workbook } from './Workbook';
import { ClipboardCenter, ErrorWindow, ExplorerView, FormatWindow, OneDrive, PhoneLink, PhotoDetails, TextDocument, TransferWindow, UpdateWindow } from './StorageApps';
import { cancelProjection, device, network, storeNote } from './channels';
import { distinct, drive, indexName, nightName, stopCopy, sunset } from './transfer';
import { bookDirty, bookFor, bookKey } from './book';
import { cancelFormat } from './maintenance';

function app(id: string, title: string, icon: AppSpec['icon'], render: () => ReactNode,
  box: AppSpec['box'], hidden = false): AppSpec {
  return { id, title, icon, render, box, ...(hidden ? { hidden: true } : {}) };
}

function DiskCompare({ ctx }: { ctx: Context }) {
  const local = ctx.has('c6.oldLocal');
  const connected = ctx.state.volume.connected;
  const locate = () => ctx.act({open:'sync.explorer',set:{'c6.explorerPlace':'drive'},log:'file.locate',target:nightName,detail:'打开社团夜拍所在的照片盘'});
  return <section className="sy-sync sy-compare" aria-label="并排核对照片">
    <header className="sy-appbar"><div><b>▣</b><span>并排核对　{nightName}</span></div><button type="button" onClick={connected ? locate : ctx.connectDrive}>{connected ? '打开所在文件夹' : '接入照片盘'}</button><button onClick={() => ctx.act({ close: 'sync.diskCompare' })}>×</button></header>
    <div className="sy-compare__pair"><figure><figcaption>原位置　{ctx.state.volume.label} (E:)　·　2011-05-14 22:16</figcaption>{ctx.state.volume.connected ? <Photo id="night" alt="E 盘上的社团夜拍原图"/> : <div className="sy-compare__empty">原位置未接入，没有读取源照片</div>}<small>{ctx.state.volume.connected ? '可从原位置读取' : '原位置未连接'}</small></figure>
      <figure><figcaption>照片待整理_旧副本　·　{local ? ctx.str('c6.oldCreated', '2022-09-16').slice(0, 10) : '尚未复制'}</figcaption>{local ? <Photo id={ctx.has('c6.oldFaded') ? 'faded' : 'night'} alt="本机保存的社团夜拍副本"/> : <div className="sy-compare__empty">还没有本机副本</div>}<small>{local ? '本机副本仍可查看，可在微信里发给老邵。' : '可以从 E 盘复制一张今天的，或从日历看下一项。'}</small></figure></div>
    <footer>2011 年 5 月　·　社团夜拍　　　原图 2.8 MB　　{local && '副本 2.8 MB'}</footer>
  </section>;
}

function ResignDraft({ ctx }: { ctx: Context }) {
  return <section className="sy-sync sy-document"><header className="sy-appbar"><div><b>▤</b><span>辞职信_草稿.docx　—　C:\Users\陈默\Documents</span></div><button onClick={() => ctx.act({ close: 'sync.resign' })}>×</button></header>
    <article className="sy-resign"><h2>辞职信（草稿）</h2><p>孙姐：</p><p>家里的事情还没有处理妥当，工作交接我想先列清楚。</p><p>日期和去向都没想好。先留在草稿里。</p><small>上次修改：2024-10-19　·　尚未发送</small></article></section>;
}

function appList(ctx: Context): AppSpec[] {
  const unread = ['wx.sun', 'wx.qing', 'wx.mom'].reduce((sum, thread) => sum + (ctx.state.threads[thread]?.unread ?? 0), 0);
  return [
    { ...app('sync.workbook', '工作簿', 'table', () => <Workbook ctx={ctx}/>, { width: 960, height: 625 }), onClose: () => {
      const book = bookFor(ctx);
      if (!bookDirty(ctx, book)) return;
      ctx.act({ open: 'sync.workbook', set: { [bookKey(book) + '.prompt']: true } }); return false;
    } },
    { ...app('sync.chat', '微信', 'wechat', () => <ChatRoom ctx={ctx}/>, { width: 820, height: 570 }), unread, onClose: () => {
      if (ctx.str('c7.paste')) ctx.act(cancelProjection(ctx, '微信窗口已关闭'));
    } },
    app('sync.calendar', '日历', 'clock', () => <Calendar ctx={ctx}/>, { width: 660, height: 520 }),
    app('sync.life', '生活文件', 'folder', () => <DailyLife ctx={ctx}/>, { width: 940, height: 625 }),
    { ...app('sync.explorer', '文件资源管理器', 'computer', () => <ExplorerView ctx={ctx}/>, { width: 950, height: 610 }), onClose: () => ctx.act({set:{'c6.explorerPlace':null}}) },
    app('sync.onedrive', 'OneDrive - 个人', 'cloud', () => <OneDrive ctx={ctx}/>, { width: 980, height: 625 }),
    { ...app('sync.clip', '剪贴板历史记录', 'file', () => <ClipboardCenter ctx={ctx}/>, { width: 650, height: 510 }), onClose: () => {
      if (ctx.has('c6.askPending')) ctx.act({ cancel:['c6.ask'],set:{'c6.askPending':false} });
    } },
    app('sync.phone', '手机连接', 'phone', () => <PhoneLink ctx={ctx}/>, { width: 600, height: 440 }),
    { ...app('sync.transfer', '复制文件', 'file', () => <TransferWindow ctx={ctx}/>, { width: 610, height: 500 }, true), onClose: () => {
      ctx.act(stopCopy(ctx)); return false;
    } },
    app('sync.error', '无法完成操作', 'drive', () => <ErrorWindow ctx={ctx}/>, { width: 520, height: 330 }, true),
    { ...app('sync.busy', ctx.has('c7.safePrompt') ? '安全删除硬件' : '设备正在使用', 'drive', () => <ErrorWindow ctx={ctx} busy/>, { width: 520, height: 330 }, true), onClose: () => { ctx.act({set:{'c7.safePrompt':false}}); } },
    { ...app('sync.format', `格式化 ${drive(ctx)}`, 'drive', () => <FormatWindow ctx={ctx}/>, { width: 720, height: 570 }, true), onClose: () => {
      ctx.act(cancelFormat(ctx)); return false;
    } },
    app('sync.update', 'Windows Update', 'update', () => <UpdateWindow ctx={ctx}/>, { width: 735, height: 540 }, true),
    app('sync.index', indexName, 'file', () => <TextDocument ctx={ctx} id="sync.index"/>, { width: 700, height: 470 }, true),
    ...(ctx.state.chapter===7?[app('sync.storeNote',storeNote,'note',()=> <TextDocument ctx={ctx} id="sync.storeNote"/>,{width:660,height:410},true)]:[]),
    app('sync.response', '先别关.txt', 'file', () => <TextDocument ctx={ctx} id="sync.response"/>, { width: 700, height: 470 }, true),
    app('sync.memo', '同步核对.txt', 'file', () => <TextDocument ctx={ctx} id="sync.memo"/>, { width: 720, height: 520 }, true),
    app('sync.newMemo', '新建同步核对.txt', 'file', () => <TextDocument ctx={ctx} id="sync.newMemo"/>, { width: 720, height: 520 }, true),
    { ...app('sync.diskPhoto', '照片查看器', 'photos', () => <PhotoDetails ctx={ctx}/>, { width: 830, height: 610 }, true), onClose: () => {
      ctx.act({cancel:['c6.preview.end'],set:{'c6.readFault':false}});
    } },
    app('sync.photo', '照片查看器', 'photos', () => <PhotoDetails ctx={ctx} local/>, { width: 830, height: 610 }, true),
    app('sync.diskCompare', '并排核对照片', 'photos', () => <DiskCompare ctx={ctx}/>, { width: 980, height: 650 }, true),
    app('sync.filePicker', '选择要发送的文件', 'folder', () => <FilePicker ctx={ctx}/>, { width: 700, height: 500 }, true),
    app('sync.resign', '辞职信_草稿.docx', 'file', () => <ResignDraft ctx={ctx}/>, { width: 680, height: 490 }, true),
  ];
}

function desktop(ctx: Context): Desktop {
  const reboot = ctx.state.chapter === 7 && ctx.has('c7.reboot');
  return {
    apps: appList(ctx),
    locked: reboot,
    overlay: <><link rel="stylesheet" href="/assets/series/sync/sync.css" precedence="sync"/>{reboot && <section className="sy-reboot" role="status">
      <i/><p>{ctx.has('c7.lock') ? '正在重新启动' : `正在进行更新　${ctx.num('c7.upgradePercent')}%`}</p>
      {!ctx.has('c7.lock') && <small>请保持计算机开启。</small>}
    </section>}</>,
    onNetwork: online => { ctx.act(network(ctx, online)); return false; },
    onDrive: connected => { ctx.act(device(ctx, connected)); return false; },
  };
}

export const chapter6: Episode = {
  chapter: 6,
  title: '留在原处的脸',
  era: 'win10',
  at: '2022-09-16T15:20:00+08:00',
  intro: '九月的签收单、改了几回的菜谱，还有一张放了十一年的底片。',
  start: (state: StoryState) => ({
    set: {
      'c6.phase': 'work22', 'c6.chat': 'wx.sun', 'c6.syncPaused': false, 'c6.syncExcluded': false,
      'c6.clipSync': false, 'c6.history': false, 'c6.phone': false, 'c6.staged': false,
      'c6.stagedFiles': [], 'c6.localFiles': [], 'c6.cloudFiles': [], 'c6.pinned': [], 'c6.freeAfter': [],
      'c6.archived': [], 'c6.fileClip': [], 'c6.clipHistory': [], 'c6.clipText': '', 'c6.clipSource': '',
      'c6.yearAsked': false, 'c6.yearKnown': false, 'c6.response': false, 'c6.parentsWritten': false,
      'c6.oldLocal': false, 'c6.oldFaded': false, 'c6.chairDeleted': false, 'c6.done': [], 'c6.toCopy': [],
    },
    volume: { files: distinct(...state.volume.files, `资料\\${indexName}`, `大学\\社团\\2011.05\\${nightName}`) },
    open: 'sync.workbook',
    message: { thread: 'wx.sun', from: '孙姐', id: 'c6.open.sun', text: '今天下午把签收数量改好，运费单我刚转你。别用上午那份。' },
    log: 'chapter.enter', detail: '打开 2022 年的工作表；旧照片盘尚未接入。', target: 'sync.workbook',
  }),
  desktop: ctx => ({
    ...desktop(ctx),
    notification: ctx.str('c6.phase')==='work22' && ctx.has('c6.book.review.delivered') && !ctx.has('c6.calendarRead') && !ctx.isOpen('sync.calendar') ? {
      id:'c6.afterWork',title:'日历　星期五',text:'下班后，家里的电脑　·　买纸巾，整理老邵要的照片',app:'sync.calendar',
      onDismiss:()=>ctx.act({set:{'c6.calendarRead':true}}),
    } : undefined,
    onPower: () => {
      if (ctx.str('c6.phase') !== 'june26' || !ctx.has('c6.yearAsked') || !ctx.has('c6.yearKnown') || !ctx.list('c6.archived').includes(sunset)) return;
      ctx.act({ complete: true, set: { 'c6.online': ctx.state.online }, log: 'chapter.complete', detail: '结束本次资料整理', sound: 'shutdown' });
      return false;
    },
  }),
};

export const chapter7: Episode = {
  chapter: 7,
  title: '正在被你自己使用',
  era: 'win10',
  at: '2026-06-09T15:20:00+08:00',
  intro: '孙姐说合计比报价多了三十六。昨晚的移动硬盘还搁在手边。',
  start: () => ({
    set: {
      'c6.syncPaused': false, 'c6.syncExcluded': false, 'c6.resign': true, 'c6.readFault': false,
      'c7.chat': 'wx.sun', 'c7.signedOut': false, 'c7.followup': false, 'c7.paste': '', 'c7.qingTold':false,'c6.explorerPlace':null,
      'c7.attempted': [], 'c7.sentTo': [], 'c7.recalled': [], 'c7.backup': [], 'c7.backupSelection': [],
      'c7.bin': [], 'c7.deletedLocal': [], 'c7.copiedFiles': [], 'c7.resignDeleted': false,
      'c7.isolated': false, 'c7.remounted': false, 'c7.rescued': false, 'c7.memoDraft': null,
      'c7.memoDeleted': false, 'c7.parentsOpened': false, 'c7.formatPrompt': '', 'c7.formatRunning': false,
      'c7.format99': false, 'c7.maintenance': false, 'c7.aborted': false, 'c7.percent': 0,
      'c7.fragment': false, 'c7.restartDialog': false, 'c7.reboot': false, 'c7.upgradePercent': 0,
    },
    open: ['sync.workbook', 'sync.chat'],
    message: { thread: 'wx.sun', from: '孙姐', id: 'c7.open.sun', text: '下午复盘前把今天这份数量核对版发我，上午那份先别转。' },
    log: 'chapter.enter', detail: '打开 2026 年的工作簿与微信；旧设备可由玩家接入。', target: 'sync.workbook',
  }),
  desktop:ctx=>({...desktop(ctx),
    notification:ctx.has('c7.book.cost.delivered') && !ctx.has('c7.checkedNote') && !ctx.isOpen('sync.calendar') && !ctx.has('c7.reboot') && !ctx.list('c7.attempted').length ? {
      id:'c7.personal',title:'日历　个人备忘',text:ctx.has('c6.responseDeleted')?'照片盘　·　再存一份文本，看看还会不会多出字':'昨晚的照片盘　·　收到的照片里多了一份文本',app:'sync.calendar',onDismiss:()=>ctx.act({set:{'c7.checkedNote':true}}),
    }:undefined,
  }),
};

export const episodes: Episode[] = [chapter6, chapter7];

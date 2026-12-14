import type { AppSpec, Context, Desktop, Episode, StoryState } from '../core/types';
import { buildRecoveryStartFacts } from './model';
import { StorageCleanup } from './StorageCleanup';
import { WindowsOldFolder } from './WindowsOldFolder';
import { EventViewer } from './EventViewer';
import { EvidenceCheck } from './EvidenceCheck';
import { RecoverySession } from './RecoverySession';
import { EndingConfirmation } from './EndingConfirmation';
import { OriginalTransfer } from './OriginalTransfer';
import { RecycleBin } from './RecycleBin';
import { decisionReady, sessionPath } from './session';
import { Win11Chat } from './Win11Chat';
import { Win11Daily } from './Win11Daily';
import { PhotoStudio } from './PhotoStudio';
import { DiskStatus } from './DiskStatus';
import { cameraInvitation, originalOffer, reconnected } from './messages';

function desktopApps(ctx: Context, chapter: 8 | 9, shutdown:()=>void): AppSpec[] {
  const document = chapter===9 ? sessionPath(ctx.state) : undefined;
  const apps: AppSpec[] = [
    {
      id: 'recycle-bin', title: '回收站', icon: 'bin', box: { width: 700, height: 500 },
      render: () => <RecycleBin ctx={ctx} chapter={chapter} />,
    },
    {
      id: 'storage-cleanup', title: '设置 - 存储', icon: 'settings', box: { width: 860, height: 600 },
      onOpen:()=>ctx.act({set:{'c8.storage.notified':true}}),
      render: () => <StorageCleanup ctx={ctx} chapter={chapter} />,
    },
    {
      id: 'old-recovery', title: 'Windows.old - 文件资源管理器', icon: 'folder', box: { width: 900, height: 600 },
      label:'Windows.old', hidden:!!ctx.state.ending,
      render: () => <WindowsOldFolder ctx={ctx} chapter={chapter} onEvening={shutdown} onOpenSession={chapter === 9 ? () => ctx.open('recovery-session') : undefined} />,
    },
    {
      id: 'recovery-log', title: '事件查看器', icon: 'table', box: { width: 860, height: 590 },
      render: () => <EventViewer ctx={ctx} chapter={chapter} />,
    },
    {
      id: 'disk-status', title: '磁盘管理', icon: 'drive', box: { width: 760, height: 520 },
      render: () => <DiskStatus ctx={ctx} chapter={chapter} />,
    },
    {
      id: 'workbook', title: chapter === 8 ? '工作簿与日常便笺' : '日常文件', icon: 'file', box: { width: 900, height: 620 },
      render: () => <Win11Daily ctx={ctx} chapter={chapter} />,
    },
    {
      id: 'photo-studio', title: '照片 - 本机相册', icon: 'photos', box: { width: 1000, height: 710 },
      render: () => <PhotoStudio ctx={ctx} />,
      onClose:()=>{
        if(ctx.has('c8.photo.draft')){ctx.act({focus:'photo-studio',set:{'c8.photo.closePrompt':true}});return false;}
      },
    },
    {
      id: 'win11-chat', title: '微信', icon: 'wechat', box: { width: 980, height: 650 },
      unread:['wx.sun','wx.qing','wx.mom'].reduce((n,key)=>n+(ctx.state.threads[key]?.unread??0),0),
      render: () => <Win11Chat ctx={ctx} chapter={chapter} />,
    },
  ];
  if (chapter === 9) {
    apps.push(
      {
        id: 'original-transfer', title: '文件传输 - 方晴', icon: 'wechat', box: { width: 800, height: 500 },
        render: () => <OriginalTransfer ctx={ctx} />,
      },
      {
        id: 'evidence-check', title: '照片 - DSC_0518.JPG', hidden:!ctx.has('c9.originalAvailable'), icon: 'photos', box: { width: 1110, height: 726 },
        render: () => <EvidenceCheck ctx={ctx} />,
      },
      {
        id: 'recovery-session', title: '记事本 - 会话文本', icon: 'note', box: { width: 840, height: 590 },
        label:document?.split('\\').at(-1) ?? '新建文本文档',hidden:!!ctx.state.ending,
        render: () => <RecoverySession ctx={ctx} />,
        onClose:()=>{
          if(ctx.str('c9.session.draft')!==ctx.str('c9.session.loadedText')){ctx.act({focus:'recovery-session',set:{'c9.session.closePrompt':true}});return false;}
        },
        onOpen: () => {
          if(ctx.state.ending) return false;
          if(document)ctx.act({ set: { 'c9.session.fileOpened': true }, log: 'c9.session.file-opened', detail: '打开会话文本。', target: document });
        },
      },
      {
        id: 'ending-confirm', title: '用户状态', icon: 'person', hidden:true,fixed:true, box: { width: 490, height: 248 },
        render: () => <EndingConfirmation ctx={ctx} />,
        onOpen:()=>{if(!decisionReady(ctx.state))return false;},
        onClose:()=>ctx.act({set:{'c9.confirming':null}}),
      },
    );
  }
  return apps.filter(app=>!ctx.state.ending || !['ending-confirm','old-recovery','recovery-session'].includes(app.id));
}

function desktop(ctx: Context, chapter: 8 | 9): Desktop {
  const unread=['wx.qing','wx.sun','wx.mom'].find(id=>ctx.state.threads[id]?.unread);
  const last=unread && ctx.state.threads[unread].messages.at(-1);
  const low=chapter===8 && !ctx.has('c8.storage.notified') && !ctx.focused;
  const evening=ctx.has('c8.contentCheckRequested') || ctx.has('c8.cameraFound');
  const shutdown=()=>{
    if(ctx.isOpen('photo-studio') && ctx.has('c8.photo.draft')){ctx.close('photo-studio');return false as const;}
    if(ctx.isOpen('recovery-session') && ctx.str('c9.session.draft')!==ctx.str('c9.session.loadedText')){ctx.close('recovery-session');return false as const;}
    if(chapter===9 ? !ctx.state.ending : !evening)return;
    ctx.act({complete:true,sound:'shutdown',set:{'c8.online':ctx.state.online}});return false as const;
  };
  return {
    apps: desktopApps(ctx, chapter, shutdown),
    interlude:chapter===8 && evening ? {title:'结束下午的工作',text:'关机后，傍晚再回来。',onContinue:shutdown}:undefined,
    notification:low ? {id:'c8.storage',title:'存储空间不足',text:'本地磁盘 (C:) 上的可用空间不足。选择此处管理存储。',app:'storage-cleanup',onDismiss:()=>ctx.act({set:{'c8.storage.notified':true}})} : last && !ctx.isOpen('win11-chat') && !ctx.has('c7.signedOut')?{id:last.id,title:last.from,text:last.text,app:'win11-chat'}:undefined,
    onDrive:()=>{ctx.open('disk-status');return false;},
    onNetwork:online=>{ctx.act(reconnected(ctx,online));return false;},
    onPower: shutdown,
  };
}

export const chapter8: Episode = {
  chapter: 8,
  title: '旧版本占用 42.8 GB',
  era: 'win11',
  at: '2026-06-09T16:30:00+08:00',
  intro: 'C 盘空间不足。旧外接盘已无介质，Windows.old 保留了本次系统迁移留下的内容。',
  start: (state: StoryState) => ({
    set: buildRecoveryStartFacts(state),
    online: state.facts['c7.online']!==false,
    message:state.facts['c7.online']!==false && !state.facts['c7.signedOut']?[
      {thread:'wx.sun',from:'孙姐',id:'c8.sun.open',text:'采购那边手机上看表总是串行。更新完还能开吗？就刚才那版，不用改，帮我导个小的 PDF。'},
      ...(state.threads['wx.qing']?.messages.some(m=>m.from==='方晴' && m.text==='先拔了吧。我给你打个电话。') ? [
        {thread:'wx.qing',from:'方晴',id:'c8.qing.call',text:'刚才电话里你问了我好几遍听不听得见。我一直听得见。'},
      ]:[]),
    ]:undefined,
    schedule:state.facts['c7.online']!==false && !state.facts['c7.signedOut']?[cameraInvitation]:[],
    log: 'c8.recovery.session',
    detail: '系统维护期间发现 Windows.old 保留内容；正文尚未核查。',
    target: 'C:\\Windows.old\\Users\\陈默\\Documents',
    actor: 'system',
  }),
  desktop: (ctx: Context) => desktop(ctx, 8),
};

export const chapter9: Episode = {
  chapter: 9,
  title: '原始用户',
  era: 'win11',
  at: '2026-06-09T18:10:00+08:00',
  intro: '傍晚。方晴找到了那张旧相机的 SD 卡。',
  start: (state) => ({
    online:state.facts['c8.online']!==false,
    set: {
      'c9.originalOfferReceived': state.facts['c8.online']!==false && !state.facts['c7.signedOut'],
      'c9.originalReceived': false,
      'c9.originalAvailable': false,
      'c9.confirming': null,
      'c9.originalOpened': false,
      'c9.reflectionSeen': false,
      'c9.questionRead': false,
      'c9.memoryRead': false,
      'c9.identitySaved': false,
      'c9.returnRead': false,
      'c9.photo.exposure': 0,
    },
    log: 'c9.session.start',
    detail: '当前用户登录。',
    target: 'Win11',
    actor: 'system',
    message:state.facts['c8.online']!==false && !state.facts['c7.signedOut'] ? originalOffer : undefined,
  }),
  desktop: (ctx: Context) => desktop(ctx, 9),
};

export const episodes: Episode[] = [chapter8, chapter9];

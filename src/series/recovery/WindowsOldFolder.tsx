import { useState } from 'react';
import type { Context, Entry, Facts } from '../core/types';
import { Folder, type FolderEntry } from '../ui/Folder';
import { Photo } from '../photos/Photo';
import { ACTOR_LABELS, RECOVERY_FILES, WINDOWS_OLD_DOCS, WINDOWS_OLD_ROOT, canReadRecoveryFile, displayEvent, displayTime, eventTarget, formatEventDetail, parseEventSnapshot, recordPlayerAction, recoverySnapshotText } from './model';
import { decisionReady, externalReply, removeSession } from './session';
import './recovery.css';

const paths = {
  root:WINDOWS_OLD_ROOT, users:`${WINDOWS_OLD_ROOT}\\Users`, chenmo:`${WINDOWS_OLD_ROOT}\\Users\\陈默`, documents:WINDOWS_OLD_DOCS,
  windows:`${WINDOWS_OLD_ROOT}\\Windows`, programs:`${WINDOWS_OLD_ROOT}\\Program Files`, inbox:`${WINDOWS_OLD_DOCS}\\本次传入`,
};
type Directory = keyof typeof paths;
const parent:Partial<Record<Directory,Directory>> = { users:'root', chenmo:'users', documents:'chenmo', windows:'root', programs:'root', inbox:'documents' };
const folders:Partial<Record<Directory,Directory[]>> = {root:['windows','programs','users'],users:['chenmo'],chenmo:['documents']};
const propertyNames:Record<string,string> = {'draft.created':'新建草稿','draft.removed':'删除草稿内容','draft.inserted':'输入字符','draft.unsent':'未发送','draft.interrupted':'输入中断','c7.paste.append':'追加草稿','c7.paste.sent':'会话写入','c7.paste.canceled':'取消发送'};
const label=(entry:Entry)=>propertyNames[entry.type] ?? displayEvent(entry);
const eventBody=(entry:Entry)=>formatEventDetail(entry.detail).replace(/\bCH[1-9]\s*/g,'').replace(/玩家/g,'用户');

function Archive({ctx,id,close}:{ctx:Context;id:string;close:()=>void}) {
  const [filter,setFilter]=useState(ctx.str(`c9.archive.filter.${id}`));
  const [day, setDay]=useState(ctx.str(`c9.archive.day.${id}`));
  const file=RECOVERY_FILES.find(row=>row.id===id);
  const body=recoverySnapshotText(ctx.state,id);
  const list=parseEventSnapshot(body);
  const migration=list.find(row=>row.type==='volume.migration');
  const dates=[...new Set(list.map(row=>row.at.slice(0,10)))];
  const filtered=list.filter(row=>(!day || row.at.startsWith(day)) && (!filter || [eventBody(row),label(row),eventTarget(row),ACTOR_LABELS[row.actor]].some(text=>text.toLowerCase().includes(filter.toLowerCase()))));
  const shortened=filtered.filter(entry=>entry.type!=='window.open' && entry.type!=='window.close');
  if (!file) return null;
  return <main className="sy-old sy-old-archive" data-testid="sy-old-file-content">
    <header className="sy-old-header"><div><h2>{file.name}</h2><p>{file.path}</p></div><button type="button" onClick={close}>查看源文件位置</button></header>
    {id==='handoff-table' ? <article className="sy-old-card sy-old-handoff"><h2>本周工作交接</h2><p>{body}</p><button type="button" onClick={()=>recordPlayerAction(ctx,'c8.handoff.copy','交接表.docx 已复制到工作文件夹。','C:\\Users\\陈默\\Documents\\工作\\交接表.docx',{'c8.handoff.copy':body??''})}>{ctx.has('c8.handoff.copy')?'已复制到工作目录':'复制到工作目录'}</button></article> : <>
      <section className="sy-old-card"><h2>旧系统用户目录、外接磁盘读取片段</h2><p>{migration?`${displayTime(migration.at)}　更新重启　E: 无介质，0 B　·　未完成的用户会话已转存至 ${WINDOWS_OLD_ROOT}`:`旧外接磁盘　无介质　　　　当前保留位置　${WINDOWS_OLD_ROOT}`}</p><p>以下日期来自各次文件交互的记录时间。无记录的区间不代表未发生等待。</p></section>
      <div className="sy-old-toolbar"><label>日期　<select aria-label="记录日期" value={day} onChange={e=>{setDay(e.target.value);ctx.act({set:{[`c9.archive.day.${id}`]:e.target.value}});}}><option value="">所有日期</option>{dates.map(date=><option key={date}>{date}</option>)}</select></label>
        <input type="search" aria-label="搜索记录" placeholder="查找文件、来源或文字" value={filter} onChange={e=>{setFilter(e.target.value);ctx.act({set:{[`c9.archive.filter.${id}`]:e.target.value}});}}/>
        <button type="button" onClick={()=>ctx.open('recovery-log')}>事件查看器</button>
        <button type="button" onClick={()=>ctx.open('recovery-session')}>{canReadRecoveryFile(ctx.state,'unfinished-text') || ctx.has('c9.session.filePresent')?'打开文本文档':'新建文本文档'}</button>
      </div>
      <section className="sy-old-archive-list">{shortened.map(entry=><article key={entry.seq} className="sy-old-event">
        <time>{displayTime(entry.at)}</time><div><strong>{label(entry)}</strong>　{ACTOR_LABELS[entry.actor]}　<span className="sy-old-small">{eventTarget(entry)}</span></div>
        <div className="sy-old-event-detail">{eventBody(entry)}</div>
        {entry.chapter===2 && entry.type==='draft.inserted' && entry.actor==='anomaly' && entry.detail==='没事了' && <button type="button" onClick={()=>ctx.act({set:{'c9.archive.clip':entry.detail},log:'c9.archive.copy',detail:'复制选中的会话文字。',target:file.path})}>{ctx.has('c9.archive.clip')?'已复制':'复制文字'}</button>}
      </article>)}{!shortened.length && <p className="sy-old-empty">{filter || day?'未找到匹配的记录。':'此记录不可用。'}</p>}</section>
    </>}
  </main>;
}

export function WindowsOldFolder({ctx,chapter,onOpenSession,onEvening}:{ctx:Context;chapter:8|9;onOpenSession?:()=>void;onEvening?:()=>void}) {
  const [folder,setFolder]=useState<Directory>('root');
  const [selected,select]=useState<string[]>([]);
  const [opened,view]=useState('');
  const [description,describe]=useState('');
  const deleted=ctx.list('c8.recovery.deletedFiles');
  const path=paths[folder];
  const enter=(next:Directory)=>{
    setFolder(next);select([]);describe('');view('');
    recordPlayerAction(ctx,`c${chapter}.folder.opened`,`打开目录 ${paths[next]}。`,paths[next],{'c8.recovery.lastFolder':paths[next],...(next==='documents'?{'c8.recovery.filenamesListed':true}:{})});
  };
  function openFile(id:string) {
    if (id==='session-new') {onOpenSession?.();return;}
    if (id==='family-inbox') {view(id);return;}
    if (id==='original') {ctx.open('evidence-check');return;}
    const file=RECOVERY_FILES.find(row=>row.id===id);
    if (!file || !canReadRecoveryFile(ctx.state,id))return;
    if (chapter===8 && file.protected) {
      recordPlayerAction(ctx,'c8.recovery.content-check-requested',`请求核查 ${file.name}。`,file.path,{'c8.contentCheckRequested':true,'c8.recovery.pendingFile':id});
      describe('恢复已排队。请先保存工作并关机，傍晚重新登录后可打开。');
      return;
    }
    if (id==='unfinished-text') {onOpenSession?.();return;}
    recordPlayerAction(ctx,`c${chapter}.file.opened`,`打开 ${file.name}。`,file.path,{[`c${chapter}.opened.${id}`]:true});
    view(id);
  }
  const dirs:Directory[]=folder==='documents' && ctx.has('c9.session.inbox')?['inbox']:folders[folder]??[];
  const files:FolderEntry[]=dirs.map(id=>({id,name:paths[id].split('\\').at(-1)!,icon:'folder',readonly:true,date:'2026/6/9 16:30',onOpen:()=>enter(id)}));
  if (folder==='documents') {
    for (const row of RECOVERY_FILES.filter(item=>item.path.startsWith(`${WINDOWS_OLD_DOCS}\\`) && !deleted.includes(item.id))) {
      const data=recoverySnapshotText(ctx.state,row.id);
      files.push({id:row.id,name:row.name,icon:row.name.endsWith('html')?'web':row.name.endsWith('txt')?'note':'file',description:row.source,modified:'2026/6/9 16:30',bytes:new TextEncoder().encode(data??'').length});
    }
    if(ctx.has('c9.session.filePresent'))files.push({id:'session-new',name:ctx.str('c9.session.fileName'),icon:'note',bytes:new TextEncoder().encode(ctx.str('c9.session.document')).length});
    if(ctx.has('c9.originalAvailable')&&ctx.str('c9.originalPath').startsWith(path+'\\'))files.push({id:'original',name:'DSC_0518.JPG',icon:'photos',date:'2011/5/14 22:16'});
  }
  if(folder==='inbox'&&ctx.has('c9.session.familyCopied'))files.push({id:'family-inbox',name:'春天_花市.jpg',icon:'photos'});
  const remove=(ids:string[])=>{
    const rows=files.filter(file=>ids.includes(file.id) && !file.readonly);
    if(!rows.length)return;
    const names=rows.map(file=>file.name);
    const clear=ids.includes('unfinished-text') || ids.includes('session-new');
    const set:Facts={
      'c8.recovery.deletedFiles':[...new Set([...deleted,...ids.filter(id=>RECOVERY_FILES.some(row=>row.id===id))])],
      'c7.bin':[...new Set([...ctx.list('c7.bin'),...names])],
      ...(clear?{...removeSession(),'c8.recovery.sessionTextPresent':false,'c9.session.closePrompt':false}:{}),
      ...(ids.includes('recovery-index')?{'c8.recovery.indexSnapshot':null,'c8.recovery.indexPresent':false}:{}),
      ...(ids.includes('session-2008')?{'c8.recovery.sessionSnapshot':null}:{}),
      ...(ids.includes('family-inbox')?{'c9.session.familyCopied':false}:{}),
      ...(ids.includes('original')?{'c9.originalAvailable':false,'c9.original.localDeleted':true,'c9.receivedFiles':[]}:{}),
    };
    ctx.act({set, log:`c${chapter}.file.deleted`,detail:`移入回收站：${names.join('、')}`,target:path,...(clear?{cancel:[externalReply],close:'recovery-session'}:{})});
    describe('');view('');
  };
  if(ctx.state.ending)return null;
  if(opened==='family-inbox')return <main className="sy-old"><button type="button" onClick={()=>view('')}>返回</button><div className="sy-old-photo-stage"><Photo id="family" variant="flowerMarket" alt="春天_花市.jpg"/></div></main>;
  if(opened)return <Archive ctx={ctx} id={opened} close={()=>view('')}/>;
  const up=parent[folder];
  return <Folder ctx={ctx} path={path} files={files} selected={selected} onSelectionChange={select} onOpen={openFile}
    onUp={up?()=>enter(up):undefined} onBack={up?()=>enter(up):undefined}
    onCopy={ids=>{const names=files.filter(row=>ids.includes(row.id)).map(row=>`${path}\\${row.name}`);ctx.act({set:{'c8.copiedPaths':names},log:`c${chapter}.path.copied`,detail:names.join('、'),target:path});describe(`已复制 ${names.length} 个项目`);}}
    onDeleteSelected={folder==='documents' || folder==='inbox'?remove:undefined}
    detail={description || (folder==='documents' && chapter===8?'旧用户文件　·　部分应用恢复内容待核查':folder==='windows' || folder==='programs'?'系统保护目录　·　只读':undefined)}
    tools={<>
      {chapter===8 && description.startsWith('恢复已排队') && <button type="button" onClick={onEvening}>保存好工作后关机，傍晚再登录</button>}
      {folder==='documents'&&chapter===9&&!ctx.has('c9.session.inbox')&&<button type="button" onClick={()=>ctx.act({set:{'c9.session.inbox':true},log:'c9.session.mkdir',detail:'新建文件夹：本次传入。',target:paths.inbox})}>新建“本次传入”</button>}
      {folder==='documents'&&chapter===9&&!canReadRecoveryFile(ctx.state,'unfinished-text')&&!ctx.has('c9.session.filePresent')&&<button type="button" onClick={onOpenSession}>新建文本文档</button>}
      {folder==='inbox'&&<button type="button" disabled={ctx.has('c9.session.familyCopied')} onClick={()=>ctx.act({set:{'c9.session.familyCopied':true},log:'c9.session.photo-copied',detail:'将春天_花市.jpg 复制到本次传入。',target:paths.inbox})}>从图片复制“春天_花市.jpg”</button>}
      {decisionReady(ctx.state)&&<button type="button" onClick={()=>ctx.open('ending-confirm')}>继续处理…</button>}
      <button type="button" onClick={()=>ctx.open('storage-cleanup')}>存储设置</button>
    </>}/>
}

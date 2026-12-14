import { useState, useRef, useLayoutEffect } from 'react';
import type { Context } from '../core/types';
import { SESSION_DOCUMENT_PATH, WINDOWS_OLD_DOCS, canReadRecoveryFile, recordPlayerAction } from './model';
import { canIdentify, decisionReady, identity, memory, question, readReply, saveSession } from './session';
import './recovery.css';

export function RecoverySession({ ctx }: {ctx:Context}) {
  const inherited = canReadRecoveryFile(ctx.state,'unfinished-text');
  const present = inherited || ctx.has('c9.session.filePresent');
  const [name,setName] = useState('新建文本文档.txt');
  const path = inherited ? SESSION_DOCUMENT_PATH : `${WINDOWS_OLD_DOCS}\\${ctx.str('c9.session.fileName',name)}`;
  const stored = ctx.str('c9.session.loadedText',ctx.str('c8.recovery.initialSessionText'));
  const draft = ctx.str('c9.session.draft',stored);
  const dirty = draft !== stored;
  const pending = ctx.has('c9.session.replyPending');
  const changed = ctx.num('c9.session.revision') > ctx.num('c9.session.loadedRevision');
  const [confirmation,setConfirmation] = useState(false);
  const [creating,setCreating] = useState(false);
  const [menu,setMenu] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const lastKind=ctx.str('c9.session.lastReplyKind');
  const ready = decisionReady(ctx.state);
  const closePrompt = ctx.has('c9.session.closePrompt');
  const write = (value:string) => ctx.act({set:{'c9.session.draft':value}});
  const append = (line:string) => {write(`${draft.trimEnd()}${draft.trim()?'\n\n':''}${line}`);setMenu(false);area.current?.focus();};
  const create = () => {
    if (!name.trim() || /[\\/:*?"<>|]/.test(name)) return;
    const filename = name.trim().replace(/(\.txt)?$/i,'.txt');
    recordPlayerAction(ctx,'c9.session.file-created',`新建 ${filename}。`,`${WINDOWS_OLD_DOCS}\\${filename}`,{
      'c9.session.fileName':filename,'c9.session.filePresent':true,'c9.session.draft':'','c9.session.loadedText':'','c9.session.document':'','c9.session.revision':0,'c9.session.loadedRevision':0,
    });
    setCreating(false);
  };
  const save = () => {
    if (!present) return;
    const action=saveSession(ctx.state,draft,stored,path);
    if (action) ctx.act({...action,set:{...action.set,'c9.session.closePrompt':false},...(closePrompt?{close:'recovery-session'}:{})});
  };
  const reload=(keep:boolean) => {
    const facts=readReply(ctx.state.facts);
    if (!facts) return;
    if (keep) facts['c9.session.draftBackup']=draft;
    recordPlayerAction(ctx,'c9.session.reloaded','重新载入外部修改。',path,facts);
    setConfirmation(false);
  };
  useLayoutEffect(()=>{if(area.current) area.current.scrollTop=area.current.scrollHeight;},[stored]);
  if (ctx.state.ending) return null;
  return <main className="sy-old sy-old-notepad" data-sy-old="old-session">
    {!present ? <section className="sy-old-card"><h2>找不到文件</h2><p>{WINDOWS_OLD_DOCS}</p><p>未完成的文本.txt 已被移除。是否在此文件夹中创建新文档？</p>
      <button type="button" data-testid="sy-old-session-create" onClick={()=>setCreating(true)}>新建文本</button>
      {creating && <div className="sy-old-toolbar"><label>文件名　<input aria-label="新文档名" value={name} onChange={e=>setName(e.target.value)}/></label><button type="button" onClick={()=>setCreating(false)}>取消</button><button type="button" disabled={!name.trim() || /[\\/:*?"<>|]/.test(name)} data-testid="sy-old-session-create-confirm" onClick={create}>新建并打开</button></div>}
    </section> : <>
      <div className="sy-old-notepad-tab">{dirty?'●　':''}{path}</div>
      <div className="sy-old-toolbar">
        <button type="button" data-testid="sy-old-session-save" disabled={!dirty || changed || pending} onClick={save}>保存</button>
        <button type="button" data-testid="sy-old-session-reload" disabled={!changed || pending} onClick={()=>dirty?setConfirmation(true):reload(false)}>重新载入</button>
        <button type="button" data-testid="sy-old-session-phrases" aria-expanded={menu} onClick={()=>setMenu(!menu)}>常用语　⌄</button>
        {ctx.has('c9.archive.clip') && <button type="button" onClick={()=>{append(ctx.str('c9.archive.clip'));ctx.act({set:{'c9.archive.clipInserted':true,'c9.archive.clip':null}});}}>粘贴所选文字</button>}
        <button type="button" onClick={()=>ctx.open('old-recovery')}>打开所在文件夹</button>
        {ready && <button type="button" data-testid="sy-old-decision-open" onClick={()=>ctx.open('ending-confirm')}>继续处理旧版本…</button>}
      </div>
      {menu && <section aria-label="常用语" className="sy-old-phrases">{[
        ...(lastKind==='box'?[ctx.has('c2.missedMeeting')?'没有。他在楼下等了十几分钟。我醒的时候，他已经走了。':'没下楼。我们那天没去。','后来我也没敢问他。']:[]),
        ...(lastKind==='mother'?['我得算一下。我还老觉得她四十多。','我找一下。']:[]),
        ...(lastKind==='looking'?['早不去了。现在每周三跟楼下的阿姨去花市。']:[]),
        ...(lastKind==='family'?['拍完她就让我删，说显老。']:[]),
        '有人能看到吗？','你是谁？','我也是。','大勇后来去找那个盒子了吗？','对不起，我当时不知道。',question,
        ...(ctx.has('c9.questionRead')?[memory]:[]),...(ctx.has('c9.memoryRead')?['那我是什么？','我有喜欢的人。','我一直在照顾爸妈。','我不知道把这些还给你以后，我会去哪里。']:[]),
        ...(ctx.has('c9.session.familyCopied')?['春天_花市.jpg']:[]),...(canIdentify(ctx.state.facts)?[identity]:[]),...(ready?['我还没想好。','你回去以后怎么办？','我也想活。']:[]),
      ].map((line,i)=><button key={line} type="button" data-testid={`sy-old-session-prompt-${line===question?'2008':line===memory?'memory':line===identity?'identity':i}`} onClick={()=>append(line)}>{line}</button>)}</section>}
      {changed && <section className="sy-old-warning" data-testid="sy-old-session-external-change">文件已被外部修改。是否重新载入磁盘上的版本？</section>}
      <textarea className="sy-old-textarea" aria-label="当前编辑内容" ref={area} data-testid="sy-old-session-text" value={draft} onChange={e=>write(e.target.value)} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='s'){e.preventDefault();save();}}} />
      <div className="sy-old-notepad-status"><span data-testid={pending?'sy-old-session-reply-pending':undefined}>{dirty?'已修改':pending?'已保存':`${draft.length} 个字符`}</span><span>100%　　 Windows (CRLF)　　 UTF-8</span></div>
      {ctx.has('c9.session.draftBackup') && <details><summary>未保存的草稿副本</summary><pre>{ctx.str('c9.session.draftBackup')}</pre></details>}
      {(confirmation || closePrompt) && <div className="sy-old-modal-backdrop"><section className="sy-old-modal" role="dialog"><h2>保存对文档所做的更改？</h2><p>{changed?'磁盘中的版本比当前版本新。可以先保留草稿。':path}</p><div className="sy-old-modal-actions">
        {closePrompt?<><button type="button" disabled={pending || changed} onClick={save}>保存</button><button type="button" onClick={()=>ctx.act({close:'recovery-session',set:{'c9.session.draft':stored,'c9.session.closePrompt':false}})}>不保存</button></>:<><button type="button" onClick={()=>reload(true)}>保留草稿并重新载入</button><button type="button" data-testid="sy-old-session-discard-reload" onClick={()=>reload(false)}>放弃草稿并重新载入</button></>}
        <button type="button" onClick={()=>{setConfirmation(false);ctx.act({set:{'c9.session.closePrompt':false}});}}>取消</button></div></section></div>}
    </>}
  </main>;
}

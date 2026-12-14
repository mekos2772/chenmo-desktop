import { useEffect, useState } from 'react';
import type { Context } from '../core/types';
import { endingStatus, recordPlayerAction, type EndingCommit } from './model';
import { decisionReady, finalAction } from './session';
import './recovery.css';

const choices = {
  clean:{title:'永久清理旧版本',first:'原始用户将无法再次恢复。',second:'当前用户将继续。',confirm:'确认永久清理'},
  restore:{title:'恢复原始用户',first:'当前用户将不再继续。',second:'原始用户将接回当前身体。已经发生的十八年不会恢复。',confirm:'确认恢复'},
};

export function EndingConfirmation({ctx}:{ctx:Context}) {
  const [selected,select]=useState<EndingCommit>();
  const back=()=>{select(undefined);ctx.act({set:{'c9.confirming':null}});};
  useEffect(()=>{
    if(ctx.focused!=='ending-confirm') return;
    function key(event:KeyboardEvent){
      if(event.key==='Escape'){event.preventDefault();ctx.close('ending-confirm');}
      if(event.key==='Enter') event.preventDefault();
    }
    window.addEventListener('keydown',key,true);
    return ()=>window.removeEventListener('keydown',key,true);
  },[ctx]);
  if (!decisionReady(ctx.state)) return null;
  const choose=(key:EndingCommit)=>{
    select(key);
    recordPlayerAction(ctx,'c9.ending.first-confirmation',`查看“${choices[key].title}”的后果。`,'用户状态',{'c9.confirming':key});
  };
  return <main className="sy-old sy-old-choice" data-sy-old="ending-confirm">
    {!selected ? <>
      <p>当前用户与原始用户不能同时保留。<br/>此操作不会更改已经发生的时间。</p><p>下一步可查看影响。最终确认后无法撤销。</p>
      <footer>{(['clean','restore'] as const).map(key=><button key={key} type="button" data-testid={`sy-old-ending-choose-${key}`} onClick={()=>choose(key)}>{choices[key].title}</button>)}</footer>
    </> : <>
      <p data-testid={`sy-old-ending-review-${selected}`}>{choices[selected].first}<br/>{choices[selected].second}</p>
      <footer><button type="button" data-testid="sy-old-ending-return" onClick={back}>返回</button><button type="button" data-testid="sy-old-ending-final-confirm" disabled={!endingStatus(ctx.state,selected).allowed} onClick={event=>{
        if(event.detail>1 || !endingStatus(ctx.state,selected).allowed) return;
        ctx.act(finalAction(ctx.state,selected));
      }}>{choices[selected].confirm}</button></footer>
    </>}
  </main>;
}

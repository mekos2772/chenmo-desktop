import { useRef, useState } from 'react';
import type { Context } from '../core/types';
import { storyStamp } from '../core/story';
import { Photo } from '../photos/Photo';
import { ADJUSTED_FILENAME, ADJUSTED_PATH, recordPlayerAction } from './model';
import './recovery.css';

export function EvidenceCheck({ctx}: {ctx: Context}) {
  const file = ctx.str('c9.originalPath');
  const available = ctx.has('c9.originalAvailable') && ctx.has('c9.originalReceived') && file.endsWith('\\DSC_0518.JPG');
  const [preview, view] = useState(false);
  const [ev, adjust] = useState(0);
  const [rendered, ready] = useState<number>();
  const [deleting, confirm] = useState(false);
  const [saved, setSaved] = useState(false);
  const [overwrite, setOverwrite] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const exists = ctx.has('c9.photo.editedData');
  const loaded = rendered===ev && available && preview;
  function remove(){
    view(false); adjust(0); ready(undefined); confirm(false);
    recordPlayerAction(ctx,'c9.original.local-deleted','将本机文件移入回收站。',file,{
      'c9.originalAvailable':false,'c9.original.localDeleted':true,'c9.photo.exposure':0,'c9.receivedFiles':ctx.list('c9.receivedFiles').filter(name=>name!=='DSC_0518.JPG'),
      'c7.bin':[...new Set([...ctx.list('c7.bin'),'DSC_0518.JPG'])],
    });
  }
  function onReady(){
    ready(ev);
    if (!available || !preview) return;
    if (!ctx.has('c9.originalOpened')) recordPlayerAction(ctx,'c9.photo.original-opened','打开方晴从 SD 卡发来的独立原片。',file,{'c9.originalOpened':true});
  }
  function apply(){
    if (!loaded || !ctx.has('c9.originalOpened')) return;
    recordPlayerAction(ctx,'c9.photo.exposure-adjusted',`预览曝光 +${ev.toFixed(1)} EV。`,file,{'c9.photo.exposure':ev,...(ev>=3.5?{'c9.reflectionSeen':true}:{})});
  }
  function save(){
    const canvas=stage.current?.querySelector('canvas');
    if(!canvas || !loaded)return;
    apply();
    const data=canvas.toDataURL('image/jpeg',.9);
    recordPlayerAction(ctx,'c9.photo.exposure-saved',`另存曝光 +${ev.toFixed(1)} EV 的副本。`,ADJUSTED_PATH,{
      'c9.photo.editedData':data,'c9.photo.editedEV':ev,'c9.photo.editedAt':storyStamp(ctx.state),'c9.photo.editedBytes':atob(data.split(',')[1]).length,
    });
    setSaved(true);setOverwrite(false);
  }
  return <main className="sy-old sy-old-original" data-sy-old="evidence-check">
    {!available ? <div className="sy-old-empty" data-testid="sy-old-original-unavailable">{ctx.has('c9.original.localDeleted')?'此文件已移到回收站。':'尚未接收文件。'}<button type="button" onClick={()=>ctx.open('original-transfer')}>打开文件传输</button></div>: <>
      <header><strong>DSC_0518.JPG</strong><span>{file}</span><span>2011 年 5 月　·　方晴的 SD 卡</span></header>
      {!preview ? <div className="sy-old-original-empty"><strong>DSC_0518.JPG</strong><p>JPEG 图像</p><button type="button" data-testid="sy-old-open-original" onClick={()=>{adjust(0);ready(undefined);view(true);}}>打开原始照片</button><button type="button" data-testid="sy-old-original-delete-local" onClick={()=>confirm(true)}>删除本机副本</button></div> : <>
        <div className="sy-old-photo-stage" ref={stage} data-testid="sy-old-original-stage"><Photo id="original" exposure={ev} alt="DSC_0518.JPG" onReady={onReady}/></div>
        <div className="sy-old-toolbar">
          <label htmlFor="sy-old-exposure">曝光　+{ev.toFixed(1)} EV</label>
          <input id="sy-old-exposure" type="range" min="0" max="5" step="0.1" value={ev} data-testid="sy-old-exposure-slider" disabled={rendered===undefined} onChange={e=>{adjust(Number(e.target.value));setSaved(false);}}/>
          <button type="button" data-testid="sy-old-apply-exposure" disabled={!loaded} onClick={apply}>应用到当前预览</button>
          <button type="button" onClick={()=>{adjust(0);setSaved(false);}}>重置</button>
          <button type="button" disabled={!loaded || (saved && exists)} data-testid="sy-old-exposure-save" onClick={()=>exists?setOverwrite(true):save()}>{saved && exists?'副本已保存':'另存为副本'}</button>
          <button type="button" data-testid="sy-old-close-original" onClick={()=>{view(false);ready(undefined);setSaved(false);}}>关闭照片</button>
        </div>
      </>}
      {deleting && <div className="sy-old-modal-backdrop"><section className="sy-old-modal" role="dialog"><h2>将 DSC_0518.JPG 移到回收站？</h2><div className="sy-old-modal-actions"><button type="button" onClick={()=>confirm(false)}>取消</button><button type="button" onClick={remove}>删除</button></div></section></div>}
      {overwrite && <div className="sy-old-modal-backdrop"><section className="sy-old-modal" role="dialog"><h2>覆盖 {ADJUSTED_FILENAME}？</h2><p>{ADJUSTED_PATH}</p><div className="sy-old-modal-actions"><button type="button" onClick={()=>setOverwrite(false)}>取消</button><button type="button" onClick={save}>确认覆盖</button></div></section></div>}
    </>}
  </main>;
}

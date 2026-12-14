import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Context } from '../core/types';
import { Photo, campusDetails, renderPhoto } from '../photos/Photo';
import { pictureFile } from './model';
import './capture.css';

export type CaptureId = 'c4.capture1' | 'c4.capture2' | 'c5.shot';

/** Render a real pixel crop from CH5's supplied campus photograph. */
export function PhotoCrop({region,className='',alt,style}: {
  region:keyof typeof campusDetails; className?:string; alt:string; style?:CSSProperties;
}) {
  const ref=useRef<HTMLCanvasElement>(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let active=true;
    const source=document.createElement('canvas');
    const crop=campusDetails[region];
    renderPhoto(source,{id:'campus'}).then(()=>{
      if(!active)return;
      const sx=Math.round(crop.x*source.width),sy=Math.round(crop.y*source.height);
      const sw=Math.round(crop.width*source.width),sh=Math.round(crop.height*source.height);
      const target=ref.current;
      if(!target)return;
      target.width=sw;target.height=sh;
      const context=target.getContext('2d');
      if(!context)throw new Error('照片裁片画布不可用');
      context.drawImage(source,sx,sy,sw,sh,0,0,sw,sh);
      setFailed(false);
    }).catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[region]);
  return <canvas ref={ref} className={className} style={style} role="img" aria-label={alt} data-photo-crop={region} data-photo-crop-source="campus" data-photo-missing={failed||undefined}/>;
}

/** A crop of the JPEG decoded by Photos. No global filters, hardware capture,
 * audio, or mutable canvas are shared with the static saved images. */
export function StripImage({ width, hand, gentle = false, moving = false }: {
  width:number; hand:boolean; gentle?:boolean; moving?:boolean;
}) {
  return <div className="tablet-strips" aria-label="照片预览" data-hand={hand}>
    {(['eye','mouth','fingers','eye','mouth'] as const).map((region,i)=><PhotoCrop key={`${region}-${i}`} region={region} alt="旧照片中的真实局部" className={`tablet-strip crop-${region}`} style={{transform:`translateY(${Math.sin(width/180+i)*18}px)`}}/>)}
    {hand && <PhotoCrop region="fingers" alt="照片中手指的真实局部" className={`tablet-print${moving && !gentle ? ' tablet-contact' : ''}${gentle ? ' tablet-dust' : ''}`}/>}
  </div>;
}

/** The caller must additionally check whether the corresponding file was
 * actually accepted / copied / migrated and still exists on this computer. */
export function HistoricalCapture({id,ctx}:{id:CaptureId;ctx:Context}) {
  if (!ctx.has(id)) return null;
  if (id === 'c5.shot') return <div data-capture={id} className="tablet-saved-shot" style={{width:ctx.num('c5.shotWidth',420)}}>
    <StripImage width={ctx.num('c5.shotWidth',420)} hand gentle={ctx.has('c5.shotGentle')}/>
  </div>;
  const date = ctx.str(`${id}At`).slice(0,10).replaceAll('-','/');
  return <div className="tablet-receipt" data-capture={id}>
    {id==='c4.capture1' ? <><Photo id="night" className="tablet-receipt-photo"/><section><b>{pictureFile} 属性</b><div>常规　详细信息</div><hr/>说明<br/><p>标题　　　　DSC_0518</p><p>拍摄日期　　2011/5/14 22:16</p><p>备注　　　　大勇</p><hr/><p>尺寸　　　　1600 × 1200</p></section></> : <>
      <section><b>安全删除硬件并弹出媒体</b><p>正在停止 {ctx.state.volume.label} (E:)</p><p>别重启</p></section>
      {ctx.has('c4.screenshotUpdate') && <aside>Windows Update<br/>更新已准备好安装。</aside>}
    </>}
    <footer><i>◉</i>　▰　▣　▧ <time>{ctx.str(`${id}At`).slice(11,16)}　{date}</time></footer>
  </div>;
}

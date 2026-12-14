import { useRef, useState } from 'react';
import { photoUrls } from '../photos/Photo';
import type { BackupPhoto } from './backup';

const preserved: Record<string,string> = {
  'c1.class':'/assets/chapters/ch01/images/class-photo-1.jpg',
  'c1.classroom':'/assets/chapters/ch01/images/class-photo-2.jpg',
  'c1.family':'/assets/chapters/ch01/images/family-photo-2008.jpg',
  'c2.small':'/assets/series/early/album-0607.jpg',
};
export function xpPhotoUrl(item:BackupPhoto){
  const index=/^c2\.card\.(\d+)$/.exec(item.id)?.[1];
  if(index!==undefined)return `/assets/series/early/card-${index}.jpg`;
  return preserved[item.id] ?? photoUrls[item.photo];
}

export function XpPhoto({item, zoom, thumbnail=false}:{item:BackupPhoto;zoom?:number; thumbnail?:boolean}){
  const [level, setLevel]=useState(1);
  const [offset,setOffset]=useState({x:0,y:0});
  const drag=useRef<{x:number;y:number} | undefined>(undefined);
  const factor=zoom??level;
  return <div className={`photo-frame e2-photo${item.kind==='album'?' e2-compressed':''}`} data-photo-id={item.photo} data-preview-source={item.id}
    onWheel={e=>{if(!thumbnail && zoom===undefined){setLevel(Math.max(1,Math.min(4,level+(e.deltaY<0 ? .2 : -.2))));setOffset({x:0,y:0});}}}
    onPointerDown={e=>{if(!thumbnail && factor>1 && !e.button){e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX-offset.x,y:e.clientY-offset.y};}}}
    onPointerMove={e=>{if(!drag.current)return;
      const bound=(value:number,limit:number)=>Math.max(-limit,Math.min(limit,value));
      const b=e.currentTarget.getBoundingClientRect();
      setOffset({x:bound(e.clientX-drag.current.x,b.width*(factor-1)/2),y:bound(e.clientY-drag.current.y,b.height*(factor-1)/2)});
    }} onLostPointerCapture={()=>{drag.current=undefined;}}>
    <img src={xpPhotoUrl(item)} alt={thumbnail?'':item.name} draggable={false} style={{transform:factor>1?`translate(${offset.x}px,${offset.y}px) scale(${factor})`:undefined}}/>
  </div>;
}

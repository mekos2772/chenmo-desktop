import {useEffect,useState} from 'react';

export function useScale(width:number,height:number){
  const [scale,setScale]=useState(()=>Math.min(window.innerWidth/width,window.innerHeight/height));
  useEffect(()=>{
    const resize=()=>setScale(Math.min(window.innerWidth/width,window.innerHeight/height));
    resize();window.addEventListener('resize',resize);
    return()=>window.removeEventListener('resize',resize);
  },[width,height]);
  return scale;
}

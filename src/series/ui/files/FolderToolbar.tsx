import { useState, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { XpIcon, type XpIconName } from '../../../components/XpIcons';
import type { FolderProps } from '../Folder';
import { pathText, views, type Display } from './file-info';

export type Group = 'file'|'edit'|'view'|'tools'|'help'|'organize'|'sort'|'context';
export const groupNames = {file:'文件(F)', edit:'编辑(E)', view:'查看(V)', tools:'工具(T)', help:'帮助(H)', organize:'组织', sort:'排序', context:'文件操作'};
export interface Command {
  label:string;
  run:()=>void;
  disabled?:boolean;
  shortcut?:string;
  icon?:XpIconName;
}
export type Commands = Record<'open'|'properties'|'copy'|'cut'|'paste'|'delete'|'selectAll'|'refresh'|'search'|'pane',Command>;
interface Props {
  folder:FolderProps;
  title:string;
  group?:Group;
  commands:Commands;
  menu:(event:MouseEvent<HTMLButtonElement>, group:Group)=>void;
  searchRef:RefObject<HTMLInputElement|null>;
  search:string;
  onSearch:(term:string)=>void;
  view:Display;
  onView:(view:Display)=>void;
}

function CommandIcon({name}:{name:keyof Commands}) {
  const paths:Partial<Record<keyof Commands,string>>={
    cut:'M5 4l11 14m3-14L8 18m-1 0a3 3 0 1 0 0 .1m15-.1a3 3 0 1 0 0 .1',
    copy:'M8 8h12v13H8zM4 16V3h12v2',
    paste:'M8 5H5v16h14V5h-3m-8-2h8v4H8zM9 12h6m-6 4h6',
    properties:'M5 3h10l4 4v14H5zM14 3v6h5M8 14l3 3 5-6',
    delete:'M4 6h16M9 3h6M6 6l1 15h10l1-15M10 10v7m4-7v7',
    selectAll:'M3 3h18v18H3zM7 12l4 4 6-8',
  };
  return paths[name]?<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>:null;
}

export function FolderToolbar({folder,title,group,commands,menu,searchRef,search,onSearch,view,onView}:Props) {
  const era=folder.ctx.era;
  const [tab,setTab]=useState<'home'|'view'|null>(era==='win8'?'home':null);
  const address=pathText(folder.path || (era==='xp'?'我的电脑':era==='win7'?'计算机':'此电脑'));
  const searchBox=<input type="search" ref={searchRef} aria-label="搜索" placeholder={era==='xp'?'搜索文件':`搜索 ${title}`}
    value={search} onChange={event=>onSearch(event.target.value)} onKeyDown={event=>{
      if(event.key==='Escape'&&search){event.preventDefault();onSearch('');}
    }}/>;
  function entry(name:Group,label:ReactNode=groupNames[name],style?:string) {
    return <button type="button" key={name} className={style} data-menu-button={name} aria-expanded={group===name}
      onClick={event=>menu(event,name)}>{label}</button>;
  }
  function command(key:keyof Commands,showText=true) {
    const {label,run,disabled,icon}=commands[key];
    return <button type="button" key={key} data-file-command={key} aria-label={label} title={label} disabled={disabled} onClick={run}>
      {era==='xp' ? icon&&<XpIcon name={icon} size={24}/> : era!=='win7'&&<CommandIcon name={key}/>}
      {showText&&<span>{label}</span>}
    </button>;
  }
  const arrows=(['back','forward','up'] as const).map((name,i)=>{
    const go=[folder.onBack,folder.onForward,folder.onUp][i];
    const label=['后退','前进','向上'][i];
    return <button type="button" className="folder-direction" key={name} title={label} aria-label={label} disabled={!go} onClick={go}>
      {era==='xp'?<><XpIcon name={`nav-${name}`} size={24}/>{i===0&&<span>后退</span>}</>:['←','→','↑'][i]}
    </button>;
  });
  const crumbs=<div className="series-folder__crumb" title={address} aria-label="地址栏">
    {address.split('\\').filter(Boolean).map((part,index)=><span key={index}>{index?'  ›  ':''}{part}</span>)}
  </div>;
  const addressBar=<div className={era==='win7'?'series-folder__toolbar':'series-folder__modernbar'}>
    {arrows}{crumbs}{searchBox}
  </div>;
  if(era==='xp') return <>
    <div className="series-folder__menubar">{(['file','edit','view','tools','help'] as const).map(name=>entry(name))}</div>
    <div className="series-folder__toolbar">
      {arrows}<i/>{command('search')}{command('pane')}<i/>
      {entry('view',<><XpIcon name="detail-view" size={24}/><span>查看 ▾</span></>)}
      {folder.onPaste&&command('paste',false)}{folder.tools}
    </div>
    <div className="series-folder__address"><b>地址(D)</b><div title={address}><XpIcon name="folder" size={16}/><span>{address}</span></div>{searchBox}</div>
  </>;
  if(era==='win7') return <>{addressBar}<div className="series-folder__commandbar">
    {entry('organize','组织 ▾')}{command('open')}{command('properties')}{folder.tools}
    <div className="series-folder__spacer"/>{entry('view','查看 ▾')}
  </div></>;
  if(era==='win8'||era==='win10') return <>
    <div className="series-folder__ribbon">
      <div className="series-folder__tabs">{entry('file','文件','folder-file-tab')}
        {(['home','view'] as const).map(name=><button key={name} type="button" className={tab===name?'is-active':''}
          aria-expanded={tab===name} onClick={()=>setTab(tab===name?null:name)}>{name==='home'?'主页':'查看'}</button>)}
        <div className="series-folder__spacer"/>{folder.tools}
      </div>
      {tab&&<div className="series-folder__commands">
        {tab==='home'?<>{command('copy')}{command('paste')}{command('cut')}<span/>{command('delete')}{command('properties')}<span/>{command('selectAll')}</>
          :<>{(Object.keys(views) as Display[]).map(name=><button key={name} type="button" aria-pressed={view===name}
            onClick={()=>onView(name)}>{views[name]}</button>)}<span/>{entry('sort','排序方式 ▾')}</>}
      </div>}
    </div>
    {addressBar}
  </>;
  return <>{addressBar}<div className="series-folder__commandbar">
    {command('cut')}{command('copy')}{command('paste')}{command('properties')}<i/>
    {entry('sort','排序 ▾')}{entry('view','查看 ▾')}{entry('organize',<span aria-label="更多文件操作">•••</span>)}
    <div className="series-folder__spacer"/>{folder.tools}
  </div></>;
}

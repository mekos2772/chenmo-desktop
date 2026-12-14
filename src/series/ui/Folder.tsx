import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { XpIcon } from '../../components/XpIcons';
import type { Effect } from '../core/types';
import type { FileItem, FolderProps as ContractProps } from './contracts';
import { IconImage } from '../shell/IconImage';
import { Photo } from '../photos/Photo';
import { Menu, menuPosition, type MenuPosition } from './files/Menu';
import { ConfirmFiles, FileProperties, type Confirmation } from './files/FolderDialogs';
import { FolderToolbar, groupNames, type Command, type Commands, type Group } from './files/FolderToolbar';
import { byteLabel, bytesOf, columns, compare, filePaths, isFolder, isLocation, isReadOnly, modified, pathText, sizeOf, typeOf, views, type Display, type SortKey } from './files/file-info';
import './files/folder.css';
import './files/folder-confirm.css';

export interface FolderEntry extends FileItem {
  path?: string; type?: string; bytes?: number; modified?: string;
  directory?: boolean; readonly?: boolean; readOnly?: boolean;
  /** Optional per-shot crop for thumbnail views. The full viewer keeps using photo. */
  thumbnail?: ReactNode;
}
export interface FolderProps extends Omit<ContractProps,'files'|'selected'|'onSelectionChange'|'onProperties'|'onDelete'> {
  files: FolderEntry[];
  selected?: string[]; onSelectionChange?: (ids: string[]) => void;
  display?: Display; compact?: boolean;
  detail?: string; selectedPath?: string;
  onBack?: () => void; onForward?: () => void;
  onProperties?: (id:string)=>void;
  onDelete?: (id:string)=>void;
  onDeleteSelected?: (ids:string[])=>void;
  onCopy?: (ids:string[])=>void; onCut?: (ids:string[])=>void; onPaste?:()=>void;
  onFormat?: (ids:string[])=>void; onKeepLocal?: (ids:string[])=>void;
  onDragFiles?: (ids:string[])=>void;
  onSelectionCopy?: (name:string)=>Effect|void;
  onSort?: (key:SortKey)=>void;
}

const sortKeys = Object.keys(columns) as SortKey[];
const displayModes = Object.keys(views) as Display[];
const fileMime = 'application/x-series-file';

/** The chapter supplies the inventory and callbacks. Search, selection and
 * sorting are scoped to this window, even in a side-by-side backup view. */
export function Folder(props:FolderProps) {
  const {ctx,compact,path}=props;
  const era=ctx.era;
  const root=useRef<HTMLElement>(null);
  const searchRef=useRef<HTMLInputElement>(null);
  const listRef=useRef<HTMLDivElement>(null);
  const anchor=useRef<string | null>(null);
  const [localSelection,setLocalSelection]=useState<string[]>([]);
  const [display,setDisplay]=useState<Display>(props.display ?? (era==='xp'?'tiles':'details'));
  const [sort,setSort]=useState<{key:SortKey;ascending:boolean}>({key:'name',ascending:true});
  const [menu,setMenu]=useState<{group:Group; at:MenuPosition; id?:string} | null>(null);
  const [search,setSearch]=useState('');
  const [pane,setPane]=useState(true);
  const [confirmation,setConfirmation]=useState<Confirmation | null>(null);
  const [property,setProperty]=useState<FolderEntry | null>(null);
  const [about,setAbout]=useState(false);
  const [refreshCount,setRefreshCount]=useState(0);
  const modal=!!(confirmation || property || about);
  const containerLabel=path.split(/[\\/]/).filter(Boolean).at(-1) || '文件夹';
  const locations=props.files.filter(file=>!file.disabled && isLocation(file));
  const visible=useMemo(()=>{
    const query=search.trim().toLowerCase();
    const rows=props.files.filter(file=>!file.disabled && (!query ||
      [file.name,file.path,typeOf(file),file.description].some(field=>field?.toLowerCase().includes(query))));
    return rows.sort((a,b)=>compare(a,b,sort.key,sort.ascending));
  },[props.files,search,sort]);
  const selected=(props.selected ?? localSelection).filter(id=>visible.some(file=>file.id===id));
  const chosen=visible.filter(file=>selected.includes(file.id));
  const primary=visible.find(file=>file.id===(menu?.id ?? selected.at(-1)));
  const writable=chosen.length>0 && !chosen.some(isReadOnly);
  const size=chosen.reduce((sum,file)=>sum+Math.max(0,bytesOf(file)),0);
  const tiles=display==='tiles' || display==='icons';
  const basePath=props.selectedPath || path;
  const hasDelete=!!(props.onDeleteSelected || props.onDelete);

  useEffect(()=>{
    setDisplay(props.display ?? (era==='xp'?'tiles':'details'));
  },[props.display,era]);
  useEffect(()=>{
    setSearch('');
    setLocalSelection([]);
    setMenu(null);
    setProperty(null);
    setConfirmation(null);
    setAbout(false);
    anchor.current=null;
    listRef.current?.scrollTo(0,0);
  },[path,era]);

  function select(ids:string[]) {
    const next=[...new Set(ids)].filter(id=>visible.some(file=>file.id===id));
    if(props.selected===undefined) setLocalSelection(next);
    props.onSelectionChange?.(next);
  }
  function selectOne(file:FolderEntry,event:MouseEvent | KeyboardEvent) {
    if(event.shiftKey){
      const current=visible.findIndex(row=>row.id===(anchor.current ?? selected[0]));
      const target=visible.findIndex(row=>row.id===file.id), from=current<0 ? target : current;
      select(visible.slice(Math.min(from,target),Math.max(from,target)+1).map(row=>row.id));
      return;
    }
    anchor.current=file.id;
    if(event.ctrlKey || event.metaKey) select(selected.includes(file.id)?selected.filter(id=>id!==file.id):[...selected,file.id]);
    else select([file.id]);
  }
  function open(file:FolderEntry) {
    if(file.disabled) return;
    setMenu(null);
    if(file.onOpen) file.onOpen();
    else if(props.onOpen) props.onOpen(file.id);
    else ctx.open(file.id);
  }
  function properties(file?:FolderEntry) {
    if(!file) return;
    const info=[file.name,filePaths(file,basePath).folder,typeOf(file),sizeOf(file),modified(file)].filter(Boolean).join('　');
    setMenu(null);
    if(props.onProperties) {props.onProperties(file.id); return;}
    ctx.act({log:'file.properties',detail:info,target:file.id});
    setProperty(file);
  }
  function copy() {
    if(!selected.length) return;
    props.onCopy?.(selected);
    const effect=props.onSelectionCopy?.(chosen.map(file=>file.name).join('\n'));
    if(effect) ctx.act(effect);
  }
  function confirmAction() {
    if(!confirmation) return;
    const {kind,ids}=confirmation;
    if(kind==='format') props.onFormat?.(ids);
    else {
      if(props.onDeleteSelected) props.onDeleteSelected(ids);
      else ids.forEach(id=>props.onDelete?.(id));
      select(selected.filter(id=>!ids.includes(id)));
    }
    setConfirmation(null);
  }
  function heading(key:SortKey) {
    setSort({key,ascending:sort.key!==key || !sort.ascending});
    props.onSort?.(key);
  }
  function refresh() {
    setRefreshCount(n=>n+1);
    ctx.act({log:'folder.refresh',detail:path,target:path});
  }
  function selectAll() {
    anchor.current=visible[0]?.id ?? null;
    select(visible.map(file=>file.id));
  }
  function onContext(event:MouseEvent<HTMLElement>,id?:string) {
    event.preventDefault();
    event.stopPropagation();
    if(!root.current || modal) return;
    // macOS Chrome sends contextmenu instead of click for Ctrl+left-click.
    // Preserve the Windows selection gesture as well as native Cmd+click.
    if(id && event.ctrlKey && event.button===0) {
      const file=visible.find(row=>row.id===id);
      if(file) selectOne(file,event);
      return;
    }
    if(id && !selected.includes(id)) {anchor.current=id;select([id]);}
    if(!id) select([]);
    setMenu({group:'context',at:menuPosition(root.current,event),id});
  }
  function showMenu(event:MouseEvent<HTMLButtonElement>, group:Group) {
    if(!root.current) return;
    setMenu(group===menu?.group ? null : {group,at:menuPosition(root.current,event.currentTarget)});
  }
  const commands:Commands={
    open:{label:'打开',run:()=>primary && open(primary),disabled:!primary,shortcut:'Enter'},
    properties:{label:'属性',run:()=>properties(primary),disabled:!primary,shortcut:'Alt+Enter',icon:'properties'},
    copy:{label:'复制',run:copy,disabled:!selected.length || !(props.onCopy || props.onSelectionCopy),shortcut:'Ctrl+C',icon:'copy'},
    cut:{label:'剪切',run:()=>props.onCut?.(selected),disabled:!writable || !props.onCut,shortcut:'Ctrl+X'},
    paste:{label:'粘贴',run:()=>props.onPaste?.(),disabled:!props.onPaste,shortcut:'Ctrl+V',icon:'paste'},
    delete:{label:'删除',run:()=>setConfirmation({kind:'delete',ids:selected}),disabled:!writable || !hasDelete,shortcut:'Del',icon:'delete'},
    selectAll:{label:'全选',run:selectAll,disabled:!visible.length,shortcut:'Ctrl+A'},
    refresh:{label:'刷新',run:refresh,shortcut:'F5'},
    search:{label:'搜索',run:()=>searchRef.current?.focus(),disabled:compact,shortcut:'Ctrl+F',icon:'search'},
    pane:{label:era==='xp'?'文件夹':'导航窗格',run:()=>setPane(!pane),icon:'folder'},
  };
  function keyDown(event:KeyboardEvent<HTMLElement>) {
    if(event.nativeEvent.isComposing || event.defaultPrevented) return;
    if(modal) {
      if(event.key==='Escape') {event.preventDefault();setProperty(null);setConfirmation(null);setAbout(false);}
      return;
    }
    if(!(event.target instanceof HTMLElement) || event.target.closest('input,textarea,[contenteditable=true]')) return;
    const command=event.ctrlKey || event.metaKey;
    const key=event.key.toLowerCase();
    const shortcuts: Record<string,keyof Commands>={c:'copy',x:'cut',v:'paste',a:'selectAll',f:'search'};
    const action=command ? shortcuts[key] : key==='f5'?'refresh':key==='delete'?'delete':
      key==='enter' && event.target.closest('[role=listbox]') ? (event.altKey?'properties':'open') : undefined;
    if(action) {
      if(action==='search' && compact) return;
      event.preventDefault();
      if(!commands[action].disabled) commands[action].run();
      return;
    }
    if(event.altKey && key==='arrowup' && props.onUp) {event.preventDefault();props.onUp();return;}
    if(!visible.length || !event.target.closest('[role=listbox]')) return;
    if(!['arrowdown','arrowup','arrowleft','arrowright','home','end'].includes(key)) return;
    event.preventDefault();
    const index=visible.findIndex(file=>file.id===(event.target as HTMLElement).dataset.fileId);
    const current=index<0 ? visible.findIndex(file=>file.id===selected.at(-1)) : index;
    const items=listRef.current?.querySelectorAll<HTMLElement>('[data-file-id]');
    if(!items?.length) return;
    const across=tiles ? [...items].filter(item=>item.offsetTop===items[0].offsetTop).length : 1;
    const delta=key==='arrowdown'?across:key==='arrowup'?-across:key==='arrowright'?1:-1;
    const next=key==='home'?0:key==='end'?visible.length-1:current<0?0:Math.max(0,Math.min(visible.length-1,current+delta));
    selectOne(visible[next],event);
    items[next].focus();
  }
  function menuItem(key:string,{run,label,disabled,shortcut}:Command,checked=false) {
    return <button key={key} type="button" role="menuitem" disabled={disabled} onClick={run}>
      <span>{checked?'✓ ':''}{label}</span>{shortcut&&<kbd>{shortcut}</kbd>}
    </button>;
  }
  const item=(key:keyof Commands)=>menuItem(key,commands[key]);
  const sortItems=sortKeys.map(key=>menuItem(key,{label:`按${columns[key]}排序`,run:()=>heading(key),
    shortcut:sort.key===key?(sort.ascending?'↑':'↓'):undefined}));
  const viewItems=displayModes.map(mode=>menuItem(mode,{label:views[mode],run:()=>setDisplay(mode)},display===mode));
  const editItems=<>
    {(props.onCopy || props.onSelectionCopy) && item('copy')}{props.onCut && item('cut')}{props.onPaste && item('paste')}
    {hasDelete && item('delete')}{item('selectAll')}
  </>;
  const group=menu?.group;
  const extraItems=<>
    {props.onFormat && menuItem('format',{label:'格式化…',disabled:!writable,run:()=>setConfirmation({kind:'format',ids:selected})})}
    {props.onKeepLocal && menuItem('keep',{label:'始终保留在此设备上',disabled:!selected.length,run:()=>props.onKeepLocal?.(selected)})}
  </>;
  const locationItems=locations.map(file=><button key={file.id} type="button" onClick={()=>open(file)} title={file.name}>
    <IconImage icon={file.icon} size={16}/><span>{file.name}</span>
  </button>);
  const selectedPath=primary && filePaths(primary,basePath).folder;

  return <section ref={root} className={`series-folder series-folder--${era}${compact?' is-compact':''} series-folder--${display}`}
    data-era={era} aria-label={`${containerLabel}：文件夹`} onKeyDown={keyDown}
    onContextMenu={event=>onContext(event)} onCopy={e=>e.preventDefault()} onCut={e=>e.preventDefault()} onPaste={e=>e.preventDefault()}>
    {!compact && <div className="series-folder__bars" data-folder-toolbar inert={modal}>
      <FolderToolbar key={era} folder={props} title={containerLabel} group={group} commands={commands} menu={showMenu}
        searchRef={searchRef} search={search} onSearch={value=>{setSearch(value);select([]);}} view={display} onView={setDisplay}/>
    </div>}
    <div className="series-folder__body" inert={modal}>
      {!compact && pane && era==='xp' && <aside className="series-folder__taskpane">
        <section><b>文件和文件夹任务</b>
          {primary ? <><button onClick={()=>open(primary)}>打开此项目</button><button onClick={()=>properties(primary)}>属性</button>
            {hasDelete && <button disabled={!writable} onClick={commands.delete.run}>删除所选项目</button>}</> :
            <><button disabled={!visible.length} onClick={selectAll}>全部选定</button>{props.onPaste && <button onClick={props.onPaste}>粘贴</button>}</>}
        </section>
        {(props.onUp || locations.length>0) && <section><b>其他位置</b>
          {props.onUp && <button onClick={props.onUp}><XpIcon name="nav-up" size={16}/>上一级</button>}{locationItems}
        </section>}
        <section><b>详细信息</b><strong>{primary?.name ?? containerLabel}</strong>
          <small>{primary?typeOf(primary):'文件夹'}</small>{selectedPath && <small>{selectedPath}</small>}
          {primary && sizeOf(primary) && <small>{sizeOf(primary)}</small>}
        </section>
      </aside>}
      {!compact && pane && era!=='xp' && (locations.length>0 || props.onUp) && <aside className="series-folder__rail">
        <b title={pathText(path)}>{containerLabel}</b>
        {props.onUp && <button onClick={props.onUp}>↑ 上一级</button>}{locationItems}
      </aside>}
      <div className="series-folder__listwrap">
        {display==='details' && <div className="series-folder__head">{sortKeys.map(key=><button type="button" key={key} data-sort={key}
          onClick={()=>heading(key)}>{columns[key]} {sort.key===key?(sort.ascending?'↑':'↓'):''}</button>)}</div>}
        <div className="series-folder__items" ref={listRef} role="listbox" aria-label="文件列表" aria-multiselectable="true" tabIndex={0}
          onClick={event=>{if(event.target===event.currentTarget) select([]);}}>
          {visible.map(file=>{
            const active=selected.includes(file.id);
            const thumbnail=!!(props.thumbnails && tiles && (file.thumbnail != null || file.photo));
            const iconSize=tiles ? display==='icons'?48:32 : 16;
            const xpImage=era==='xp' && !isFolder(file) && file.icon==='photos' && /\.(jpe?g|png|bmp)$/i.test(file.name);
            return <button key={file.id} type="button" role="option" aria-selected={active}
              aria-label={[file.name,typeOf(file),sizeOf(file)].filter(Boolean).join('，')} data-file-id={file.id}
              title={[file.name,typeOf(file),filePaths(file,basePath).folder,sizeOf(file)].filter(Boolean).join('\n')}
              className={`series-folder__item${active?' is-selected':''}${isFolder(file)?' is-directory':''}${thumbnail?' has-thumbnail':''}`}
              draggable={!!props.onDragFiles} onDragStart={event=>{
                event.dataTransfer.setData(fileMime,file.id);
                event.dataTransfer.effectAllowed='copyMove';
                props.onDragFiles?.(active?[file.id,...selected.filter(id=>id!==file.id)]:[file.id]);
              }} onDragOver={event=>{if(props.onDragFiles && isFolder(file) && event.dataTransfer.types.includes(fileMime)) event.preventDefault();}}
              onDrop={event=>{
                if(!props.onDragFiles || !isFolder(file)) return;
                event.preventDefault();
                const id=event.dataTransfer.getData(fileMime);
                if(id && id!==file.id) props.onDragFiles([id,file.id]);
              }} onClick={event=>selectOne(file,event)} onDoubleClick={()=>open(file)} onContextMenu={event=>onContext(event,file.id)}>
              <span className={`series-folder__glyph${tiles?' is-large':''}`}>
                {thumbnail ? file.thumbnail ?? (file.photo && <Photo key={refreshCount} id={file.photo} alt="" zoom={1}/>) :
                  xpImage ? <XpIcon name="image" size={iconSize}/> : <IconImage icon={file.icon} size={iconSize}/>}
              </span>
              <span className="series-folder__name">{file.name}</span>
              {display==='details' && <><span className="series-folder__date">{modified(file)}</span>
                <span className="series-folder__type">{typeOf(file)}</span><span className="series-folder__size">{sizeOf(file)}</span></>}
            </button>;
          })}
          {!visible.length && <p className="series-folder__empty">{search?'没有找到匹配项。':'此文件夹为空。'}</p>}
        </div>
        {!compact && tiles && props.thumbnails && primary?.photo && <aside className="series-folder__preview">
          <Photo id={primary.photo} alt={primary.name} zoom={1}/><strong>{primary.name}</strong><span>{typeOf(primary)}　{sizeOf(primary)}</span>
          <span>{selectedPath}</span>
        </aside>}
        {props.detail && <div className="series-folder__detail">{props.detail}</div>}
      </div>
    </div>
    {!compact && <footer className="series-folder__status"><span>{visible.length} 个项目
      {selected.length>0 && `　已选择 ${selected.length} 个${size>0?`　${byteLabel(size)}`:''}`}</span>
      <span>{visible.filter(isFolder).length} 个文件夹</span></footer>}
    {props.tools && compact && <div className="series-folder__custom-tools" inert={modal}>{props.tools}</div>}
    {props.children && <div className="series-folder__children" inert={modal}>{props.children}</div>}
    {menu && <Menu at={menu.at} label={groupNames[menu.group]} className="series-folder__menu" dismiss={()=>setMenu(null)}>
      {group==='file' && <>{item('open')}{item('properties')}{hasDelete && item('delete')}{extraItems}</>}
      {group==='edit' && editItems}
      {group==='view' && <>{viewItems}<hr/>{sortItems}<hr/>{item('refresh')}{!compact && item('pane')}</>}
      {group==='sort' && sortItems}
      {group==='tools' && <>{item('search')}{item('refresh')}{item('pane')}</>}
      {group==='help' && menuItem('about',{label:'关于资源管理器',run:()=>setAbout(true)})}
      {group==='organize' && <>{item('open')}{item('properties')}<hr/>{editItems}{extraItems}<hr/>{item('refresh')}{item('pane')}</>}
      {group==='context' && <>
        {menu.id ? <>{item('open')}{item('properties')}<hr/>{editItems}{extraItems}</> :
          <>{viewItems}<hr/>{sortItems}<hr/>{props.onPaste && item('paste')}{item('selectAll')}{item('refresh')}</>}
      </>}
    </Menu>}
    {confirmation && <ConfirmFiles action={confirmation} files={visible.filter(file=>confirmation.ids.includes(file.id))}
      confirm={confirmAction} cancel={()=>setConfirmation(null)}/>}
    {property && <FileProperties file={property} parent={basePath} detail={props.detail} close={()=>setProperty(null)}/>}
    {about && <div className="series-folder__confirm-shade"><div className="series-folder__confirm" role="dialog" aria-label="关于资源管理器">
      <header>关于资源管理器</header><p>Windows 资源管理器</p><p>{pathText(path)}</p>
      <footer><button autoFocus onClick={()=>setAbout(false)}>确定</button></footer>
    </div></div>}
  </section>;
}

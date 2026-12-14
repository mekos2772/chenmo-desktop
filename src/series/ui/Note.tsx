import { useLayoutEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import type { Effect, Facts } from '../core/types';
import type { NoteProps as ContractProps } from './contracts';
import { Menu, menuPosition, type MenuPosition } from './files/Menu';
import './files/note.css';

export interface NoteProps extends ContractProps {
  onSelectionCopy?: (text: string) => Effect | void;
}

function combine(first: Effect, second: Effect | void): Effect {
  if (!second) return first;
  const result = {...first, ...second, set: {...first.set, ...second.set}};
  for (const key of ['open', 'close'] as const) {
    if (first[key] && second[key]) result[key] = [first[key], second[key]].flat();
  }
  return result;
}

const menuLabels = {file:'文件(F)', edit:'编辑(E)', format:'格式(O)', view:'查看(V)', help:'帮助(H)'};
type MenuName = keyof typeof menuLabels;
type Dialog = 'saveAs' | 'new' | 'open' | 'about' | 'confirm';
type Destination = {open:string} | {create:true};
type Snapshot = {text: string; start: number; end: number};
const normalize = (text: string) => text.replace(/\r\n?/g, '\n');
const pathText = (path: string) => path.replaceAll('/', '\\');
const historyLimit = 100;

/** Only the document bound to this window participates in the shell's close
 * prompt. Never use ctx.focused here: other windows can receive focus while
 * the editor is mounted, including during a save-state restore. */
export function Note(props: NoteProps) {
  const {ctx, id:base, readOnly} = props;
  const root = useRef<HTMLElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const findInput = useRef<HTMLInputElement>(null);
  const [windowId, setWindowId] = useState(base);
  useLayoutEffect(() => {
    setWindowId(root.current?.closest<HTMLElement>('[data-window-id]')?.dataset.windowId || base);
  }, [base]);

  const facts = ctx.state.facts;
  const windowKey = `note.window.${windowId}`;
  const binding = facts[windowKey];
  const original = props.path?.split(/[\\/]/).at(-1)?.trim() || base;
  const directory = props.path?.match(/^(.*)[\\/][^\\/]*$/)?.[1] || '文档';
  const recent = ctx.list(`note.${base}.copies`);
  const copies = recent.map(name => ({name, id:`${base}.copy.${name}`}));
  const documents = [{name:original, id:base}, ...copies];
  const active = documents.find(doc => doc.id === binding) ?? documents[0];
  const activeId = active.id;
  const prefix = `note.${activeId}`;
  const draftKey = `${prefix}.draft`, savedKey = `${prefix}.saved`;
  const saved = normalize(ctx.str(savedKey, activeId === base ? props.text : ctx.str(prefix)));
  const value = normalize(ctx.str(draftKey, saved));
  const dirty = !readOnly && value !== saved;
  const path = activeId === base ? props.path || original : `${directory}\\${active.name}`;
  const clip = ctx.str('note.clipboard');
  const [menu, setMenu] = useState<{name:MenuName; at:MenuPosition} | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [destination, setDestination] = useState<Destination | null>(null);
  const [copyName, setCopyName] = useState('');
  const [error, setError] = useState('');
  const [find, setFind] = useState(false);
  const [findText, setFindText] = useState('');
  const [findError, setFindError] = useState('');
  const [wrap, setWrap] = useState(true);
  const [statusBar, setStatusBar] = useState(true);
  const [fontSize, setFontSize] = useState(14);
  const [selection, setSelection] = useState({start:0, end:0});
  const hasSelection = selection.start !== selection.end;
  const [undo, setUndo] = useState<Snapshot[]>([]);
  const [redo, setRedo] = useState<Snapshot[]>([]);
  const pendingSelection = useRef<{start:number; end:number} | null>(null);
  const returnFocus = useRef(false);
  const before = value.slice(0, selection.start).split('\n');
  const column = [...before.at(-1) ?? ''].length + 1;

  useLayoutEffect(() => {
    setUndo([]);
    setRedo([]);
    setSelection({start:0, end:0});
    setFind(false);
    setMenu(null);
    setDialog(null);
    pendingSelection.current = null;
    editor.current?.setSelectionRange(0, 0);
  }, [activeId]);

  useLayoutEffect(() => {
    const el = editor.current;
    const range = pendingSelection.current;
    if (!range || !el) return;
    pendingSelection.current = null;
    el.focus();
    el.setSelectionRange(range.start, range.end);
    setSelection(range);
  }, [value]);

  useLayoutEffect(() => {
    if (!dialog && returnFocus.current) {
      returnFocus.current = false;
      editor.current?.focus();
    }
  }, [dialog, activeId]);

  // Clear stale window mappings and redundant drafts from earlier saves, but
  // leave an empty string intact when it represents deletion of the document.
  useLayoutEffect(() => {
    const owner = root.current?.closest<HTMLElement>('[data-window-id]')?.dataset.windowId || base;
    if (owner !== windowId || ctx.paused) return;
    const set: Facts = {};
    if ((typeof binding === 'string' && binding !== activeId) || (binding == null && windowId !== base)) set[windowKey] = activeId;
    if (typeof facts[draftKey] === 'string' && value === saved) set[draftKey] = null;
    if (Object.keys(set).length) ctx.act({set});
  }, [ctx, base, windowId, binding, windowKey, activeId, draftKey, facts, value, saved]);

  function caretChanged() {
    const el = editor.current;
    if (el) setSelection({start:el.selectionStart, end:el.selectionEnd});
  }
  function selectRange(start:number, end = start) {
    const el = editor.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(start, end);
    setSelection({start, end});
  }
  function snapshot(): Snapshot {
    const el = editor.current;
    return {text:value, start:el?.selectionStart ?? 0, end:el?.selectionEnd ?? 0};
  }
  function commit(next:string, extra?:Effect) {
    const set = {[draftKey]:next === saved ? null : next, [windowKey]:activeId};
    ctx.act(combine({set}, extra));
    setFindError('');
  }
  function edit(next:string, previous:Snapshot, extra?:Effect) {
    if (readOnly) return;
    if (next === value) {
      if (extra) ctx.act(extra);
      return;
    }
    setUndo(stack => [...stack.slice(1-historyLimit), previous]);
    setRedo([]);
    commit(next, extra);
  }
  function history(forward:boolean) {
    const last = (forward ? redo : undo).at(-1);
    if (readOnly || !last) return;
    const current = snapshot();
    if (forward) {
      setRedo(redo.slice(0,-1));
      setUndo([...undo, current]);
    } else {
      setUndo(undo.slice(0,-1));
      setRedo([...redo, current]);
    }
    pendingSelection.current = {start:last.start, end:last.end};
    commit(last.text);
  }
  function replace(text:string, extra?:Effect) {
    if (readOnly) return;
    const previous = snapshot();
    const {start, end} = previous;
    const next = value.slice(0,start) + text + value.slice(end);
    const pos = start + text.length;
    if (next === value) selectRange(pos);
    else pendingSelection.current = {start:pos, end:pos};
    edit(next, previous, extra);
  }
  function copyEffect(text:string): Effect {
    return combine({set:{'note.clipboard':text}, log:'note.copy', detail:`复制了 ${text.length} 个字符`, target:activeId, sound:'click'}, props.onSelectionCopy?.(text));
  }
  function copy(cut = false) {
    const {start,end} = snapshot();
    if (start === end || (cut && readOnly)) return;
    const effect = copyEffect(value.slice(start,end));
    if (cut) replace('', effect);
    else {ctx.act(effect); selectRange(start, end);}
  }
  function paste() { if (clip && !readOnly) replace(normalize(clip)); }
  function clipboardEvent(event: ClipboardEvent<HTMLElement>) {
    // Native menu, touch selection, Ctrl+Insert and Shift+Insert paths. No
    // clipboardData or navigator.clipboard access, even in the preview.
    event.preventDefault();
    if (event.target === editor.current) {
      if (event.type === 'paste') paste();
      else copy(event.type === 'cut');
    } else if (event.target instanceof HTMLInputElement) inputClipboard(event.target,event.type);
  }
  function inputClipboard(input:HTMLInputElement, type:string) {
    const start = input.selectionStart ?? 0, end = input.selectionEnd ?? 0;
    if (type !== 'paste' && start !== end) ctx.act({set:{'note.clipboard':input.value.slice(start, end)}});
    if (type === 'copy' || (type === 'paste' && !clip)) return;
    input.setRangeText(type === 'paste' ? clip.replace(/[\r\n]/g,'') : '', start, end, 'end');
    if (input === findInput.current) setFindText(input.value);
    else setCopyName(input.value);
  }
  function saveEffect():Effect {
    const set:Facts = {[savedKey]:value, [draftKey]:null, [windowKey]:activeId};
    if (activeId !== base) set[prefix] = value;
    return combine({set, log:'note.saved', detail:`${pathText(path)}，${value.length} 字符`, target:activeId, sound:'click'}, props.onSave?.(value));
  }
  function save() {
    if (readOnly) return;
    ctx.act(saveEffect());
    editor.current?.focus();
  }
  function showDialog(next: Dialog | null) {
    setDialog(next);
    setMenu(null);
    setError('');
    if (next === 'saveAs') setCopyName(`${active.name.replace(/\.[^.]+$/,'')} - 副本.txt`);
    if (next === 'new') setCopyName('新建文本文档.txt');
    // The editor is inert until React removes the dialog from the DOM.
    if (next === null) returnFocus.current = true;
  }
  function saveCopy(event: FormEvent) {
    event.preventDefault();
    if (readOnly) return;
    const name = copyName.trim();
    if (!name || /[\\/:*?"<>|]|\.$/.test(name) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(name)) {
      setError('文件名无效。请换一个名称。');
      return;
    }
    const ext = name.lastIndexOf('.') > 0 ? name.slice(name.lastIndexOf('.')) : '';
    const stem = ext ? name.slice(0,-ext.length) : name;
    // Legacy saves also have a flat copy key. Prevent names like x.saved
    // from occupying the saved/draft key of a copy called x.
    const taken = new Set(documents.flatMap(doc => [doc.name, `${doc.name}.saved`, `${doc.name}.draft`].map(s => s.toLowerCase())));
    let clean = name;
    for (let n = 2; [clean, `${clean}.saved`, `${clean}.draft`].some(s => taken.has(s.toLowerCase())); n++) clean = `${stem} (${n})${ext}`;
    const id = `${base}.copy.${clean}`, text = dialog === 'new' ? '' : value;
    const set:Facts = {
      [`note.${base}.copies`]:[...recent, clean], [`note.${id}`]:text, [`note.${id}.saved`]:text,
      [`note.${id}.draft`]:null, [windowKey]:id, [draftKey]:null,
    };
    ctx.act(combine({set, log:'note.saved_as', detail:`${clean}，${text.length} 字符`, target:id, sound:'click'}, props.onSaveAs?.(clean,text)));
    showDialog(null);
  }
  function switchDocument(next:Destination, decision?:'save'|'discard') {
    if ('open' in next && next.open === activeId) {showDialog(null); return;}
    if (dirty && !decision) {setDestination(next); showDialog('confirm'); return;}
    const effect = decision === 'save' ? saveEffect() : decision === 'discard' ?
      {set:{[draftKey]:null}, log:'note.discard', target:activeId, detail:`放弃对 ${active.name} 的修改`} : undefined;
    if ('create' in next) {
      if (effect) ctx.act(effect);
      showDialog('new');
    } else {
      returnFocus.current = true;
      ctx.act(combine(effect ?? {}, {set:{[windowKey]:next.open}}));
      showDialog(null);
    }
    setDestination(null);
  }
  function close() {
    if (props.onClose) props.onClose();
    else ctx.close(windowId);
  }
  function showFind() {
    const {start,end} = snapshot();
    const term = value.slice(start,end);
    if (term && !term.includes('\n')) setFindText(term);
    setFindError('');
    setFind(true);
    if (find) findInput.current?.select();
  }
  function findNext(backward = false) {
    if (!findText) {showFind(); return;}
    const {start, end} = snapshot();
    const text = value.toLowerCase(), term = findText.toLowerCase();
    let index = backward ? text.slice(0,start).lastIndexOf(term) : text.indexOf(term,end);
    if (index < 0) index = backward ? text.lastIndexOf(term) : text.indexOf(term);
    if (index < 0) {setFindError(`找不到“${findText}”。`); return;}
    selectRange(index, index + findText.length);
    setFindError('');
  }
  function keyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && (dialog || find)) {
      event.preventDefault();
      if (dialog) showDialog(null);
      else {setFind(false); editor.current?.focus();}
      return;
    }
    const command = event.ctrlKey || event.metaKey, key = event.key.toLowerCase();
    if (command && event.target instanceof HTMLInputElement && ['x','c','v'].includes(key)) {
      event.preventDefault();
      inputClipboard(event.target, key === 'v' ? 'paste' : key === 'x' ? 'cut' : 'copy');
      return;
    }
    if (dialog) return;
    if (command && key === 'f') {event.preventDefault(); showFind(); return;}
    if (event.key === 'F3') {event.preventDefault(); findNext(event.shiftKey); return;}
    if (event.target instanceof HTMLInputElement || !command) return;
    const actions:Record<string, () => void> = {
      s:() => {if (!readOnly) {if (event.shiftKey) showDialog('saveAs'); else save();}},
      o:() => showDialog('open'), n:() => {if (!readOnly) switchDocument({create:true});},
      c:() => copy(), x:() => copy(true), v:paste, a:() => selectRange(0,value.length),
      z:() => history(event.shiftKey), y:() => history(true),
    };
    if (actions[key]) {event.preventDefault(); actions[key]();}
  }
  function menuButton(name: MenuName) {
    return <button type="button" key={name} data-menu-button={name} aria-expanded={menu?.name === name}
      onClick={e => {
        if (!root.current) return;
        caretChanged();
        setMenu(menu?.name === name ? null : {name, at:menuPosition(root.current, e.currentTarget)});
      }}>{menuLabels[name]}</button>;
  }
  function item(label:string, action:()=>void, disabled = false, shortcut = '') {
    return <button type="button" role="menuitem" disabled={disabled} onClick={action}>
      <span>{label}</span>{shortcut && <kbd>{shortcut}</kbd>}
    </button>;
  }
  const undoButton = <button type="button" aria-label="撤销" title="撤销 (Ctrl+Z)" onClick={() => history(false)} disabled={readOnly || !undo.length}>↶</button>;
  const redoButton = <button type="button" aria-label="重做" title="重做 (Ctrl+Y)" onClick={() => history(true)} disabled={readOnly || !redo.length}>↷</button>;

  return <section ref={root} className={`series-note series-note--${ctx.era}`} data-era={ctx.era} data-note-id={activeId}
    data-note-dirty={dirty} aria-label={`${active.name}${dirty ? '（未保存）' : ''}`} onKeyDown={keyDown}
    onCopy={clipboardEvent} onCut={clipboardEvent} onPaste={clipboardEvent} onDrop={event => event.preventDefault()}>
    {ctx.era === 'win11' && <div className="series-note__tab" inert={!!dialog}>
      <div role="tablist" aria-label="打开的文档">
        {documents.map(doc => <button type="button" role="tab" key={doc.id} aria-selected={activeId === doc.id}
          title={doc.name} onClick={() => switchDocument({open:doc.id})}>
          {doc.name}{dirty && activeId === doc.id ? ' •' : ''}
        </button>)}
      </div>
      {!readOnly && <button type="button" aria-label="新建标签" title="新建文档" onClick={() => switchDocument({create:true})}>＋</button>}
    </div>}
    <div className="series-note__menurow" inert={!!dialog}>
      {(Object.keys(menuLabels) as MenuName[]).map(menuButton)}
      {ctx.era === 'win11' && <div className="series-note__toolbar">{undoButton}{redoButton}</div>}
    </div>
    {menu && <Menu at={menu.at} label={menuLabels[menu.name]} className="series-note__menu" dismiss={() => setMenu(null)}>
      {menu.name === 'file' && <>
        {item('新建(N)…', () => switchDocument({create:true}), readOnly, 'Ctrl+N')}
        {item('打开(O)…', () => showDialog('open'), false, 'Ctrl+O')}
        {item('保存(S)', save, readOnly, 'Ctrl+S')}
        {item('另存为(A)…', () => showDialog('saveAs'), readOnly, 'Ctrl+Shift+S')}
        {!!copies.length && <div className="series-note__recent"><small>最近另存的文档</small>
          {copies.slice(-5).reverse().map(row => <button key={row.id} role="menuitem" onClick={() => switchDocument({open:row.id})}>{row.name}</button>)}
        </div>}
        <hr/>{item('关闭(X)', close, false, 'Alt+F4')}
      </>}
      {menu.name === 'edit' && <>
        {item('撤销(U)', () => history(false), readOnly || !undo.length, 'Ctrl+Z')}
        {item('重做(R)', () => history(true), readOnly || !redo.length, 'Ctrl+Y')}
        <hr/>{item('剪切(T)', () => copy(true), readOnly || !hasSelection, 'Ctrl+X')}
        {item('复制(C)', () => copy(), !hasSelection, 'Ctrl+C')}
        {item('粘贴(P)', paste, readOnly || !clip, 'Ctrl+V')}
        {item('删除(L)', () => replace(''), readOnly || !hasSelection, 'Del')}
        <hr/>{item('查找(F)…', showFind, false, 'Ctrl+F')}
        {item('查找下一个(N)', () => findNext(), false, 'F3')}
        {item('全选(A)', () => selectRange(0,value.length), !value.length, 'Ctrl+A')}
      </>}
      {menu.name === 'format' && <>
        {item(`${wrap ? '✓ ' : ''}自动换行(W)`, () => setWrap(!wrap))}
        <hr/>{item('增大字号', () => setFontSize(fontSize+2), fontSize >= 32)}
        {item('减小字号', () => setFontSize(fontSize-2), fontSize <= 10)}
        {item('默认字号', () => setFontSize(14), fontSize === 14)}
      </>}
      {menu.name === 'view' && item(`${statusBar ? '✓ ' : ''}状态栏(S)`, () => setStatusBar(!statusBar))}
      {menu.name === 'help' && item('关于记事本(A)', () => showDialog('about'))}
    </Menu>}
    {find && <form className="series-note__find" inert={!!dialog} onSubmit={e => {e.preventDefault(); findNext();}}>
      <label>查找：<input autoFocus ref={findInput} value={findText} onFocus={e => e.currentTarget.select()}
        onChange={e => {setFindText(e.target.value); setFindError('');}}/></label>
      <button type="button" onClick={() => findNext(true)} disabled={!findText}>上一个</button>
      <button type="submit" disabled={!findText}>查找下一个</button>
      <button type="button" onClick={() => {setFind(false); editor.current?.focus();}}>关闭</button>
      {findError && <span role="status">{findError}</span>}
    </form>}
    <div className="series-note__editor-wrap" inert={!!dialog}>
      <textarea ref={editor} className="series-note__editor" aria-label="文本编辑区" value={value} readOnly={readOnly}
        style={{fontSize}} wrap={wrap ? 'soft' : 'off'} spellCheck={false} autoCapitalize="off" autoCorrect="off"
        data-no-system-clipboard="true" onChange={e => {
          edit(e.currentTarget.value, {text:value, ...selection});
          caretChanged();
        }} onSelect={caretChanged} onClick={caretChanged} onContextMenu={event => {
          event.preventDefault();
          caretChanged();
          if (root.current) setMenu({name:'edit', at:menuPosition(root.current,event)});
        }}/>
      {props.children}
    </div>
    {statusBar && <footer className="series-note__status">
      <span>{readOnly ? '只读' : dirty ? '未保存' : '已保存'}</span>
      {activeId !== base && ctx.era !== 'win11' && <span className="series-note__filename" title={pathText(path)}>{active.name}</span>}
      <span>第 {before.length} 行，第 {column} 列</span>
      {(ctx.era === 'win10' || ctx.era === 'win11') && <span>Windows (CRLF)　　UTF-8</span>}
    </footer>}
    {dialog && <div className="series-note__shade">
      {(dialog === 'saveAs' || dialog === 'new') ? <form className="series-note__save-dialog" role="dialog" aria-modal="true"
        aria-label={dialog === 'new' ? '新建文档' : '另存为'} onSubmit={saveCopy}>
        <header>{dialog === 'new' ? '新建文档' : '另存为'}</header>
        <small>保存位置：{pathText(directory)}</small>
        <label>文件名：<input autoFocus maxLength={220} value={copyName} onFocus={e => e.currentTarget.select()}
          onChange={e => {setCopyName(e.target.value); setError('');}}/></label>
        {error && <span role="alert">{error}</span>}
        <footer><button type="submit">保存</button><button type="button" onClick={() => showDialog(null)}>取消</button></footer>
      </form> : <div className="series-note__save-dialog" role="dialog" aria-modal="true"
        aria-label={dialog === 'confirm' ? '保存更改' : dialog === 'about' ? '关于记事本' : '打开'}>
        {dialog === 'open' && <><header>打开</header><small>位置：{pathText(directory)}</small>
          <div className="series-note__documents">{documents.map(doc => <button key={doc.id} autoFocus={doc.id === activeId}
            onClick={() => switchDocument({open:doc.id})}>{doc.name}</button>)}</div>
          <footer><button onClick={() => showDialog(null)}>取消</button></footer></>}
        {dialog === 'confirm' && destination && <><header>记事本</header><div>是否保存对“{active.name}”的更改？</div>
          <footer><button autoFocus onClick={() => switchDocument(destination,'save')}>保存</button>
            <button onClick={() => switchDocument(destination,'discard')}>不保存</button>
            <button onClick={() => showDialog(null)}>取消</button></footer></>}
        {dialog === 'about' && <><header>关于记事本</header><div>记事本<br/>纯文本文档编辑器</div>
          <div>{pathText(path)}<br/>{value.split('\n').length} 行，{[...value].length} 个字符</div>
          <footer><button autoFocus onClick={() => showDialog(null)}>确定</button></footer></>}
      </div>}
    </div>}
  </section>;
}

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { KeyboardEvent } from 'react';
import type { NotepadProps } from './contracts';
import { EditorHistory, editorSnapshot, replaceEditorSelection } from './editorHistory';
import type { EditorSelection, EditorSnapshot } from './editorHistory';

// This clipboard belongs to the simulated desktop, never to the host browser.
let textClipboard = '';
const clipboardListeners = new Set<() => void>();
function subscribeClipboard(listener: () => void) {
  clipboardListeners.add(listener);
  return () => { clipboardListeners.delete(listener); };
}
function writeClipboard(text: string) {
  textClipboard = text;
  clipboardListeners.forEach(listener => listener());
}
function readClipboard() { return textClipboard; }

type AppMenu = 'file' | 'edit' | 'format' | 'view';
function snapshotOf(editor: HTMLTextAreaElement): EditorSnapshot {
  return editorSnapshot(editor.value, editor.selectionStart, editor.selectionEnd, editor.selectionDirection);
}

export function Notepad({ fileName, value, dirty, onChange, onSave, onSaveAs, onOpen, onNew, readOnly = false, revealEnd, externalGroup }: NotepadProps) {
  const appRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const composingRef = useRef(false);
  const pendingSelection = useRef<EditorSnapshot | null>(null);
  const previousRevealToken = useRef<string | undefined>(undefined);
  const pendingReveal = useRef<string | null>(null);
  const currentGroup = useRef<string | undefined>(undefined);
  const [history] = useState(() => new EditorHistory(editorSnapshot(value)));
  const [historyRevision, refreshHistory] = useState(0);
  const [menu, setMenu] = useState<AppMenu | null>(null);
  const [selection, setSelection] = useState<EditorSelection>(history.current);
  const [composing, setComposing] = useState(false);
  const [wordWrap, setWordWrap] = useState(true);
  const [showStatus, setShowStatus] = useState(true);
  const clipboard = useSyncExternalStore(subscribeClipboard, readClipboard, readClipboard);

  function rememberSelection(editor: HTMLTextAreaElement) {
    const next = snapshotOf(editor);
    if (history.current.value === next.value) history.updateSelection(next);
    setSelection(current => current.selectionStart === next.selectionStart && current.selectionEnd === next.selectionEnd
      && current.selectionDirection === next.selectionDirection ? current : next);
  }

  useLayoutEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    // A whole incoming sentence is one undo step, including an interrupted one.
    if (externalGroup && externalGroup !== currentGroup.current) history.beginGroup();
    if (history.current.value !== value) {
      if (externalGroup || currentGroup.current) history.record(editorSnapshot(value, value.length));
      else history.recordExternal(snapshotOf(editor));
      if (composingRef.current) history.beginGroup();
      refreshHistory(revision => revision + 1);
    }
    if (!externalGroup && currentGroup.current && !composingRef.current) history.endGroup();
    currentGroup.current = externalGroup;
    const pending = pendingSelection.current;
    if (pending && !composingRef.current) {
      if (pending.value === value) editor.setSelectionRange(pending.selectionStart, pending.selectionEnd, pending.selectionDirection);
      pendingSelection.current = null;
    }
    const next = snapshotOf(editor);
    setSelection(current => current.selectionStart === next.selectionStart && current.selectionEnd === next.selectionEnd
      && current.selectionDirection === next.selectionDirection ? current : next);
  }, [history, historyRevision, value, externalGroup]);

  useLayoutEffect(() => {
    if (previousRevealToken.current !== revealEnd) {
      previousRevealToken.current = revealEnd;
      pendingReveal.current = revealEnd || null;
    }
    if (!pendingReveal.current || composingRef.current) return;
    // Wait for the controlled value and the final IME input event to settle.
    // Ordinary value changes do not create another reveal request.
    const frame = window.requestAnimationFrame(() => {
      const editor = editorRef.current;
      if (!editor || editor.clientHeight === 0 || composingRef.current || pendingReveal.current !== revealEnd) return;
      const end = editor.value.length;
      editor.setSelectionRange(end, end, 'none');
      editor.scrollTop = editor.scrollHeight;
      if (editor.wrap === 'off') editor.scrollLeft = editor.scrollWidth;
      pendingSelection.current = null;
      const next = snapshotOf(editor);
      history.updateSelection(next);
      setSelection(next);
      pendingReveal.current = null;
    });
    // Check a retained request after every render, including a hidden window's restore.
    // A completed request stays cleared until its token changes.
    return () => window.cancelAnimationFrame(frame);
  });

  useEffect(() => {
    if (!menu) return;
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !appRef.current?.contains(event.target)) setMenu(null);
    }
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [menu]);

  function publish(next: EditorSnapshot) {
    pendingSelection.current = next;
    setSelection(next);
    refreshHistory(revision => revision + 1);
    editorRef.current?.focus({ preventScroll: true });
    onChange(next.value);
  }

  function moveHistory(direction: 'undo' | 'redo') {
    if (readOnly || composingRef.current) return;
    const editor = editorRef.current;
    if (editor) rememberSelection(editor);
    const next = direction === 'undo' ? history.undo() : history.redo();
    if (next) publish(next);
  }

  function replaceSelection(text: string, requireSelection = false) {
    const editor = editorRef.current;
    if (!editor || readOnly || composingRef.current) return;
    const before = snapshotOf(editor);
    if (requireSelection && before.selectionStart === before.selectionEnd) return;
    history.endGroup();
    history.updateSelection(before);
    const next = replaceEditorSelection(before, text);
    history.record(next);
    publish(next);
  }

  function copySelection(cut = false) {
    const editor = editorRef.current;
    if (!editor || composingRef.current || (cut && readOnly)) return;
    const selected = editor.value.slice(editor.selectionStart, editor.selectionEnd);
    if (!selected) return;
    writeClipboard(selected);
    if (cut) replaceSelection('', true);
  }

  function selectAll() {
    const editor = editorRef.current;
    if (!editor || composingRef.current) return;
    history.endGroup();
    editor.focus({ preventScroll: true });
    editor.setSelectionRange(0, editor.value.length);
    rememberSelection(editor);
  }

  function runMenu(action: () => void) {
    setMenu(null);
    action();
  }

  function editorKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (composingRef.current || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    history.endGroup();
    if ((!event.ctrlKey && !event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y' && key !== 'a') return;
    event.preventDefault();
    event.stopPropagation();
    if (key === 'a') selectAll();
    else moveHistory(key === 'y' || event.shiftKey ? 'redo' : 'undo');
  }

  const hasSelection = selection.selectionStart !== selection.selectionEnd;
  const caret = selection.selectionDirection === 'backward' ? selection.selectionStart : selection.selectionEnd;
  const lines = value.slice(0, caret).split('\n');

  return <div className="notepad-app" ref={appRef}
    onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setMenu(null);
    }}
    onKeyDown={event => {
      if (event.key === 'Escape' && menu && !composingRef.current && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {
        event.preventDefault();
        event.stopPropagation();
        setMenu(null);
        editorRef.current?.focus({ preventScroll: true });
      }
    }}>
    <div className="app-menu-bar" onMouseDown={event => { if (!composingRef.current) event.preventDefault(); }}>
      <button aria-haspopup="menu" aria-expanded={menu === 'file'} onClick={() => setMenu(current => current === 'file' ? null : 'file')}>文件(F)</button>
      <button aria-haspopup="menu" aria-expanded={menu === 'edit'} onClick={() => setMenu(current => current === 'edit' ? null : 'edit')}>编辑(E)</button>
      <button aria-haspopup="menu" aria-expanded={menu === 'format'} onClick={() => setMenu(current => current === 'format' ? null : 'format')}>格式(O)</button>
      <button aria-haspopup="menu" aria-expanded={menu === 'view'} onClick={() => setMenu(current => current === 'view' ? null : 'view')}>查看(V)</button>
      <button disabled>帮助(H)</button>
      {menu === 'file' && <div className="app-menu-dropdown" role="menu" aria-label="文件">
        <button disabled={!onNew || composing} onClick={() => runMenu(() => onNew?.())}>新建(N)</button>
        <button disabled={!onOpen || composing} onClick={() => runMenu(() => onOpen?.())}>打开(O)…</button>
        <button disabled={readOnly || composing} onClick={() => runMenu(onSave)}>保存(S)　Ctrl+S</button>
        <button disabled={composing} onClick={() => runMenu(onSaveAs)}>另存为(A)…</button>
      </div>}
      {menu === 'edit' && <div className="app-menu-dropdown" role="menu" aria-label="编辑">
        <button disabled={readOnly || composing || !history.canUndo} onClick={() => runMenu(() => moveHistory('undo'))}>撤销(U)　Ctrl+Z</button>
        <button disabled={readOnly || composing || !history.canRedo} onClick={() => runMenu(() => moveHistory('redo'))}>重做(R)　Ctrl+Y</button>
        <button disabled={readOnly || composing || !hasSelection} onClick={() => runMenu(() => copySelection(true))}>剪切(T)　Ctrl+X</button>
        <button disabled={composing || !hasSelection} onClick={() => runMenu(() => copySelection())}>复制(C)　Ctrl+C</button>
        <button disabled={readOnly || composing || !clipboard} onClick={() => runMenu(() => replaceSelection(clipboard))}>粘贴(P)　Ctrl+V</button>
        <button disabled={readOnly || composing || !hasSelection} onClick={() => runMenu(() => replaceSelection('', true))}>删除(L)　Del</button>
        <button disabled={composing || !value} onClick={() => runMenu(selectAll)}>全选(A)　Ctrl+A</button>
      </div>}
      {menu === 'format' && <div className="app-menu-dropdown" role="menu" aria-label="格式">
        <button role="menuitemcheckbox" aria-checked={wordWrap} onClick={() => runMenu(() => setWordWrap(current => !current))}>{wordWrap ? '✓ ' : ''}自动换行(W)</button>
      </div>}
      {menu === 'view' && <div className="app-menu-dropdown" role="menu" aria-label="查看">
        <button role="menuitemcheckbox" aria-checked={showStatus} onClick={() => runMenu(() => setShowStatus(current => !current))}>{showStatus ? '✓ ' : ''}状态栏(S)</button>
      </div>}
    </div>
    <textarea ref={editorRef} className="notepad-editor" aria-label={fileName} spellCheck={false}
      readOnly={readOnly} value={value} wrap={wordWrap ? 'soft' : 'off'}
      style={{ whiteSpace: wordWrap ? 'pre-wrap' : 'pre', overflowWrap: wordWrap ? 'break-word' : 'normal' }}
      onChange={event => {
        const next = snapshotOf(event.currentTarget);
        if (currentGroup.current && !composingRef.current) history.endGroup();
        history.record(next);
        setSelection(next);
        refreshHistory(revision => revision + 1);
        onChange(next.value);
      }}
      onBeforeInput={event => rememberSelection(event.currentTarget)}
      onSelect={event => rememberSelection(event.currentTarget)}
      onClick={event => { rememberSelection(event.currentTarget); setMenu(null); }}
      onPointerDown={() => { if (!composingRef.current) history.endGroup(); }}
      onKeyDown={editorKeyDown}
      onKeyUp={event => rememberSelection(event.currentTarget)}
      onCompositionStart={event => {
        composingRef.current = true;
        setComposing(true);
        rememberSelection(event.currentTarget);
        history.beginGroup();
      }}
      onCompositionEnd={event => {
        composingRef.current = false;
        setComposing(false);
        rememberSelection(event.currentTarget);
        // Keep the group until the next key/command: final input can follow compositionend.
      }}
      onCopy={event => { event.preventDefault(); event.stopPropagation(); copySelection(); }}
      onCut={event => { event.preventDefault(); event.stopPropagation(); copySelection(true); }}
      onPaste={event => {
        event.preventDefault();
        event.stopPropagation();
        if (textClipboard) replaceSelection(textClipboard);
      }} />
    {showStatus && <div className="notepad-status"><span>{dirty ? '未保存' : '就绪'}</span><span>第 {lines.length} 行，第 {(lines[lines.length - 1] ?? '').length + 1} 列</span></div>}
  </div>;
}

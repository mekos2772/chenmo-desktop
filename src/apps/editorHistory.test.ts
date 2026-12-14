import { describe, expect, it } from 'vitest';
import { EditorHistory, editorSnapshot, replaceEditorSelection } from './editorHistory';

describe('Notepad controlled edit history', () => {
  it('undoes and redoes text with the real replacement selection and caret', () => {
    const before = editorSnapshot('alpha beta gamma', 6, 10, 'backward');
    const history = new EditorHistory(before);
    const pasted = replaceEditorSelection(before, 'one\r\ntwo');
    expect(pasted).toEqual(editorSnapshot('alpha one\ntwo gamma', 13));
    history.record(pasted);
    expect(history.undo()).toEqual(before);
    expect(history.redo()).toEqual(pasted);
  });

  it('deletes only selected text and inserts at a collapsed caret', () => {
    expect(replaceEditorSelection(editorSnapshot('ABCDE', 1, 4), '')).toEqual(editorSnapshot('AE', 1));
    expect(replaceEditorSelection(editorSnapshot('ABCDE', 2), 'xy')).toEqual(editorSnapshot('ABxyCDE', 4));
  });

  it('keeps player edits before an external controlled value and makes both undoable', () => {
    const history = new EditorHistory(editorSnapshot('initial', 7));
    history.record(editorSnapshot('initial player', 14));
    history.recordExternal(editorSnapshot('initial player\nexternal', 14));
    expect(history.undo()?.value).toBe('initial player');
    expect(history.undo()?.value).toBe('initial');
    expect(history.redo()?.value).toBe('initial player');
    expect(history.redo()?.value).toBe('initial player\nexternal');
  });

  it('does not duplicate echoed values or erase redo after saving the same text', () => {
    const history = new EditorHistory(editorSnapshot('a'));
    history.record(editorSnapshot('ab', 2));
    expect(history.recordExternal(editorSnapshot('ab', 1))).toBe(false);
    expect(history.undo()?.value).toBe('a');
    expect(history.recordExternal(editorSnapshot('a'))).toBe(false);
    expect(history.canRedo).toBe(true);
    expect(history.redo()?.value).toBe('ab');
    expect(history.undo()?.value).toBe('a');
    expect(history.undo()).toBeUndefined();
  });

  it('drops stale redo after either a new input branch or an external replacement', () => {
    const history = new EditorHistory(editorSnapshot(''));
    history.record(editorSnapshot('first'));
    history.record(editorSnapshot('second'));
    history.undo();
    history.record(editorSnapshot('new input'));
    expect(history.redo()).toBeUndefined();
    history.undo();
    history.recordExternal(editorSnapshot('external'));
    expect(history.redo()).toBeUndefined();
    expect(history.undo()?.value).toBe('first');
    expect(history.undo()?.value).toBe('');
  });

  it('groups IME updates including the final input and keeps external text separate', () => {
    const history = new EditorHistory(editorSnapshot('prefix', 6));
    history.beginGroup();
    history.record(editorSnapshot('prefixn', 7));
    history.record(editorSnapshot('prefixni', 8));
    history.record(editorSnapshot('prefix你', 7));
    history.endGroup();
    expect(history.undo()?.value).toBe('prefix');
    expect(history.redo()?.value).toBe('prefix你');
    history.beginGroup();
    history.record(editorSnapshot('prefix你好', 8));
    history.recordExternal(editorSnapshot('prefix你好\nexternal', 8));
    expect(history.undo()?.value).toBe('prefix你好');
    expect(history.undo()?.value).toBe('prefix你');
  });

  it('does not leave an undo step when an IME composition is cancelled', () => {
    const history = new EditorHistory(editorSnapshot('text', 4));
    history.beginGroup();
    history.record(editorSnapshot('textn', 5));
    history.record(editorSnapshot('text', 4));
    history.endGroup();
    expect(history.canUndo).toBe(false);
  });

  it('retains the most recent undo states within its memory bound', () => {
    const history = new EditorHistory(editorSnapshot('0'), 3);
    for (const value of ['1', '2', '3', '4']) history.record(editorSnapshot(value));
    expect(history.undo()?.value).toBe('3');
    expect(history.undo()?.value).toBe('2');
    expect(history.undo()).toBeUndefined();
    expect(history.redo()?.value).toBe('3');
  });
});

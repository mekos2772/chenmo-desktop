export interface EditorSelection {
  selectionStart: number;
  selectionEnd: number;
  selectionDirection: 'forward' | 'backward' | 'none';
}

export interface EditorSnapshot extends EditorSelection {
  value: string;
}

export function editorSnapshot(
  value: string,
  start = 0,
  end = start,
  direction: EditorSelection['selectionDirection'] = 'none',
): EditorSnapshot {
  const selectionStart = Math.max(0, Math.min(start, value.length));
  return {
    value,
    selectionStart,
    selectionEnd: Math.max(selectionStart, Math.min(end, value.length)),
    selectionDirection: direction,
  };
}

export function replaceEditorSelection(snapshot: EditorSnapshot, replacement: string): EditorSnapshot {
  const text = replacement.replace(/\r\n?/g, '\n');
  const value = snapshot.value.slice(0, snapshot.selectionStart) + text + snapshot.value.slice(snapshot.selectionEnd);
  return editorSnapshot(value, snapshot.selectionStart + text.length);
}

/** Text and DOM selection travel together; saving never changes this history. */
export class EditorHistory {
  private entries: EditorSnapshot[];
  private index = 0;
  private groupStart: number | null = null;
  private readonly capacity: number;

  constructor(initial: EditorSnapshot, capacity = 200) {
    this.entries = [initial];
    this.capacity = Math.max(2, capacity);
  }

  get current(): EditorSnapshot { return this.entries[this.index]; }
  get canUndo(): boolean { return this.index > 0; }
  get canRedo(): boolean { return this.index < this.entries.length - 1; }

  updateSelection(selection: EditorSelection): void {
    this.entries[this.index] = editorSnapshot(this.current.value, selection.selectionStart, selection.selectionEnd, selection.selectionDirection);
  }

  beginGroup(): void { this.groupStart = this.index; }
  endGroup(): void { this.groupStart = null; }

  record(next: EditorSnapshot): boolean {
    if (next.value === this.current.value) {
      this.updateSelection(next);
      return false;
    }
    if (this.groupStart !== null && this.index > this.groupStart) {
      this.entries[this.index] = next;
    } else {
      this.entries = this.entries.slice(0, this.index + 1);
      this.entries.push(next);
      this.index += 1;
    }
    // Cancelling an IME composition should not leave an empty undo step.
    if (this.groupStart !== null && next.value === this.entries[this.groupStart].value) {
      this.index = this.groupStart;
      this.entries = this.entries.slice(0, this.index + 1);
      this.entries[this.index] = next;
    }
    const overflow = this.entries.length - this.capacity;
    if (overflow > 0) {
      this.entries.splice(0, overflow);
      this.index -= overflow;
      if (this.groupStart !== null) this.groupStart = Math.max(0, this.groupStart - overflow);
    }
    return true;
  }

  recordExternal(next: EditorSnapshot): boolean {
    this.endGroup();
    return this.record(next);
  }

  undo(): EditorSnapshot | undefined {
    this.endGroup();
    if (!this.canUndo) return undefined;
    this.index -= 1;
    return this.current;
  }

  redo(): EditorSnapshot | undefined {
    this.endGroup();
    if (!this.canRedo) return undefined;
    this.index += 1;
    return this.current;
  }
}

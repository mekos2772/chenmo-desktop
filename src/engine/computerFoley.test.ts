import { describe, expect, it } from 'vitest';
import { isTypingKey } from './computerFoley';
const key = (value: string, patch = {}) => ({ key: value, code: '', ctrlKey: false, metaKey: false, altKey: false, ...patch });
describe('physical typing sound filter', () => {
  it('includes actual edits and IME letter keys', () => {
    for (const value of ['a', '中', ' ', 'Enter', 'Backspace', 'Delete']) expect(isTypingKey(key(value))).toBe(true);
    expect(isTypingKey(key('Process', { code: 'KeyN' }))).toBe(true);
  });
  it('excludes modifier keys, navigation and clipboard shortcuts', () => {
    for (const value of ['Shift', 'Control', 'Meta', 'Escape', 'F1', 'ArrowLeft', 'Process']) expect(isTypingKey(key(value))).toBe(false);
    expect(isTypingKey(key('v', { metaKey: true }))).toBe(false);
    expect(isTypingKey(key('s', { ctrlKey: true }))).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import type { StoryState } from '../core/types';
import {
  ENDING_EVIDENCE_KEYS, RECOVERY_FILES, buildRecoveryStartFacts, canReadRecoveryFile,
  cleanupResult, endingStatus, formatEventDetail, getCurrentEntries, makeRecoverySnapshotRow,
  parseEventSnapshot, recoverySnapshotText,
} from './model';

function makeState(overrides: Partial<StoryState> = {}): StoryState {
  return {
    schema: 1,
    run: 'recovery-test',
    revision: 1,
    chapter: 9,
    at: '2026-06-09T18:10:00+08:00',
    elapsed: 0,
    facts: {},
    volume: { id: 'old-disk', label: '照片', connected: false, files: [], anchor: 'old' },
    online: true,
    events: [],
    threads: {},
    windows: [],
    queue: [],
    muted: false,
    volumeLevel: 0.8,
    captions: false,
    gentle: false,
    ...overrides,
  };
}

describe('recovery file and event source boundaries', () => {
  it('only shows actual current events above the cleared sequence', () => {
    const state = makeState({
      facts: { 'system.lastClearedSeq': 4 },
      events: [
        { seq: 2, chapter: 7, at: '2026-06-09T16:00:00+08:00', actor: 'player', type: 'old', detail: 'cleared' },
        { seq: 5, chapter: 8, at: '2026-06-09T16:31:00+08:00', actor: 'system', type: 'c8.recovery.session', detail: 'actual' },
      ],
    });
    expect(getCurrentEntries(state).map((entry) => entry.type)).toEqual(['c8.recovery.session']);
  });

  it('keeps only separately stored exported snapshots after live logs clear', () => {
    const exported = [{ seq: 3, chapter: 7, at: '2026-06-09T16:00:00+08:00', actor: 'player' as const, type: 'saved', detail: 'real event' }];
    const state = makeState({
      facts: {
        'system.logCleared': true,
        'system.lastClearedSeq': 3,
        'c8.recovery.indexSnapshot': JSON.stringify(exported),
        'c8.recovery.sessionSnapshot': JSON.stringify(exported),
      },
      events: [],
    });
    expect(getCurrentEntries(state)).toEqual([]);
    expect(canReadRecoveryFile(state, 'recovery-index')).toBe(true);
    expect(parseEventSnapshot(recoverySnapshotText(state, 'recovery-index'))).toEqual(exported);
    const deleted = { ...state, facts: { ...state.facts, 'c8.recovery.deletedFiles': ['recovery-index'] } };
    expect(canReadRecoveryFile(deleted, 'recovery-index')).toBe(false);
    expect(recoverySnapshotText(deleted, 'recovery-index')).toBeUndefined();
  });

  it('never creates file bodies for the two recovery exports', () => {
    expect(RECOVERY_FILES.find((file) => file.id === 'recovery-index')?.body).toBeUndefined();
    expect(RECOVERY_FILES.find((file) => file.id === 'session-2008')?.body).toBeUndefined();
    expect(parseEventSnapshot('not-json')).toEqual([]);
  });

  it('formats structured details without exposing JSON braces', () => {
    expect(formatEventDetail('{"action":"opened","path":"C:\\\\Windows.old"}'))
      .toBe('操作：opened；路径：C:\\Windows.old');
    expect(formatEventDetail('{broken')).toBe('记录内容无法以文字形式显示。');
  });
});

describe('storage intent and ending confirmation', () => {
  it('never includes the old installation in ordinary cleanup results', () => {
    expect(cleanupResult(['temporary', 'old-installation'], [])).toEqual({
      requested: ['temporary', 'old-installation'],
      ordinary: ['temporary'],
      legacyRequested: true,
      recycleRequested: false,
      freedMB: 684,
    });
  });

  it('requires all six recorded facts and a player-initiated second-stage choice', () => {
    const facts = Object.fromEntries(ENDING_EVIDENCE_KEYS.map((key) => [key, true]));
    const ready = makeState({ facts: { ...facts, 'c9.confirming': 'clean' } });
    expect(endingStatus(ready, 'clean').allowed).toBe(true);
    expect(endingStatus(ready, 'clean', 'system').allowed).toBe(false);
    expect(endingStatus(makeState({ facts }), 'clean').allowed).toBe(false);
    expect(endingStatus(makeState({ facts: { ...facts, 'c9.confirming': 'restore' } }), 'clean').allowed).toBe(false);
  });

  it('stores no event- or file-derived exports beyond actual events at migration', () => {
    const state = makeState({
      chapter: 8,
      at: '2026-06-09T16:30:00+08:00',
      events: [{ seq: 11, chapter: 7, at: '2026-06-09T16:20:00+08:00', actor: 'system', type: 'volume.migration', detail: 'actual migration' }],
    });
    const facts = buildRecoveryStartFacts(state);
    const snapshot = parseEventSnapshot(String(facts['c8.recovery.indexSnapshot']));
    expect(snapshot.map((entry) => entry.type)).toEqual(['volume.migration', 'c8.recovery.session']);
    expect(snapshot[1]).toEqual(makeRecoverySnapshotRow(state));
    expect(snapshot.some((entry) => entry.detail.includes('求救') && !state.events.some((row) => row.detail === entry.detail))).toBe(false);
  });
});

import { expect, it } from 'vitest';
import { CH1_CLASS_MEMBERS } from './classRoster';
import { initialComputerSnapshot } from '../../engine/computerStore';
import { getOoGroupMembers } from '../../engine/computerTypes';
it('shows a full class with consistent online and sleeping members, including offline and late saves', () => {
  const state = initialComputerSnapshot().oo;
  expect(CH1_CLASS_MEMBERS).toHaveLength(46);
  expect(new Set(CH1_CLASS_MEMBERS.map(member => member.id)).size).toBe(46);
  expect(new Set(CH1_CLASS_MEMBERS.map(member => member.name)).size).toBe(46);
  expect(CH1_CLASS_MEMBERS.filter(member => member.contact).map(member => member.name)).toEqual(['许老师', '陈默', '大勇', '陶晓雯', '郭磊']);
  expect(getOoGroupMembers(state, CH1_CLASS_MEMBERS).filter(member => member.online)).toHaveLength(0);
  state.phase = 'online'; state.contacts = { teacher: true, akai: true, wanghao: true, xiaoyu: true };
  expect(getOoGroupMembers(state, CH1_CLASS_MEMBERS).filter(member => member.online)).toHaveLength(13);
  state.story = { version: 1, definitionId: 'ch1-life-v1', elapsedMs: 500000, firedCueIds: [], completedCues: {}, pending: [], attachmentSentAt: {}, usedReplyIds: [], usedReplyGroups: [], availableReplies: [] };
  state.contacts = { teacher: false, akai: false, wanghao: false, xiaoyu: false };
  expect(getOoGroupMembers(state, CH1_CLASS_MEMBERS).filter(member => member.online).map(member => member.name)).toEqual(['陈默']);
});

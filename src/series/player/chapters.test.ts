import {describe,expect,it} from 'vitest';
import {emptyStory} from '../core/story';
import type {Chapter,StoryState} from '../core/types';
import {chapters,dateParts,intermission,opening} from './chapters';

const sequence:[Chapter,...Chapter[]]=[2,3,4,5,6,7,8,9];
const eras=['xp','win7','win7','win8','win10','win10','win11','win11'];

function state(chapter:Chapter,patch:Partial<StoryState>={}){
  return {...emptyStory('chapter-test'),chapter,...patch};
}

describe('chapter openings and system changes',()=>{
  it('gives all eight chapters a dated, device-specific opening',()=>{
    for(const [index,chapter] of sequence.entries()){
      const scene=opening(state(chapter));
      expect(scene.fresh).toBe(true);
      expect(scene.era).toBe(eras[index]);
      expect(scene.title).toBe(chapters[chapter].title);
      expect(scene.at).toBe(chapters[chapter].start);
      expect(scene.date).toMatch(/^\d+ 月 \d+ 日$/);
      expect(scene.time).toMatch(/^\d\d:\d\d$/);
    }
  });

  it('keeps a continue point on the same machine and in-story minute',()=>{
    const saved=state(6,{revision:12,at:'2022-09-16T15:20:00+08:00',elapsed:61_000,facts:{'c6.phase':'work22'}});
    const scene=opening(saved);
    expect(scene.fresh).toBe(false);
    expect(scene.at).toBe('2022-09-16T15:21:01+08:00');
    expect(scene.era).toBe('win10');
    expect(scene.place).toBe('办公室');
    expect(opening({...saved,at:'2022-09-16T20:23:00+08:00',facts:{'c6.phase':'night22'}}).place).toBe('家里');
  });

  it('describes the Win10-to-Win11 restart as the same afternoon',()=>{
    const scene=opening(state(7,{revision:98,finished:true}));
    expect(scene.interval).toBe('同一天下午');
    expect(scene.at).toBe('2026-06-09T16:30');
    expect(scene.line).toContain('还在重启');
    expect(scene.line).not.toContain('孙姐刚才打来电话');
    expect(scene.era).toBe('win11');
  });

  it('does not imply the late photo has arrived before it is found',()=>{
    const waiting=opening(state(9));
    const received=opening(state(9,{facts:{'c8.cameraFound':true}}));
    expect(waiting.line).toContain('还在等方晴传那张照片');
    expect(received.line).toBe(chapters[9].line);
  });

  it('formats chapter dates without relying on the host time zone',()=>{
    expect(dateParts('2026-06-09T16:30').weekday).toBe('星期二');
  });
});

describe('visible same-machine time jumps',()=>{
  it('adds a brief date card for the XP and Win7 mornings',()=>{
    expect(intermission(state(2),{at:'2008-06-09T09:27:00+08:00',log:'session.morning'})).toEqual({
      at:'2008-06-09T09:27:00+08:00',label:'天亮以后',duration:3300,
    });
    expect(intermission(state(4),{at:'2012-05-24T09:18:00+08:00',log:'session.morning'})).toEqual({
      at:'2012-05-24T09:18:00+08:00',label:'第二天早上',duration:3300,
    });
  });

  it('shows each calendar jump in chapter six but not ordinary messages',()=>{
    const phases=['night22','fade22','weekend24','june26'];
    const labels=['下班回到家','四天后','两年后的周末','雨停以后'];
    for(const [index,phase] of phases.entries()){
      const card=intermission(state(6),{at:`${2022+index}-09-16T18:00:00+08:00`,log:'c6.calendar.advance',set:{'c6.phase':phase}});
      expect(card?.label).toBe(labels[index]);
    }
    expect(intermission(state(6),{at:'2022-09-16T15:22:00+08:00',log:'message.received'})).toBeUndefined();
  });
});

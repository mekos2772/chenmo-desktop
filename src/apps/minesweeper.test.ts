import { describe, expect, it } from 'vitest';
import { createMinesweeperState, revealMineCell, toggleMineFlag } from './minesweeper';
describe('Minesweeper logic',()=>{
 it('creates an empty 9 by 9 board',()=>{const s=createMinesweeperState();expect(s.cells).toHaveLength(81);expect(s.mineCount).toBe(10);});
 it('keeps the first click and its neighbors safe',()=>{const s=revealMineCell(createMinesweeperState(),40,()=>0.4);expect(s.status).toBe('playing');for(const i of [30,31,32,39,40,41,48,49,50])expect(s.cells[i].mine).toBe(false);});
 it('flags and unflags one covered cell',()=>{const s=createMinesweeperState();const flagged=toggleMineFlag(s,5);expect(flagged.flags).toBe(1);expect(flagged.cells[5].flagged).toBe(true);const cleared=toggleMineFlag(flagged,5);expect(cleared.flags).toBe(0);expect(cleared.cells[5].flagged).toBe(false);});
 it('does not start the clock or place mines by clicking a flag',()=>{const flagged=toggleMineFlag(createMinesweeperState(),5);expect(revealMineCell(flagged,5)).toBe(flagged);});
 it('does not change an invalid cell index',()=>{const s=createMinesweeperState();expect(revealMineCell(s,-1)).toBe(s);});
});

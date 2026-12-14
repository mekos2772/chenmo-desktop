import type { ComputerSnapshot } from '../../engine/computerTypes';

export function getEveningMood(computer: ComputerSnapshot, gameTimeMs: number, diaryPhase: string): 'evening' | 'late' | 'alone' | 'uneasy' {
  if (diaryPhase === 'completed') return 'uneasy';
  if (computer.oo.story?.completedCues['akai-goodnight'] !== undefined || gameTimeMs >= 9 * 60_000) return 'alone';
  if (gameTimeMs >= 4 * 60_000) return 'late';
  return 'evening';
}

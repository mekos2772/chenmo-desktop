/** A gesture in the virtual chat field. No text, key codes or device input. */
export class Cadence {
  private last = -Infinity;
  private gaps: number[] = [];
  private next = 0;
  private start = Infinity;
  private pulse = 0;
  private playing = false;

  edit(now: number) {
    const gap = now - this.last;
    if (gap < 65) return;
    if (gap > 680 || this.playing) this.gaps = [];
    else this.gaps = [...this.gaps.slice(-2), Math.min(600, Math.max(100, Math.round(gap / 50) * 50))];
    this.last = now;
    this.next = 0;
    this.start = now + 860;
    this.pulse = this.start;
    this.playing = false;
    return this.gaps.length % 3;
  }

  sample(now: number) {
    const offset = now - this.start;
    const active = offset >= 0 && this.gaps.length > 0;
    const tap = active && this.next <= this.gaps.length && now >= this.pulse ? this.next++ : undefined;
    if (tap !== undefined) {
      this.playing = true;
      this.pulse += this.gaps[tap] ?? 0;
    }
    const depth = active ? Math.min(1, offset / 380, Math.max(0,(this.pulse + 780 - now) / 370)) : 0;
    return { depth, tap, gaps: tap === 0 ? [...this.gaps] : undefined, typing: now - this.last < 650 };
  }
}

export function replyTimings(gaps?: number[]): number[] {
  if (!gaps?.length) return [155,305,645,785,930,1120];
  const duration = gaps.reduce((sum,gap) => sum + gap,0);
  const scale = Math.min(1, 800 / duration);
  let due = 0;
  return Array.from({length:6}, (_,i) => {
    due += i < gaps.length ? Math.round(gaps[i]*scale) : i === gaps.length ? 310 : 145;
    return due;
  });
}

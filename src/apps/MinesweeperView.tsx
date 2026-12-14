import { useEffect, useState } from 'react';
import { createMinesweeperState, revealMineCell, resetMinesweeper, tickMinesweeper, toggleMineFlag, type MinesweeperState } from './minesweeper';

/** Pixel-exact Windows XP winmine.exe sprites. */
const SPRITE_BASE = new URL('assets/themes/xp/mines-original/', document.baseURI).toString();
const sprite = (file: string) => SPRITE_BASE + file;

function LedDisplay({ value }: { value: string }) {
  return (
    <span className="mines-led" aria-hidden="true">
      {value.split('').map((character, index) => (
        <img key={index} src={sprite(character === '-' ? 'digit-minus.png' : 'digit-' + character + '.png')} alt="" draggable={false} />
      ))}
    </span>
  );
}

export function MinesweeperView({ clock, progress }: {
  clock: Pick<import('../engine/gameClock').GameClock, 'schedule'>;
  progress: React.RefObject<MinesweeperState | undefined>;
}) {
  const [game, setGame] = useState<MinesweeperState>(() => progress.current ?? createMinesweeperState());
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => { progress.current = game; }, [game, progress]);
  useEffect(() => {
    if (game.status !== 'playing') return;
    const tick = () => {
      setGame(tickMinesweeper);
      cancel = clock.schedule(1000, tick);
    };
    let cancel = clock.schedule(1000, tick);
    return () => cancel();
  }, [clock, game.status]);

  const remaining = Math.max(-99, game.mineCount - game.flags);
  const remainingDisplay = remaining < 0 ? '-' + String(Math.abs(remaining)).padStart(2, '0') : String(remaining).padStart(3, '0');
  const face = game.status === 'won' ? 'face-won.png' : game.status === 'lost' ? 'face-lost.png' : 'face-normal.png';

  return <div className="mines-shell" onClick={() => menuOpen && setMenuOpen(false)}>
    <div className="app-menu-bar">
      <button onClick={(event) => { event.stopPropagation(); setMenuOpen((value) => !value); }}>游戏(G)</button>
      <button disabled>帮助(H)</button>
      {menuOpen && <div className="app-menu-dropdown" onClick={(event) => event.stopPropagation()}>
        <button onClick={() => { setGame(resetMinesweeper(game)); setMenuOpen(false); }}>开局(N)　F2</button>
      </div>}
    </div>
    <div className="mines-app">
      <div className="mines-frame">
        <div className="mines-toolbar">
          <LedDisplay value={remainingDisplay} />
          <button className="mines-face" onClick={() => setGame(resetMinesweeper(game))} aria-label="重新开始">
            <img src={sprite(face)} width={24} height={24} alt="" draggable={false} />
          </button>
          <LedDisplay value={String(Math.min(game.elapsedSeconds, 999)).padStart(3, '0')} />
        </div>
        <div className="mines-grid" role="grid" aria-label="扫雷">
          {game.cells.map((cell, index) => {
            const covered = !cell.revealed;
            let content: React.ReactNode = <img src={sprite('tile-covered.png')} width={16} height={16} alt="" draggable={false} />;
            let extra = '';
            if (covered) {
              if (cell.flagged) content = <img src={sprite('tile-flag.png')} width={16} height={16} alt="" draggable={false} />;
            } else if (cell.mine) {
              content = <img src={sprite('tile-mine.png')} width={16} height={16} alt="" draggable={false} />;
            } else if (cell.adjacent) {
              content = <img src={sprite('tile-' + cell.adjacent + '.png')} width={16} height={16} alt="" draggable={false} />;
            } else {
              extra = 'blank';
              content = <img src={sprite('tile-blank.png')} width={16} height={16} alt="" draggable={false} />;
            }
            return <button key={index} role="gridcell"
              aria-label={'第 ' + (index + 1) + ' 格' + (cell.flagged ? '（已插旗）' : '')}
              className={'mine-cell ' + (cell.revealed ? 'revealed ' : '') + extra}
              onClick={() => setGame((current) => revealMineCell(current, index))}
              onContextMenu={(event) => { event.preventDefault(); setGame((current) => toggleMineFlag(current, index)); }}>
              {content}
            </button>;
          })}
        </div>
      </div>
      {game.status === 'won' && <p className="mines-result sr-only" role="status">扫雷成功！</p>}
      {game.status === 'lost' && <p className="mines-result sr-only" role="status">游戏结束</p>}
    </div>
  </div>;
}

import { createRoot } from 'react-dom/client';
import { emptyStory } from '../../../src/series/core/story';
import { Computer } from '../../../src/series/player/Computer';
import { Shell } from '../../../src/series/shell/Shell';
import { chapter6, chapter7 } from '../../../src/series/sync/episodes';
import { episodes } from '../../../src/series/recovery/episodes';
import '../../../src/styles.css';
import '../../../src/series/player/player.css';

const initial = emptyStory('sync-rehearsal');
initial.chapter = 5;
initial.volume.anchor = 'disk';
initial.revision = 2;
initial.finished = true;
const root = createRoot(document.getElementById('root')!);
let session = 0;
function run(state: typeof initial, index: number, begin = true) {
  const episode = [chapter6, chapter7, episodes[0]][index];
  root.render(<Computer key={++session} state={state} episode={episode} Shell={Shell} begin={begin} onLeave={s => {
    // The only checkpoint is the snapshot supplied by the game's normal exit.
    // A premature shutdown resumes the same episode without replaying start().
    const f = s.facts;
    console.info('sync-exit', JSON.stringify({ chapter: s.chapter, finished: !!s.finished, anchor: s.volume.anchor,
      year: !!f['c6.yearKnown'], archived: f['c6.archived'], rescued: !!f['c7.rescued'], sent: f['c7.sentTo'],
      backup: f['c7.backup'], reviewed: f['c6.book.review.delivered'], checked: f['c7.book.cost.delivered'],
      reconnected: f['c7.remounted'], maintenance: f['c7.format99'], migrated: !!f['c7.lock'] }));
    if (!s.finished) run(s, index, false);
    else if (index < 2) run(s, index + 1);
  }}/>);
}
run(initial, 0);

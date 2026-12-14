import { createRoot } from 'react-dom/client';
import { emptyStory } from '../../../src/series/core/story';
import { Computer } from '../../../src/series/player/Computer';
import { Shell } from '../../../src/series/shell/Shell';
import { episodes } from '../../../src/series/recovery/episodes';
import '../../../src/styles.css';
import '../../../src/series/player/player.css';

const initial = emptyStory('recovery-rehearsal',{'c7.book.cost.saved':['12','6','','28'],'c7.rescued':!location.search.includes('missing'),'c7.online':!location.search.includes('offline')});
initial.chapter=7;
initial.volume.anchor='old';
initial.revision=2;
initial.finished=true;
const root=createRoot(document.getElementById('root')!);
function run(state:typeof initial,index:number) {
  root.render(<Computer key={index} state={state} episode={episodes[index]} Shell={Shell} begin onLeave={s=>{if(s.finished && !index)run(s,1);}}/>);
}
run(initial,0);

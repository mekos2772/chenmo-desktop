import { createRoot } from 'react-dom/client';
import { emptyStory } from '../../../src/series/core/story';
import { Computer } from '../../../src/series/player/Computer';
import { Shell } from '../../../src/series/shell/Shell';
import { episodes } from '../../../src/series/early/episodes';
import '../../../src/series/player/player.css';

const initial=emptyStory('early-'+Date.now(),{'c1.classAvailable':true,'c1.familyAvailable':true,'c1.diaryAvailable':true});
const chapter3=location.search.includes('college');
if(chapter3){initial.volume.anchor='disk';initial.finished=true;initial.revision=1;}
const root=createRoot(document.getElementById('root')!);
const run=(state:typeof initial,n:number)=>root.render(<Computer key={n} state={state} Shell={Shell} episode={episodes[n]} begin onLeave={s=>{if(s.finished&&n===0)run(s,1);}}/>);
run(initial,Number(chapter3));

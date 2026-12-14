import {audioEngine} from '../../engine/audioEngine';
import {playPeriodSound,stopPeriodSounds} from '../../engine/periodSounds';
import type {Era,Sound} from './types';

// All sources are local recordings or synthesis. A scene can stop its own
// pending cues without changing the audio buses a subsequent computer uses.
const room='assets/chapters/ch01/audio/';
const keys='assets/chapters/ch01/sound19/';
const files:Partial<Record<Sound,string>>={
  key:keys+'keycap_02.wav',click:keys+'keycap_01.wav',disk:keys+'keycap_03_mic_return.wav',
  bump:keys+'chair_sleeve_rustle.wav',air:room+'breath.wav',
};
const buffers = new Map<string,Promise<AudioBuffer>>();
function sample(path:string){
  let pending=buffers.get(path);
  if(!pending){pending=audioEngine.decode(new URL(path,document.baseURI).href);buffers.set(path,pending);}
  return pending;
}
function notification(name:Sound,era:Era){
  const notes:Partial<Record<Sound,number[]>>={plug:[554,740],unplug:[740,494],error:[392,349],startup:[370,554,659,740],shutdown:[554,415,370],wechat:[1047,1568],chime:[698,880,1047]};
  const softStart=name==='startup'&&era==='win11';
  const chord=softStart?[293.66,440,587.33]:notes[name]??[659];
  const rate=24000,step=name==='wechat'?.047:softStart?.155:name==='startup'?.18:.09;
  const sustain=name==='wechat'?.16:softStart?1.38:name==='startup'?.72:.3;
  const buffer=new AudioBuffer({length:Math.ceil((chord.length*step+sustain)*rate),sampleRate:rate,numberOfChannels:1});
  const data=buffer.getChannelData(0);
  chord.forEach((frequency,n)=>{
    for(let i=0;i<rate*sustain;i++){
      const t=i/rate,phase=2*Math.PI*frequency*t;
      const envelope=Math.min(1,t/(softStart?.057:.008))*Math.exp(-6*t/sustain);
      data[i+Math.floor(n*step*rate)]+=envelope*(Math.sin(phase)+.16*Math.sin(phase*2.006))*(era==='win11'?.16:.19);
    }
  });
  return buffer;
}
export function createRoom(era:Era){
  let running=false,epoch=0,serial=0;
  const tracks=new Set<string>();
  const play=async(id:string,pending:Promise<AudioBuffer>,level:number,loop=false)=>{
    const token=epoch;
    try{
      const buffer=await pending;
      if(!running||token!==epoch)return;
      tracks.add(id);
      await audioEngine.play(id,buffer,loop?'ambientOutside':'ui',{loop,volume:level,duration:loop?undefined:buffer.duration,isCurrent:()=>running&&token===epoch});
    }catch{/* An optional sound must never block the desktop. */}
  };
  return {
    start(){
      epoch++;running=true;
      void play('series.room',sample(room+'pc-fan.wav'),era==='win8'?.07:era==='xp'?.36:.19,true);
      if(era==='xp'||era==='win8')void play('series.street',sample(room+'cicadas.wav'),.135,true);
    },
    stop(){epoch++;running=false;stopPeriodSounds();for(const id of tracks)audioEngine.stop(id);tracks.clear();},
    sound(name:Sound){
      if(!running)return;
      if(name==='quiet'){audioEngine.fade('series.room',.07,850);return;}
      if(name==='qq'){void playPeriodSound('qqMessage');return;}
      if(era==='xp'&&(name==='error'||name==='startup')){void playPeriodSound(name);return;}
      const path=files[name];
      const gain=name==='click'?.08:name==='key'?.13:name==='disk'?.16:.34;
      void play('series.fx.'+(serial++%12),path?sample(path):Promise.resolve(notification(name,era)),gain);
    },
  };
}

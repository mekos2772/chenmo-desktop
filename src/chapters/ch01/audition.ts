/** 20 ms RMS windows of the half cough and the room noise immediately after
 * it. The same measurements occur at 6.06s and 2.26s on the two source tapes.
 * Scan the currently decoded PCM, including cuts and half-speed WAV copies. */
const envelope = [84,74,80,67,65,583,1000,592,608,645,547,778,522,299,246,109,73,70,76,66,75,49,74,85,71,73,74,65,62,83,108,90,109,94,87,96];
const norm = envelope.reduce((sum,x)=>sum+x*x,0);
export function locateCough(samples:Float32Array,sampleRate:number) {
  if (!samples?.length || sampleRate<=0 || samples.length>sampleRate*160) return;
  // A cumulative energy integral permits a fine search without repeatedly
  // decoding or allocating a buffer for every candidate position.
  const energy = new Float64Array(samples.length+1);
  for (let i=0;i<samples.length;i++) energy[i+1]=energy[i]+samples[i]*samples[i];
  let best = .9988, result: {start:number;end:number}|undefined;
  for (const scale of [1,2,.5,4]) {
    const width=.02*sampleRate*scale, length=Math.round(width*envelope.length);
    const step=Math.max(1,Math.round(.002*sampleRate*scale));
    for(let i=0;i+length<=samples.length;i+=step){
      const power = energy[i+length]-energy[i];
      if(power<1e-7) continue;
      const peak = energy[i+Math.round(width*7)]-energy[i+Math.round(width*6)];
      if(peak<power*.14) continue;
      let dot=0;
      for(let j=0;j<envelope.length;j++)dot+=envelope[j]*Math.sqrt(energy[i+Math.round(width*(j+1))]-energy[i+Math.round(width*j)]);
      const similarity = dot/Math.sqrt(norm*power);
      if(similarity>best){best=similarity;result={start:i/sampleRate,end:(i+length)/sampleRate};}
    }
  }
  return result;
}

// Generate original era-inspired desktop art offline. No remote resources, fonts
// or rendering code are needed by the game at runtime.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const output = new URL('../../../public/assets/series/shell/', import.meta.url);
await mkdir(output, {recursive:true});
const browser = await chromium.launch({headless:true, channel:'chrome'});
const page = await browser.newPage();
try {
  for (const era of ['win7','win8','win10','win11']) {
    const encoded = await page.evaluate(era => {
      const canvas = document.createElement('canvas');
      const w=1280, h=800, scale=2;
      canvas.width=w*scale; canvas.height=h*scale;
      const c=canvas.getContext('2d');
      c.scale(scale,scale);
      let seed=866830;
      const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      const tau=Math.PI*2;
      function stops(g,colors) {
        colors.forEach((color,i)=>Array.isArray(color)?g.addColorStop(...color):g.addColorStop(i/(colors.length-1),color));
        return g;
      }
      function line(x,y,ex,ey,...colors) { return stops(c.createLinearGradient(x,y,ex,ey),colors); }
      function fill(color) { c.fillStyle=color; c.fillRect(0,0,w,h); }
      function glow(x,y,rx,ry,...colors) {
        c.save();c.translate(x,y);c.scale(rx,ry);c.fillStyle=stops(c.createRadialGradient(0,0,0,0,0,1),colors);
        c.fillRect(-1,-1,2,2);c.restore();
      }
      function disk(x,y,r,fill) {c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill();}
      function path(coords,fill,stroke,width=1) {
        const p=new Path2D(coords);
        if(fill){c.fillStyle=fill;c.fill(p);}
        if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p);}
        return p;
      }
      if (era==='win7') {
        fill(line(0,0,500,880,'#003a98','#0074c7','#159bea','#0256c3'));
        glow(560,385,810,520,'#acefff','#38baffaa','#1868be00');
        glow(160,820,760,280,'#2ddff2','#39d5f2a0','#0d9dde00');
        glow(679,389,390,360,'#fffed9','#e2fdff90','#d2f6ff00');
        for(let i=0;i<5;i++){
          c.save();c.translate(0,i*13);c.rotate(-.006*i);
          path('M-75 470Q337 735 749 425T1440 168L1440 419Q920 233 287 829L-50 884Z',line(140,380,340,735,'#afffed00','#5efeee0a','#f1f7ff18','#0384c61a'));
          c.restore();
        }
        for(let i=0;i<18;i++){
          const t=i/18;
          path(`M-50 ${403+220*t} C${540*t} ${930-150*t} 770 ${250+70*t} 1340 ${271-180*t}`,null,line(0,0,1200,0,'#fff0','#d8fcff19','#efffff36','#fff0'),i%6===0?1.3:.5);
        }
        c.save();c.translate(643,391);c.rotate(.19);c.transform(1,0,-.068,1,0,0);
        const panels=[['#ff4d1a','#ee3b0a','#ffd22d'],['#95da19','#56a709','#d3f537'],['#009ad7','#1275e3','#65f3ff'],['#f99102','#fdbf03','#fff644']];
        for(let i=0;i<4;i++){
          const right=i%2,low=i>1;
          const x=right?5:-150,y=low?5:-134;
          const s=right?1:-1;
          c.save();c.translate(x,y);
          c.shadowColor='#fff5c7';c.shadowBlur=28;
          const shape=path(`M0 0 Q68 ${s*44} 135 0L135 125Q68 ${125+s*44} 0 125Z`, line(0,0,125,120,...panels[i]),'#ffffff80',.7);
          c.clip(shape);c.shadowBlur=0;
          glow(right?0:133,low?-2:123,162,170,'#fffed6db','#fffe9700');
          path('M-10 12Q54 128 160 28L152-28H-10Z',line(15,-15,12,74,'#ffffff08','#ffffff42'));
          for(let j=0;j<130;j++)disk(random()*140,random()*175-20,random()*1.7,'#ffffff36');
          if(i===1){
            path('M4 151Q76 70 95 0M45 89Q102 58 143 45M69 64Q57 35 57 17',null,'#efffb6ad',1.5);
            for(let j=0;j<60;j++){
              c.save();c.translate(45+random()*93,12+random()*53);c.rotate(random()*tau);c.scale(.25+.6*random(),.34+.5*random());path('M0 0Q-2-10 14-11Q14 0 0 0','#ecffb49e');c.restore();
            }
          }
          c.restore();
        }
        c.restore();
        for(let j=0;j<140;j++){
          const angle=random()*tau,rad=175+random()*180;
          const x=635+Math.cos(angle)*rad,y=394+Math.sin(angle)*rad*.77;
          const size=random()*1.8+.2;disk(x,y,size,'#ffffffbb');
          if(j%12===0){glow(x,y,18,18,'#fff9','#fff0');glow(x,y,2,19,'#fff','#fff0');glow(x,y,16,1.5,'#fff','#fff0');}
        }
        glow(628,382,55,55,'#fffde5','#fefcd9c7','#fff0');
        path('M15 782Q179 566 437 571Q220 574 15 782Z',line(25,782,430,566,'#1b8f2b00','#baf466','#f5ffe544'));
        for(let i=0;i<20;i++){
          c.save();c.translate(226+random()*135,585+random()*69);c.rotate(-random()*1.2);c.scale(.4+random(),.4+random());path('M0 0Q18-22 39-8Q13-2 0 0',line(0,0,30,-14,'#598a21','#bfe966','#f1ffb6'));c.restore();
        }
      }
      if (era==='win8') {
        fill(line(100,0,980,850,'#33888e','#709f86','#9baa4c','#2e5006'));
        glow(1150,52,1000,790,'#eaf6d1','#afcd97ab','#54876f00');
        glow(97,667,760,520,'#304708','#42680ee0','#3c783e00');
        for(let i=0;i<100;i++){
          const x=random()*1420-80,y=random()*830,r=40+random()*190;
          glow(x,y,r,r,random()<.45?'#e8ee8f25':'#27471035',[.63,'#cce78e0b'],'#86c77d00');
        }
        function flower(x,y,r,tilt,squish) {
          c.save();c.translate(x,y);
          path(`M-12 0C${-r*.1} ${r*.37} ${-r*.45} ${r*.95} ${-r*.6} ${r*2.6}L${-r*.52} ${r*2.6}Q${-r*.2} ${r} 15 0Z`,line(-80,20,0,15,'#1a3515','#527311','#bec948','#617310'));
          c.rotate(tilt);c.scale(r/300,r*squish/300);
          for(let layer=0;layer<3;layer++){
            const count=[33,26,21][layer];
            for(let i=0;i<count;i++){
              const a=i*tau/count+random()*.1, len=243+random()*81-layer*47;
              c.save();c.rotate(a);c.scale(.78+random()*.57,len/300);
              c.shadowColor='#8c54074d';c.shadowBlur=15;c.shadowOffsetX=4;c.shadowOffsetY=4;
              const petal=path('M-5-40C-9-90-49-242-20-286Q-15-297-8-290Q-2-307 4-295Q15-301 21-286C49-216 3-124 5-42Z',line(-38,-160,38,-160,'#bf5901','#eda400','#ffda1e','#ffef4a','#ffdc13','#ec9300'));
              c.shadowBlur=0;c.shadowColor='transparent';c.clip(petal);
              c.fillStyle=line(0,-45,0,-310,'#743301','#fda50585','#ffe60052','#fff7724d');c.fillRect(-60,-320,120,320);
              for(let j=0;j<10;j++){
                const k=(random()-.5)*55;
                path(`M0-68Q${k} -150 ${k} ${-255-random()*48}`,null,random()<.5?'#fff8af33':'#d366061f',.8);
              }
              c.restore();
            }
          }
          glow(0,0,117,117,'#551b00','#853800','#77300000');
          for(let i=2450;i>=0;i--){
            const angle=i*2.3999632,radius=Math.sqrt(i)*1.76;
            const sx=Math.cos(angle)*radius,sy=Math.sin(angle)*radius;
            const brightness=radius>72?48+random()*18:14+random()*16+Math.sin(radius/9)*8;
            disk(sx,sy,2.65,`hsl(${23+random()*21},95%,${brightness}%)`);
            disk(sx-.7,sy-1,1.05,'#fff28d80');
          }
          c.restore();
        }
        flower(266,718,168,.23,.7);flower(1121,687,253,-.7,.67);flower(762,302,349,-.34,.77);
      }
      if(era==='win10'){
        fill(line(0,350,1280,290,'#00112d','#003879','#0067ae','#022669'));
        glow(882,402,760,596,'#21d6ff','#087ecf','#014e9b77','#00134000');
        const left=768,right=1050,mid=902,top=249,bottom=535;
        c.globalCompositeOperation='screen';
        const beam=(a,b,fade,opacity)=>{
          c.globalAlpha=opacity;const [x,y]=a,[x2,y2]=b;
          path(`M${x} ${y}L${x2} ${y2}L-30 ${y2+(y2-392)*1.95+fade}L-30 ${y+(y-392)*1.95+fade}Z`,line(-30,0,x,0,'#0098ff00','#0780ed36','#26b7f6ba'));
        };
        beam([left,top],[mid,260],-70,.7);beam([left,top],[left,379],0,.43);beam([left,398],[left,bottom],0,.6);
        for(let i=0;i<160;i++){
          const y=top+random()*(bottom-top);beam([left,y],[left,y+random()*11],-7+random()*14,random()*.09);
        }
        c.globalAlpha=1;
        for(let i=0;i<100;i++)glow(160+random()*830,157+random()*509,12+random()*98,4+random()*31,'#72ddff0d','#70dcff00');
        c.globalCompositeOperation='source-over';
        for(let i=0;i<4;i++){
          const l=i%2===0?left:mid+5, r=i%2===0?mid-5:right;
          const topAt=x=>i<2?top-(x-left)*.151:395;
          const bottomAt=x=>i<2?385:bottom+(x-left)*.16;
          c.save();c.shadowColor='#8beeff';c.shadowBlur=26;
          const p=path(`M${l} ${topAt(l)}L${r} ${topAt(r)}V${bottomAt(r)}L${l} ${bottomAt(l)}Z`,line(l,310,r,420,'#088ced','#005ace','#003a9e'),'#b6f8ff',2);
          c.clip(p);c.shadowBlur=0;
          glow(l+15,388,210,220,'#67dcff99','#0674e633','#0260b300');
          glow(r,392,120,200,'#103e9b77','#003e9e00');
          c.restore();
        }
        c.globalCompositeOperation='screen';
        glow(left,390,230,12,'#5ffaff80','#2a8ced00');glow(mid,392,13,338,'#3bf1ff80','#018ded00');
        glow(left,386,30,244,'#54d6ff5c','#00aaff00');
        for(let i=0;i<2100;i++) disk(200+random()*966,105+random()*600,random()*.75,'#c6efff18');
      }
      if(era==='win11'){
        fill(line(600,0,760,820,'#e6f1fc','#d7e8ff','#b5cff2'));
        glow(236,157,980,820,'#f1f8ff','#e0edfc00');
        glow(740,729,575,95,'#31599e89','#365a9542','#3767a600');
        // Cubic paths describe both sides of each folded sheet. A ruled surface
        // with a depth-dependent highlight gives the folds their satin edges.
        function ribbon(A,B,palette,shade=.7,reverse=false) {
          const at=(p,t)=>{
            const q=1-t,k=q*q*q,l=3*q*q*t,m=3*q*t*t,n=t*t*t;
            return [k*p[0]+l*p[2]+m*p[4]+n*p[6],k*p[1]+l*p[3]+m*p[5]+n*p[7]];
          };
          const cmd=(p)=>`M${p[0]} ${p[1]}C${p[2]} ${p[3]} ${p[4]} ${p[5]} ${p[6]} ${p[7]}`;
          const outline=cmd(A)+`L${B[6]} ${B[7]}C${B[4]} ${B[5]} ${B[2]} ${B[3]} ${B[0]} ${B[1]}Z`;
          c.save();c.shadowColor='#0c378967';c.shadowBlur=24;c.shadowOffsetY=13;
          const p=path(outline,'#1f57c4');c.shadowColor='transparent';c.shadowBlur=0;c.clip(p);
          for(let i=0;i<=1000;i++){
            const t=(reverse?1000-i:i)/1000,[ax,ay]=at(A,t),[bx,by]=at(B,t);
            const grad=line(ax,ay,bx,by,...palette);
            c.strokeStyle=grad;c.lineWidth=3.3;c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke();
            const dim=shade*Math.pow(Math.abs(t-.41)*1.68,2);
            c.strokeStyle=`rgba(0,18,100,${Math.min(.66,dim)*.19})`;c.lineWidth=2.7;c.stroke();
          }
          c.restore();path(cmd(A),null,'#bbebff85',1.2);
        }
        const blue=['#c8f5ff',[.045,'#7ed2ff'],[.19,'#439cff'],[.51,'#2564e4'],[.89,'#0737ac'],'#051871'];
        const rich=['#8ddaff',[.045,'#419eff'],[.16,'#1d75fc'],[.52,'#114ee1'],[.87,'#082196'],'#001060'];
        const light=['#d6f8ff',[.085,'#8cdaff'],[.34,'#4198f8'],[.79,'#153fcc'],'#0c259d'];
        const deep=['#51a1ff',[.06,'#346bf6'],[.27,'#203fe2'],[.66,'#0d21a7'],'#040f65'];
        c.save();c.translate(684,412);c.scale(1.05,1.05);c.translate(-684,-412);
        ribbon([532,688,160,515,446,151,587,112],[575,704,332,496,437,422,665,201],blue);
        ribbon([418,526,265,269,473,175,574,203],[513,534,419,339,496,305,655,328],rich);
        ribbon([475,511,463,77,687,48,807,154],[621,631,543,286,639,181,820,244],light);
        ribbon([565,518,544,139,732,82,808,153],[624,616,666,195,808,194,852,302],blue);
        ribbon([655,510,575,257,856,97,909,166],[725,627,710,360,919,314,953,300],rich);
        ribbon([657,554,680,348,1053,115,1026,371],[796,671,729,455,1123,360,965,499],blue);
        ribbon([691,651,763,310,990,379,1032,478],[878,677,852,493,1052,559,996,604],rich);
        ribbon([530,616,327,550,291,364,405,311],[577,649,437,538,520,386,468,333],light);
        ribbon([409,316,516,263,527,613,820,546],[362,367,463,357,365,666,818,637],rich);
        ribbon([446,545,421,376,696,197,749,240],[558,620,553,475,832,270,857,331],deep);
        ribbon([500,596,426,366,529,284,677,240],[535,628,552,493,649,296,754,253],blue);
        ribbon([537,581,654,129,957,216,946,338],[579,658,693,384,881,390,878,430],light);
        ribbon([545,622,596,342,879,287,948,338],[661,713,666,415,917,458,946,403],rich);
        ribbon([569,625,660,318,839,393,881,445],[673,692,751,517,890,535,882,547],deep);
        ribbon([564,620,636,430,746,419,848,464],[614,674,678,544,814,550,896,531],blue);
        ribbon([277,520,334,441,436,566,613,601],[318,660,382,666,503,675,643,670],light);
        ribbon([280,515,310,716,665,504,777,574],[326,658,378,735,630,651,800,650],rich);
        ribbon([369,662,478,733,787,454,989,530],[459,725,605,736,770,601,1017,585],blue);
        ribbon([527,706,636,658,850,437,1042,561],[660,737,718,710,933,560,1016,609],light);
        ribbon([622,722,789,687,904,540,1042,562],[733,737,862,732,977,660,1015,610],rich);
        ribbon([719,729,895,695,893,650,993,633],[810,752,894,735,935,721,974,660],blue);
        c.restore();
      }
      const result=document.createElement('canvas');result.width=w;result.height=h;
      const out=result.getContext('2d');out.imageSmoothingQuality='high';out.drawImage(canvas,0,0,w,h);
      const image=out.getImageData(0,0,w,h);
      for(let i=0;i<image.data.length;i+=4){
        const noise=(random()-.5)*(era==='win8'?7:2.4);
        for(let k=0;k<3;k++)image.data[i+k]+=noise;
      }
      out.putImageData(image,0,0);
      return result.toDataURL('image/jpeg',.95).split(',')[1];
    },era);
    await writeFile(new URL(`${era}.jpg`,output),Buffer.from(encoded,'base64'));
    console.log(era,Math.round(encoded.length*.75/1024),'KiB');
  }
} finally { await browser.close(); }

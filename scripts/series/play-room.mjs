// Neutral player controls for an isolated, headless game window. Output is
// limited to the visible desktop, keyboard/mouse actions and screenshots.
import {chromium} from '@playwright/test';
import {readFile, mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createServer, createConnection} from 'node:net';
import {once} from 'node:events';
const [room,...actions]=process.argv.slice(2);
if(!/^[a-z0-9-]+$/.test(room))throw Error('Room id');
const dir=resolve('artifacts/audience',room),socket=join(dir,'play.sock');
const url='http://127.0.0.1:5173/';
if(actions[0]==='start'){
  const [,slot='new',width='1280',height='800']=actions;
  if(!/^[a-zA-Z0-9_-]+$/.test(slot))throw Error('Invalid local play copy');
  await mkdir(dir,{recursive:true});
  const store=slot==='new'?undefined:JSON.parse(await readFile(`artifacts/feature-film/checkpoints/${slot}.json`,'utf8'));
  if(store)for(const item of store.origins)item.origin=new URL(url).origin;
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
  const page=await browser.newPage({locale:'zh-CN',timezoneId:'Asia/Shanghai',storageState:store,viewport:{width:+width,height:+height}});
  await page.goto(url);await page.evaluate(()=>document.fonts.ready);let id=0;
  async function shot(){
    const file=join(dir,`screen-${String(++id).padStart(3,'0')}.png`);
    await page.screenshot({path:file});return file;
  }
  async function execute(command){
    const [action,...args]=command.split(',');const [x,y,a,b]=args.map(Number);
    switch(action){
      case 'click':await page.mouse.click(x,y);break;
      case 'dbl':await page.mouse.dblclick(x,y,{delay:55});break;
      case 'right':await page.mouse.click(x,y,{button:'right'});break;
      case 'move':await page.mouse.move(x,y,{steps:5});break;
      case 'drag':await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(a,b,{steps:21});await page.mouse.up();break;
      case 'wheel':await page.mouse.wheel(0,x);break;
      case 'key':await page.keyboard.press(args.join(','));break;
      case 'type':await page.keyboard.insertText(args.join(','));break;
      case 'wait':await page.waitForTimeout(Math.min(x,30000));break;
      case 'snap':return await shot();
      case 'stop':return 'closed';
      default:throw Error('Use click, dbl, right, move, drag, wheel, key, type, wait, snap or stop');
    }
    await page.waitForTimeout(165);
  }
  const server=createServer(peer=>{
    let buffer='';peer.on('data',async part=>{
      buffer+=part;if(!buffer.endsWith('\n'))return;
      try{
        const batch=JSON.parse(buffer);for(const command of batch){const value=await execute(command);if(value)peer.write(value+'\n');}
        if(batch.at(-1)==='stop'){server.close();await browser.close();}
        else if(batch.at(-1)!=='snap')peer.write(await shot()+'\n');
        peer.end();
      }catch(e){peer.end(String(e)+'\n');}
    });
  });
  server.listen(socket);await once(server,'listening');console.log('ready',room);server.on('close',()=>process.exitCode=0);
}else{
  const client=createConnection(socket,()=>client.write(JSON.stringify(actions.length?actions:['snap'])+'\n'));
  client.on('data',data=>process.stdout.write(data));
}

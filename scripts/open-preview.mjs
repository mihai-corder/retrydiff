import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const url='http://127.0.0.1:4173/';
const index=await readFile(resolve(root,'dist/index.html'),'utf8');
const expected=index.match(/src="(\.?\/assets\/index-[^"]+\.js)"/)?.[1];
if(!expected) throw new Error('Run npm run build before opening the preview.');
const check=async()=>{
  try{
    const r=await fetch(url,{signal:AbortSignal.timeout(500),redirect:'error'});
    return r.ok&&(await r.text()).includes(expected)?'ready':'unrelated';
  }catch{return 'unreachable';}
};
let state=await check();
if(state==='unrelated')throw new Error('Another app is using port 4173. Close it before opening RetryDiff.');
if(state!=='ready'){
  const child=spawn(process.execPath,[resolve(root,'node_modules/vite/bin/vite.js'),'preview','--host','127.0.0.1','--port','4173','--strictPort'],
    {cwd:root,detached:true,stdio:'ignore',windowsHide:true});
  child.unref();
  for(let i=0;i<28;i++){
    await new Promise(r=>setTimeout(r,180));
    state=await check();if(state==='ready')break;
    if(state==='unrelated')throw new Error('Port 4173 was claimed by another app.');
  }
  if(state!=='ready')throw new Error('Could not start the local RetryDiff preview.');
}
console.log(url);

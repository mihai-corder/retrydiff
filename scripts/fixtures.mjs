import {spawnSync} from 'node:child_process';
import {readdir,mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {unzipSync,zipSync,strFromU8,strToU8} from 'fflate';
const require = createRequire(import.meta.url);
const out=spawnSync(process.execPath,[require.resolve('@playwright/test/cli'),'test','--config','fixture.config.ts'],{
  env:{...process.env,PLAYWRIGHT_BROWSERS_PATH:process.env.PLAYWRIGHT_BROWSERS_PATH || '0'},stdio:'inherit',
});
if(out.status!==0) process.exit(out.status ?? 1);
const dirs=(await readdir('.fixture-runs',{withFileTypes:true})).filter(e=>e.isDirectory()&&!e.name.startsWith('.')).map(e=>e.name);
const failed=dirs.find(s=>!/-retry\d+$/.test(s)),passed=dirs.find(s=>/-retry1$/.test(s));
if(!failed||!passed)throw Error('Expected a failed first attempt and a passed retry; found '+dirs.join(', '));

const cwd=process.cwd();
const redactions=[
  [pathToFileURL(cwd).href,'file:///retrydiff-fixture'],
  [JSON.stringify(cwd).slice(1,-1)+JSON.stringify('\\').slice(1,-1),'retrydiff-fixture/'],
  [cwd.replaceAll('\\','/')+'/','retrydiff-fixture/'],
  [cwd+'\\','retrydiff-fixture/'],
  [cwd+'/','retrydiff-fixture/'],
];
const escapeReg=(s)=>s.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&');
await mkdir('public/demo',{recursive:true});
for(const [input,output] of [[passed,'passing.zip'],[failed,'failing.zip']]){
  const archive=unzipSync(await readFile(join('.fixture-runs',input,'trace.zip')));
  for(const [name,bin] of Object.entries(archive)){
    if(!/\.(?:trace|network|stacks|txt|md)$/.test(name))continue;
    let content=strFromU8(bin);
    for(const [from,to] of redactions)content=content.replace(new RegExp(escapeReg(from),'gi'),()=>to);
    archive[name]=strToU8(content);
  }
  await writeFile(join('public/demo',output),zipSync(archive,{level:6}));
  await writeFile(join('public/demo','preview-'+output.replace('.zip','.jpg')),await readFile(join('.fixture-runs',input,'settled.jpg')));
  console.log(basename(output)+': genuine Playwright trace (local project paths normalized)');
}
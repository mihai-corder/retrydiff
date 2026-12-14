import {expect,test} from '@playwright/test';
import {mkdir} from 'node:fs/promises';

test('real demo opens at first evidence, navigates changes, and supports wiping',async({page})=>{
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Start a comparison'})).toBeVisible();
  if(process.env.RETRYDIFF_CAPTURE){await mkdir('docs/.capture',{recursive:true});await page.screenshot({path:'docs/.capture/01-start.png',animations:'disabled'});}
  await page.getByRole('button',{name:/try a real example/i}).click();
  await expect(page.getByRole('heading',{name:'Trace comparison',exact:true})).toBeVisible();
  const evidence=page.getByRole('region',{name:'Observed evidence'});
  await expect(evidence.getByText('POST /api/save')).toBeVisible();
  await expect(evidence.getByText('200',{exact:true})).toBeVisible();
  await expect(evidence.getByText('500',{exact:true})).toBeVisible();
  await expect(page.getByRole('img',{name:'Passing run captured frame'})).toBeVisible();
  await expect(page.getByRole('img',{name:'Failing run captured frame'})).toBeVisible();
  if(process.env.RETRYDIFF_CAPTURE) await mkdir('docs/.capture',{recursive:true});
  if(process.env.RETRYDIFF_CAPTURE) {await page.screenshot({path:'docs/workbench.png',animations:'disabled'});await page.screenshot({path:'docs/.capture/02-evidence.png',animations:'disabled'});}
  await page.getByRole('button',{name:'Next difference'}).click();
  await expect(evidence.getByText('Action outcome changed')).toBeVisible();
  if(process.env.RETRYDIFF_CAPTURE) await page.screenshot({path:'docs/.capture/03-next.png',animations:'disabled'});
  await page.getByRole('button',{name:'Previous difference'}).click();
  await page.getByRole('button',{name:'Wipe',exact:true}).click();
  const slider=page.getByRole('slider',{name:'Wipe reveal percentage'});
  await slider.focus();await slider.press('ArrowRight');await expect(slider).toHaveValue('51');
  if(process.env.RETRYDIFF_CAPTURE) await page.screenshot({path:'docs/.capture/04-wipe.png',animations:'disabled'});
  await page.getByRole('button',{name:'New comparison'}).click();
  await expect(page.getByRole('heading',{name:'Start a comparison'})).toBeVisible();
});
test('native import does not send ZIP files or issue any HTTP write',async({page})=>{
  const seen:{url:string;method:string}[]=[];
  page.on('request',r=>seen.push({url:r.url(),method:r.method()}));
  await page.goto('/');
  await page.getByLabel('Passing trace ZIP').setInputFiles('public/demo/passing.zip');
  await page.getByLabel('Failing trace ZIP').setInputFiles('public/demo/failing.zip');
  await page.getByRole('button',{name:'Compare traces'}).click();
  await expect(page.getByText('POST /api/save')).toBeVisible();
  const http=seen.filter(r=>r.url.startsWith('http'));
  expect(http.every(r=>r.method==='GET'&&new URL(r.url).origin==='http://127.0.0.1:4178')).toBeTruthy();
  expect(http.some(r=>r.url.endsWith('.zip'))).toBeFalsy();
});
test('rejects invalid archive in browser and keeps the importer usable',async({page})=>{
  await page.goto('/');
  await page.getByLabel('Passing trace ZIP').setInputFiles({name:'bad.zip',mimeType:'application/zip',buffer:Buffer.from('not a zip')});
  await page.getByLabel('Failing trace ZIP').setInputFiles('public/demo/failing.zip');
  await page.getByRole('button',{name:'Compare traces'}).click();
  await expect(page.getByRole('alert')).toContainText('not a readable Playwright trace ZIP');
  await expect(page.getByRole('heading',{name:'Start a comparison'})).toBeVisible();
  await page.getByRole('button',{name:/try a real example/i}).click();
  await expect(page.getByText('POST /api/save')).toBeVisible();
});
test('mobile layout can open the demo without horizontal page overflow',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByRole('button',{name:/try a real example/i}).click();
  await expect(page.getByText('POST /api/save')).toBeVisible();
  const sizes=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:window.innerWidth}));
  expect(sizes.scroll).toBeLessThanOrEqual(sizes.width);
});
import {test,expect} from '@playwright/test';

const markup = '<!doctype html><html lang="en"><meta charset="utf-8"><title>Drafts · Workspace</title><style>*{box-sizing:border-box}body{margin:0;background:#ecedf5;color:#222235;font:16px system-ui}main{margin:48px auto;width:min(86%,560px);background:white;padding:32px;border-radius:16px;border:1px solid #dedfed;box-shadow:0 10px 35px #28274914}small{color:#6150b6;font-weight:700;letter-spacing:.14em}h1{margin:10px 0 4px}p{color:#596079}label,input{display:block}label{font-weight:600;margin:24px 0 7px}input{width:100%;padding:11px 12px;border:1px solid #cfd2e1;border-radius:8px;font:inherit}button{margin-top:16px;padding:10px 17px;border:0;border-radius:8px;background:#5840ae;color:white;font-weight:700;cursor:pointer}#state{display:block;margin-top:18px;padding:11px 13px;background:#edf0fa;border-radius:8px}#state[data-kind=good]{background:#e0f7ea;color:#136442}#state[data-kind=bad]{background:#ffebe8;color:#a23c31}</style><main><small>NOTEBOOK / WORKSPACE</small><h1>Save your draft</h1><p>Keep this note ready for the next release.</p><label for="title">Draft title</label><input id="title" value=""><button type="button">Save draft</button><output id="state" role="status">Ready to save</output></main><script>document.querySelector("button").onclick=async()=>{const state=document.querySelector("#state");state.textContent="Saving…";const response=await fetch("/api/save",{method:"POST",body:document.querySelector("#title").value});state.textContent=response.ok?"Draft saved":"Could not save draft";state.dataset.kind=response.ok?"good":"bad";};</script></html>';

test('save draft', async ({page}, info) => {
  await page.route('https://retrydiff.fixture/**', route => {
    if (route.request().url().endsWith('/api/save')) return route.fulfill({
      status: info.retry === 0 ? 500 : 200, contentType:'application/json',
      body: JSON.stringify({ok:info.retry !== 0}),
    });
    return route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:markup});
  });
  await page.goto('https://retrydiff.fixture/');
  await page.getByRole('textbox',{name:'Draft title'}).fill('December release notes');
  await page.getByRole('button',{name:'Save draft'}).click();
  await expect(page.getByRole('status')).toHaveText(info.retry===0?'Could not save draft':'Draft saved');
  await page.screenshot({path:info.outputPath('settled.jpg'),type:'jpeg',quality:91});
  await expect(page.getByRole('status')).toHaveText('Draft saved',{timeout:1100});
});
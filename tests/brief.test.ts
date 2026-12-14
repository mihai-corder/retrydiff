import {test} from 'node:test';
import assert from 'node:assert/strict';
import {safeSummary,tally,withFocus} from '../src/brief';
import type {Row} from '../src/compare';

const noisy:Row[]=[
 {signals:[
   {kind:'request',label:'https://internal.example/items/user@email.invalid?token=private-secret',left:'200',right:'500'},
   {kind:'request',label:'secret @hostname',left:'200',right:'504'},
   {kind:'outcome',label:'private info',left:'private bearer string',right:'x-access-token=secret'}
 ]},
 {ambiguous:true,signals:[]},
 {signals:[{kind:'step',label:'a local file',right:'Name from an action'}]}
];
test('review counts distinct steps rather than number of signals',()=>{
 assert.deepEqual(tally(noisy),{request:1,outcome:1,step:1,ambiguous:1});
 assert.deepEqual(withFocus(noisy,'ambiguous'),[1]);
 assert.deepEqual(withFocus(noisy,'request'),[0]);
 assert.deepEqual(withFocus(noisy,'outcome'),[0]);
 assert.deepEqual(withFocus(noisy,'step'),[2]);
});
test('brief does not serialize trace-provided labels or raw diagnostic text',()=>{
 for(const zh of [false,true]){
   const s=safeSummary(noisy,zh);
   for(const f of ['internal.example','token=','bearer','email.invalid','a local file','Name from an action']) assert.ok(!s.includes(f),f);
   assert.match(s,/200 → 500/);
 }
 const s=safeSummary([{signals:[{kind:'request',label:'request',left:'https://secret.local',right:'200; secret'}]}],false);
 assert.match(s,/HTTP — → —/);
 assert.ok(!s.includes('secret'));
});
test('brief is bounded and does not assert identical runs with no evidence',()=>{
 assert.match(safeSummary([],false),/runs may still differ/);
 const s=safeSummary(Array.from({length:35},()=>({signals:[{kind:'request',label:'/private',left:'200',right:'500'}]})),false);
 assert.match(s,/11 additional entries omitted/);
 assert.equal(s.split('HTTP 200 → 500').length-1,24);
});

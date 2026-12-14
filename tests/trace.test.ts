import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {strToU8,zipSync} from 'fflate';
import {parseTrace,requestPath} from '../src/trace';
import type {Action,Trace} from '../src/trace';
import {changes,compare} from '../src/compare';

const bytes=(b:Uint8Array)=>new Uint8Array(b).buffer;
const load=(name:string)=>parseTrace(bytes(readFileSync('public/demo/'+name+'.zip')),name);
const action=(name:string,i:number):Action=>({id:'1\0'+i,key:name,title:name,target:'',start:i*100,end:i*100+50,error:''});
const fake=(names:string[]):Trace=>({name:'test',title:'spec',version:10,actions:names.map(action),requests:[],images:{}});
const zip=(version:number,body:string)=>bytes(zipSync({'1-trace.trace':strToU8(JSON.stringify({type:'context-options',version})+'\n'+body)}));

test('real v10 fixture: prioritizes 200 vs 500 before the assertion',()=>{
  const pass=load('passing'),fail=load('failing');
  const rows=compare(pass,fail),found=changes(rows);
  assert.equal(pass.version,10);
  assert.equal(found.length,2);
  assert.equal(rows[found[0]!]!.left!.title,'click');
  assert.deepEqual(rows[found[0]!]!.signals,[{kind:'request',label:'POST /api/save',left:'200',right:'500'}]);
  assert(rows[found[0]!]!.left!.frame&&rows[found[0]!]!.right!.frame);
  assert.equal(rows[found[1]!]!.signals[0]!.kind,'outcome');
});
test('identical steps with different times and IDs are not false differences',()=>{
  const l=fake(['open','fill','submit']),r=fake(['open','fill','submit']);
  r.actions.forEach((a,i)=>{a.start+=311;a.end+=314;a.id='1\0run2-'+i;});
  assert.deepEqual(changes(compare(l,r)),[]);
  assert.deepEqual(changes(compare(load('passing'),load('passing'))),[]);
});
test('missing step does not shift the remainder of the comparison',()=>{
  const rows=compare(fake(['open','poll','fill','submit']),fake(['open','fill','submit']));
  assert.equal(rows[1]!.signals[0]!.kind,'step');
  assert.equal(rows[2]!.right!.title,'fill');
  assert.equal(rows.at(-1)!.right!.title,'submit');
});
test('ZIP without screenshots is accepted and leaves the frame unset',()=>{
  const trace=parseTrace(zip(10,JSON.stringify({type:'before',class:'Frame',callId:'a',startTime:1,method:'click',params:{selector:'button'}})),'minimal');
  assert.equal(trace.actions[0]!.frame,undefined);
  assert.equal(Object.keys(trace.images).length,0);
});
test('rejects a bad ZIP, a wrapper ZIP and an unsupported trace version',()=>{
  assert.throws(()=>parseTrace(bytes(strToU8('foo')),'bad'),/ZIP/);
  assert.throws(()=>parseTrace(bytes(zipSync({'logs/trace.zip':strToU8('x')})),'wrapper'),/artifact wrapper/);
  assert.throws(()=>parseTrace(zip(9,''),'old'),/Unsupported trace version: 9/);
  assert.throws(()=>parseTrace(zip(10,'{bad'),'broken'),/Malformed trace event/);
});
test('URLs use path only; query noise and non-web URLs are ignored',()=>{
  assert.equal(requestPath('https://example.com/api/save?id=private#foo'),'/api/save');
  assert.equal(requestPath('file:///d:/test.txt'),'');
});
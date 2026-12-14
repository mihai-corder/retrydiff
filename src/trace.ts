import {strFromU8,unzipSync} from 'fflate';

export const MAX_ZIP=50*1024*1024;
const MAX_TEXT=32*1024*1024, MAX_EXTRACTED=125*1024*1024, MAX_ACTIONS=750;

export type Action={id:string; key:string; title:string; target:string; start:number; end:number; error:string; frame?:string};
export type Request={method:string; path:string; status:number; start:number; group:string};
export type Trace={name:string; title:string; version:number; actions:Action[]; requests:Request[]; images:Record<string,Uint8Array>};
type Event = Record<string,any>;
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
const str=(x:unknown,max=280)=>typeof x==='string'?x.slice(0,max):'';
const clean=(s:string)=>s.replace(/\s+/g,' ').trim();
const isObject=(e:unknown): e is Event=>!!e&&typeof e==='object'&&!Array.isArray(e);
const raster=/^screencast\/page@[a-f0-9]+-\d+\.jpeg$/i;
function events(bytes:Uint8Array,label:string):Event[]{
  const result:Event[]=[];
  for(const [i,line] of strFromU8(bytes).split('\n').entries()){
    if(!line.trim())continue;
    try {const e:unknown=JSON.parse(line);if(!isObject(e))throw Error();result.push(e);}
    catch {throw Error('Malformed trace event in '+label+' at line '+(i+1)+'.');}
  }
  return result;
}
export function requestPath(value:string){
  try {const u=new URL(value);return (u.protocol==='https:'||u.protocol==='http:')?u.pathname:'';}
  catch {return '';}
}
const stream=(name:string)=>name.replace(/\.(?:trace|network)$/,'').replace(/^(\d+)-trace$/,'$1');
function labelError(value:unknown):string{
  if(typeof value==='string')return clean(str(value,450));
  if(isObject(value))return labelError(value.message??value.error);
  return '';
}
const groupOf=(id:string)=>id.slice(0,id.indexOf('\0'));
function frameAt(frames:{time:number;id:string}[],at:number){
  if(!frames.length)return undefined;
  let lo=0,hi=frames.length;
  while(lo<hi){const m=(lo+hi)>>1;if(frames[m]!.time<at)lo=m+1;else hi=m;}
  let next=frames[lo]; while(frames[lo+1] && frames[lo+1]!.time-at<180){ lo++;next=frames[lo]; } const prev=frames[lo-1];
  if(next&&next.time-at<180)return next.id;
  if(prev&&at-prev.time<650)return prev.id;
  return undefined;
}
export function parseTrace(buffer:ArrayBuffer,name:string):Trace{
  if(buffer.byteLength>MAX_ZIP)throw Error('ZIP exceeds the 50 MB import limit.');
  let total=0,count=0;
  let files:Record<string,Uint8Array>;
  try{
    files=unzipSync(new Uint8Array(buffer),{filter(f){
      if(++count>12000)throw Error('Too many entries in this ZIP.');
      const leaf=f.name.split('/').pop()??'';
      const text=/^(?:test|trace|\d+-trace)\.(?:trace|network)$/.test(leaf) && leaf===f.name;
      const img=raster.test(f.name);
      if(!text&&!img)return false;
      total+=f.originalSize;
      if(total>MAX_EXTRACTED||f.originalSize>(text?MAX_TEXT:8*1024*1024))
        throw Error('Archive exceeds the safe extracted-size limit.');
      return true;
    }});
  }catch(e){
    if(e instanceof Error&&/limit|Too many/.test(e.message))throw e;
    throw Error('This file is not a readable Playwright trace ZIP.');
  }
  const traceNames=Object.keys(files).filter(n=>n.endsWith('.trace'));
  if(!traceNames.length)throw Error('No Playwright trace events found. Select a native trace.zip, not the CI artifact wrapper.');
  const actions:Action[]=[],requests:Request[]=[];
  const frames=new Map<string,{time:number;id:string}[]>();
  const versions=new Set<number>();
  let title='';
  for(const file of traceNames){
    const group=stream(file), contexts=new Map<string,Event>(), ends=new Map<string,Event>();
    let defaultGroup=group;
    for(const e of events(files[file]!,file)){
      const id=str(e.callId);
      if(e.type==='context-options'){
        if(finite(e.version))versions.add(e.version);
        if(!title)title=str(e.title);
        defaultGroup=str(e.contextId)||group;
      }
      if(e.type==='before'&&id)contexts.set(id,{...e,rdGroup:str(e.contextId)||defaultGroup});
      if(e.type==='after'&&id)ends.set(id,e);
      if(e.type==='screencast-frame'&&finite(e.timestamp)&&typeof e.file==='string'&&raster.test(e.file)){
        const frameGroup=(str(e.contextId)||defaultGroup)+'\0'+str(e.pageId);
        if(!frames.has(frameGroup))frames.set(frameGroup,[]);
        frames.get(frameGroup)!.push({time:e.timestamp,id:e.file});
      }
    }
    for(const [id,b] of contexts){
      const a=ends.get(id);
      const start=finite(b.startTime)?b.startTime:0;
      const end=finite(a?.endTime)?a.endTime:start;
      const verb=clean(str(b.apiName??b.title??b.method));
      const method=str(b.method??verb).split('.').at(-1)??verb;
      const error=labelError(a?.error);
      if(group==='test'&&!/^(?:expect|assert)/i.test(verb)&&!error)continue;
      if(!verb)continue;
      if(group!=='test'&&(!['Frame','Page','APIRequestContext'].includes(str(b.class)) || /^(newPage|setNetworkInterceptionPatterns|close)$/.test(method)))continue;
      const target=clean(str(b.params?.selector??b.params?.url??b.params?.locator));
      const token=clean(verb.replace(/\([^)]*\)\s*$/, ''));
      const page=str(b.pageId);
      actions.push({id:group+'\0'+id,key:group==='test'?'assert:'+token:method+'|'+target,title:verb,target,start,end,error,
        ...{_group:b.rdGroup,_page:page}});
    }
  }
  const browserIds=new Set(actions.filter(a=>groupOf(a.id)!=='test').map(a=>a.id.split('\0')[1]));
  for(let i=actions.length-1;i>=0;i--) if(groupOf(actions[i]!.id)==='test'&&browserIds.has(actions[i]!.id.split('\0')[1]))actions.splice(i,1);
  if(!versions.size)throw Error('No supported trace version marker found.');
  if([...versions].some(v=>v!==10))throw Error('Unsupported trace version: '+[...versions].join(', ')+'. RetryDiff currently reads native v10 traces.');
  if(actions.length>MAX_ACTIONS)throw Error('More than 750 comparable actions. Export a single shorter test per ZIP.');
  if(!actions.length)throw Error('No test actions found in this archive.');
  for(const list of frames.values())list.sort((a,b)=>a.time-b.time);
  const pageFrames=[...frames.values()].flat().sort((a,b)=>a.time-b.time);
  const images:Record<string,Uint8Array>=Object.create(null);
  for(const action of actions){
    const internal=action as Action&{_group:string;_page:string};
    const isTest=groupOf(action.id)==='test';
    const candidates=[...frames].filter(([g])=>g.startsWith(internal._group+'\0'));
    const groupFrames=frames.get(internal._group+'\0'+internal._page)??(candidates.length===1?candidates[0]![1]:isTest&&frames.size===1?pageFrames:undefined);
    const key=groupFrames&&frameAt(groupFrames,action.end);
    if(key&&files[key]){
      const bytes=files[key]!;
      const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
      const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71;
      if(jpeg||png){
        images[key]=bytes;action.frame=key;
      }
    }
    delete (internal as Partial<typeof internal>)._group;
    delete (internal as Partial<typeof internal>)._page;
  }
  for(const file of Object.keys(files).filter(n=>n.endsWith('.network'))){
    for(const e of events(files[file]!,file)){
      if(e.type!=='resource-snapshot'||!isObject(e.snapshot))continue;
      const s=e.snapshot,path=requestPath(str(s.request?.url,4000));
      const status=s.response?.status, start=s._monotonicTime;
      const method=str(s.request?.method,16);
      if(path&&method&&finite(start)&&finite(status)&&status>0)
        requests.push({method,path,status,start,group:stream(file)});
    }
  }
  actions.sort((a,b)=>a.start-b.start||a.end-b.end||a.id.localeCompare(b.id));
  requests.sort((a,b)=>a.start-b.start);
  return {name,title,version:[...versions][0]!,actions,requests,images};
}
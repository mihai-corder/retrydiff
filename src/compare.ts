import type {Action,Request,Trace} from './trace';
export type Signal={kind:'request'|'outcome'|'step';label:string;left?:string;right?:string};
export type Row={left?:Action;right?:Action;ambiguous?:boolean;signals:Signal[]};
const group=(a:Action)=>a.id.split('\0')[0];
function align(left:Action[],right:Action[]):Row[]{
  const width=right.length+1,dp=new Uint16Array((left.length+1)*width);
  for(let i=left.length-1;i>=0;i--)for(let j=right.length-1;j>=0;j--){
    const idx=i*width+j;
    dp[idx]=left[i]!.key===right[j]!.key?1+dp[idx+width+1]!:Math.max(dp[idx+width]!,dp[idx+1]!);
  }
  const rows:Row[]=[];
  let i=0,j=0;
  while(i<left.length||j<right.length){
    const l=left[i],r=right[j];
    if(l&&r&&l.key===r.key){rows.push({left:l,right:r,signals:[]});i++;j++;}
    else if(l&&(!r||dp[(i+1)*width+j]!>=dp[i*width+j+1]!)){
      rows.push({left:l,signals:[{kind:'step',label:'Action only on passing side',left:l.title}]});i++;
    }else if(r){rows.push({right:r,signals:[{kind:'step',label:'Action only on failing side',right:r.title}]});j++;}
  }
  return rows;
}
function byAction(trace:Trace){
  const map=new Map<string,Request[]>();
  const buckets=new Map<string,Action[]>();
  for(const a of trace.actions){const g=group(a);if(g==='test')continue;if(!buckets.has(g))buckets.set(g,[]);buckets.get(g)!.push(a);}
  for(const request of trace.requests){
    const candidates=buckets.get(request.group)??(buckets.size===1?[...buckets.values()][0]:undefined);
    if(!candidates?.length)continue;
    let lo=0,hi=candidates.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(candidates[mid]!.start<=request.start)lo=mid+1;else hi=mid;}
    const a=candidates[lo-1];
    if(!a||request.start>a.end+1500)continue;
    if(!map.has(a.id))map.set(a.id,[]);
    map.get(a.id)!.push(request);
  }
  return map;
}
function requestMap(list:Request[]){
  const map=new Map<string,Request[]>();
  for(const r of list){const k=r.method+' '+r.path;if(!map.has(k))map.set(k,[]);map.get(k)!.push(r);}
  return map;
}
export function compare(left:Trace,right:Trace):Row[]{
  const rows=align(left.actions,right.actions);
  const lRequests=byAction(left),rRequests=byAction(right);
  const sameInput=left===right;
  const counts=(actions:Action[])=>{const map=new Map<string,number>();for(const a of actions)map.set(a.key,(map.get(a.key)??0)+1);return map;};
  const lCount=counts(left.actions),rCount=counts(right.actions);
  for(const row of rows){
    const l=row.left,r=row.right;
    if(!l||!r)continue;
    const lc=lCount.get(l.key)??0,rc=rCount.get(r.key)??0;
    if(lc!==rc&&Math.max(lc,rc)>1){row.ambiguous=true;continue;}
    const lMap=requestMap(lRequests.get(l.id)??[]),rMap=requestMap(rRequests.get(r.id)??[]);
    for(const [key,lv] of lMap){
      const rv=rMap.get(key);
      if(!rv||lv.length!==rv.length)continue;
      for(let i=0;i<lv.length;i++)if(lv[i]!.status!==rv[i]!.status){
        row.signals.push({kind:'request',label:key,left:String(lv[i]!.status),right:String(rv[i]!.status)});
      }
    }
    if(!sameInput&&Boolean(l.error)!==Boolean(r.error)){
      row.signals.push({kind:'outcome',label:'Action outcome changed',left:l.error||'Completed',right:r.error||'Completed'});
    }
  }
  return rows;
}
export const changes=(rows:Row[])=>rows.flatMap((r,i)=>r.signals.length?[i]:[]);
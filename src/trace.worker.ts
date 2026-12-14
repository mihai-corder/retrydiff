import {parseTrace} from './trace';
type Input={id:number;left:ArrayBuffer;right:ArrayBuffer;names:[string,string]};
const worker=self as unknown as {onmessage:(e:MessageEvent<Input>)=>void;postMessage:(message:unknown,transfer?:Transferable[])=>void};
worker.onmessage=({data:{id,left,right,names}})=>{
  try{
    const passing=parseTrace(left,names[0]),failing=parseTrace(right,names[1]);
    const transfer=[...new Set([...Object.values(passing.images),...Object.values(failing.images)].map(a=>a.buffer))] as ArrayBuffer[];
    worker.postMessage({id,passing,failing},transfer);
  }catch(error){worker.postMessage({id,error:error instanceof Error?error.message:'Could not parse the traces.'});}
};
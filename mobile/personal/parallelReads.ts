export type ReadCapacity={local:number;web:number};
export async function readCapacity(load:()=>Promise<ReadCapacity>){
  const limit=(n:number)=>Number.isInteger(n)&&n>0?Math.min(n,3):1;
  try{
    const value=await load();
    const local=limit(value.local);
    return {local,web:Math.min(local,limit(value.web))};
  }catch{return {local:1,web:1};}
}

export type ReadMetrics={started:number;settled:number;peak:number;firstMs:number|null;elapsedMs:number;longestQueueMs:number};
/** Independent reads only. A lane represents a shared permission prompt or mutable resource. */
export async function parallelReads<T>(jobs:readonly T[], options:{
  workers:number;
  measured?:(summary:ReadMetrics)=>void;
  stopped:()=>boolean;
  lane?:(job:T)=>string|undefined;
  run:(job:T,index:number)=>Promise<void>;
}){
  if(!Number.isInteger(options.workers)||options.workers<1||options.workers>8)
    throw new RangeError('Invalid worker count');
  const start=performance.now();
  const summary:ReadMetrics={started:0,settled:0,peak:0,firstMs:null,elapsedMs:0,longestQueueMs:0};
  const waiting=jobs.map((job,index)=>({job,index,lane:options.lane?.(job)}));
  const occupied=new Set<string>();
  let failed=false,error:unknown;
  async function worker(){
    while(waiting.length&&!failed&&!options.stopped()){
      const pos=waiting.findIndex(({lane})=>!lane||!occupied.has(lane));
      // If only locked lanes remain their owners will pick up queued work.
      if(pos<0)return;
      const [{job,index,lane}]=waiting.splice(pos,1);
      if(lane)occupied.add(lane);
      summary.started++;
      summary.peak=Math.max(summary.peak,summary.started-summary.settled);
      summary.longestQueueMs=performance.now()-start;
      try{await options.run(job,index);}
      catch(e){if(!failed){failed=true;error=e;}}
      finally{
        if(lane)occupied.delete(lane);
        summary.settled++;
        summary.firstMs??=performance.now()-start;
      }
    }
  }
  await Promise.all(Array.from({length:Math.min(jobs.length,options.workers)},worker));
  summary.elapsedMs=performance.now()-start;
  options.measured?.(summary);
  if(failed)throw error;
}

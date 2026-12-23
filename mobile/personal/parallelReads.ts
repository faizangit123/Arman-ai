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
  ready?:(job:T)=>boolean;
  lane?:(job:T)=>string|readonly string[]|undefined;
  run:(job:T,index:number)=>Promise<void>;
}){
  if(!Number.isInteger(options.workers)||options.workers<1||options.workers>8)
    throw new RangeError('Invalid worker count');
  const start=performance.now();
  const summary:ReadMetrics={started:0,settled:0,peak:0,firstMs:null,elapsedMs:0,longestQueueMs:0};
  const waiting=jobs.map((job,index)=>{
    const key=options.lane?.(job);
    const lanes=typeof key==='string'?(key?[key]:[]):key??[];
    return {job,index,lanes};
  });
  const occupied=new Set<string>();
  let failed=false,error:unknown;
  // Schedule from one queue after each settlement. A blocked dependency
  // does not permanently retire a worker. Multiple children may become
  // eligible together, so refill every available slot before waiting.
  const running=new Set<Promise<void>>();
  async function execute(entry:typeof waiting[number]){
    const {job,index,lanes}=entry;
    for(const key of lanes)occupied.add(key);
    summary.started++;
    summary.peak=Math.max(summary.peak,summary.started-summary.settled);
    summary.longestQueueMs=performance.now()-start;
    try{await options.run(job,index);}
    catch(e){if(!failed){failed=true;error=e;}}
    finally{
      for(const key of lanes)occupied.delete(key);
      summary.settled++;
      summary.firstMs??=performance.now()-start;
    }
  }
  do{
    while(waiting.length&&running.size<options.workers&&!failed&&!options.stopped()){
      // Reserve every contested lane in source order, including when
      // a preceding operation is still waiting for another prerequisite.
      const reserved=new Set(occupied);
      const pos=waiting.findIndex(({lanes,job})=>{
        if((!options.ready||options.ready(job))&&lanes.every(key=>!reserved.has(key)))return true;
        for(const key of lanes)reserved.add(key);
        return false;
      });
      if(pos<0)break;
      const [entry]=waiting.splice(pos,1);
      const task=execute(entry).finally(()=>{running.delete(task);});
      running.add(task);
    }
    if(!running.size)break;
    await Promise.race(running);
  }while(running.size||waiting.length);
  summary.elapsedMs=performance.now()-start;
  options.measured?.(summary);
  if(failed)throw error;
}

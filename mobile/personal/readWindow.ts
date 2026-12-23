// A voice turn can end while independent source reads are still queued
// behind other questions. Keep completed evidence without admitting a
// late callback, retrying a timed-out operation or stopping sibling jobs.
export function readWindow(signal:AbortSignal,budgetMs:number,now=()=>performance.now()){
  const until=now()+budgetMs;
  const expired=()=>now()>=until;
  const stopped=()=>signal.aborted||expired();
  const failure=()=>Object.assign(new Error('Read window closed'),{code:signal.aborted?'STOPPED':'TIMEOUT'});
  const admit=<T>(start:()=>Promise<T>)=>new Promise<T>((resolve,reject)=>{
    if(stopped()){reject(failure());return;}
    let closed=false;
    let timer:ReturnType<typeof setTimeout>;
    const settle=(done:()=>void)=>{
      if(closed)return;
      closed=true;
      clearTimeout(timer);
      signal.removeEventListener('abort',cancel);
      if(stopped())reject(failure());
      else done();
    };
    const cancel=()=>settle(()=>reject(failure()));
    timer=setTimeout(cancel,Math.max(1,Math.ceil(until-now())));
    signal.addEventListener('abort',cancel);
    try{
      start().then(value=>settle(()=>resolve(value)),error=>settle(()=>reject(error)));
    }catch(error){settle(()=>reject(error));}
  });
  return {admit,stopped,expired};
}

// Workstation evidence only. Quarantine unfinished inference between
// trials. Never pass a result from a late completion to the app.
export function isolatedDeadline(){
  let pending,late=false,started,finished;
  return {
    async start(budget,work){
      if(pending||!Number.isFinite(budget)||budget<=0)throw Error('Invalid trial');
      started=performance.now();
      let timer;
      try{
        const timeout=new Promise(resolve=>{
          timer=setTimeout(()=>{late=true;resolve(undefined);},budget);
        });
        pending=Promise.resolve().then(work).finally(()=>{finished=performance.now();});
        const answer=await Promise.race([pending,timeout]);
        if(late||finished-started>=budget){late=true;return;}
        return answer;
      }finally{clearTimeout(timer);}
    },
    async finish(){
      if(!pending)return {};
      let failed=false;
      try{await pending;}catch{failed=true;}
      return {late,failed,workerMs:Math.round(finished-started)};
    },
  };
}

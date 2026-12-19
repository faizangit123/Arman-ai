import {searchUrl,validDraft,changedDetails,type Trip} from './searchReview.ts';

export type TravelHandoff={trip:Trip;at:number;state:'unknown'|'opened'|'failed'};

export function readHandoff(value:unknown):TravelHandoff|null{
  const h=value as TravelHandoff;
  if(!h||!validDraft(h.trip)||!['rail','flight'].includes(h.trip.kind)||
    !Number.isSafeInteger(h.at)||h.at<=0||!['unknown','opened','failed'].includes(h.state))return null;
  return h;
}
export function handoffStatus(h:TravelHandoff|null,trip:Trip){
  if(!h||changedDetails(h.trip,trip).length)return '';
  const when=new Date(h.at).toLocaleString();
  if(h.state==='unknown')return 'I couldn’t confirm whether Android opened the search requested at '+when+'. I haven’t repeated it.';
  if(h.state==='failed')return 'Android couldn’t open the search at '+when+'. Your trip is still here.';
  return 'Android accepted the Google search at '+when+'. I haven’t verified fares, payment or a ticket.';
}

// Both touch and speech use the same native launch boundary. Save the exact
// request before leaving the activity. A restored record is never a command.
export class SearchHandoff {
  private running=false;
  async open(trip:Trip,current:()=>boolean,store:(h:TravelHandoff)=>Promise<void>,
    launch:(url:string)=>Promise<unknown>,now=Date.now):Promise<TravelHandoff>{
    if(this.running)throw Error('Another search is opening.');
    this.running=true;
    try{
      const frozen={...trip};
      const at=now();
      const url=searchUrl(frozen,new Date(at));
      const pending:TravelHandoff={trip:frozen,at,state:'unknown'};
      await store(pending);
      let state:TravelHandoff['state']='failed';
      if(current()&&!changedDetails(trip,frozen).length&&searchUrl(frozen,new Date(now()))===url){
        try{
          const accepted=await launch(url);
          state=accepted===true?'opened':accepted===false?'failed':'unknown';
        }catch(error){
          const code=(error as {code?:string})?.code;
          if(code!=='HANDOFF'&&code!=='URL')state='unknown';
        }
      }
      const final={...pending,state};
      try{await store(final);}catch{return pending;}
      return final;
    }finally{this.running=false;}
  }
}

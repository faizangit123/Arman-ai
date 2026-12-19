import {changedDetails,reviewIssue,searchQuery,validDraft,type Trip} from './searchReview.ts';

// Only an explicitly injected sandbox can implement this contract. It cannot
// receive payment credentials or initiate a real payment.
export type Fare={
  id:string; service:string; depart:string; arrive:string; cabin:string;
  stops:number; luggage:string; terms:string; passengerLabel:string; paymentLabel:string;
  base:number; fees:number; savings:number; discount:string; total:number;
  currency:'INR'; checked:number; expires:number;
};
export type OrderState='unknown'|'pending'|'paymentRequired'|'paid'|'held'|'confirmed'|'issued'|'declined'|'cancelled'|'refunded';
type Result={attempt:string;offer:string;total:number;currency:'INR';state:OrderState;reference?:string};
export type Sandbox={
  merchant:string;
  list:(trip:Trip)=>Promise<Fare[]>;
  refresh:(trip:Trip,id:string)=>Promise<Fare|null>;
  checkout:(trip:Trip,fare:Fare,attempt:string)=>Promise<Result>;
  status:(attempt:string)=>Promise<Result>;
};
type Options={phase:'options';fares:Fare[]};
type Selected={phase:'selected'|'review'|'changed';fare:Fare;change?:string};
type Attempt={phase:'attempt';fare:Fare;result:Result};
export type Journey={trip:Trip;merchant:string}&(Options|Selected|Attempt);
type Vault={read:()=>Promise<string|null>;write:(value:string|null)=>Promise<void>};
export const money=(paise:number)=>'₹'+(paise/100).toLocaleString('en-IN',{maximumFractionDigits:2});
const labels=['id','service','depart','arrive','cabin','luggage','terms','passengerLabel','paymentLabel','discount'] as const;
function validFare(f:Fare){
  return !!f&&labels.every(k=>typeof f[k]==='string'&&f[k].trim().length>0&&f[k].length<=120&&!/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(f[k]))&&
    /^[A-Za-z0-9_-]{1,80}$/.test(f.id)&&Number.isInteger(f.stops)&&f.stops>=0&&f.stops<=20&&
    [f.base,f.fees,f.savings,f.total].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=9999999999)&&
    f.currency==='INR'&&f.total>0&&f.total===f.base+f.fees-f.savings&&f.savings<=f.base&&
    Number.isSafeInteger(f.checked)&&Number.isSafeInteger(f.expires)&&f.checked<f.expires;
}
function fresh(f:Fare,now:number){
  return validFare(f)&&f.checked<=now&&now-f.checked<120000&&f.expires>now;
}
function sameTerms(a:Fare,b:Fare){
  return labels.every(k=>a[k]===b[k])&&a.total===b.total&&a.fees===b.fees&&a.stops===b.stops&&
    a.base===b.base&&a.savings===b.savings;
}
const stages:Record<OrderState,string>={
  unknown:'Outcome unknown. Check status before doing anything else. I won’t resubmit.',
  pending:'Submitted. The provider is still processing this request.',
  paymentRequired:'Complete payment and authentication with the provider, then check status. No ticket is confirmed.',
  paid:'Payment accepted. A booking and ticket are still unconfirmed.',
  held:'Reservation held. Payment and ticket issuance are unconfirmed.',
  confirmed:'Booking confirmed. Ticket issuance is pending.',
  issued:'Ticket issued.',declined:'The provider declined the request.',
  cancelled:'Cancellation confirmed. Refund status is unverified.',refunded:'Refund confirmed.',
};
function validResult(result:Result,original:Result){
  return !!result&&result.attempt===original.attempt&&result.offer===original.offer&&result.currency==='INR'&&
    result.total===original.total&&Object.prototype.hasOwnProperty.call(stages,result.state)&&
    (!result.reference||typeof result.reference==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(result.reference))&&
    (!['confirmed','issued','cancelled','refunded'].includes(result.state)||!!result.reference);
}
export function statusMessage(result:Result){
  return 'Sandbox · '+stages[result.state]+(result.reference?' Reference '+result.reference+'.':'');
}
export function fareSummary(f:Fare){
  return [f.service,f.depart+' to '+f.arrive,f.cabin,money(f.total)+' total',f.terms].join(', ');
}
export function sameTrip(a:Trip,b:Trip){
  return !changedDetails(a,b).length;
}
export function tripAction(input:string){
  const q=input.trim().replace(/[.!?]+$/,'').toLowerCase();
  if(/^(?:compare fares|check fares|find fares|show fares|kiraya dikhao|किराया दिखाओ)$/.test(q))return 'list';
  if(/^(?:the |choose |select )?(?:first|1st|pehla|पहला)(?: one| option| fare)?$/.test(q))return 'first';
  if(/^(?:the |choose |select )?(?:second|2nd|doosra|दूसरा)(?: one| option| fare)?$/.test(q))return 'second';
  if(/^(?:the |choose |select )?(?:third|3rd|teesra|तीसरा)(?: one| option| fare)?$/.test(q))return 'third';
  if(/^(?:any discounts|check for discounts|discounts|koi discount|कोई छूट)$/.test(q))return 'discount';
  if(/^(?:book it|buy it|checkout|review fare|review checkout|recheck fare|book karo|बुक करो)$/.test(q))return 'review';
  if(/^(?:check (?:booking |order |ticket )?status|booking status|did it book|is it booked|ticket status)$/.test(q))return 'status';
  if(/^(?:cancel checkout|decline checkout|decline purchase|don.t buy|do not buy)$/.test(q))return 'decline';
  if(/^(?:confirm booking|pay now|approve checkout|confirm purchase|buy now)$/.test(q))return 'confirm';
}
export type TripAction=NonNullable<ReturnType<typeof tripAction>>;
const unavailable='I couldn’t verify this fare. Review the trip and check fares again.';
const changed='The terms changed. Review the new details before deciding.';
const expired='That fare expired. Check fares again.';
const interrupted='Checkout paused. Review the fare again to continue.';
const blocked='There is already a checkout record. Check its status. I won’t submit again.';

// One instance is shared between the compact and expanded React roots.
// Persist the attempt before calling checkout. After that only status may run.
export class TripDesk{
  private row:Journey|null=null;
  private listeners=new Set<()=>void>();
  private running=false;
  private generation=0;
  private loaded=false;
  private loading?:Promise<void>;
  private readonly provider:Sandbox;
  private readonly vault:Vault;
  private readonly now:()=>number;
  constructor(provider:Sandbox,vault:Vault,now=Date.now){
    this.provider=provider;
    this.vault=vault;
    this.now=now;
  }
  snapshot=()=>this.row;
  subscribe=(listener:()=>void)=>{this.listeners.add(listener);return ()=>{this.listeners.delete(listener);};};
  private publish(next:Journey|null){
    this.row=next;
    this.listeners.forEach(fn=>fn());
  }
  private async persist(next:Journey|null){
    await this.vault.write(next?JSON.stringify(next):null);
    this.publish(next);
  }
  restore(){
    if(!this.loading)this.loading=this.load().catch(error=>{this.loading=undefined;throw error;});
    return this.loading;
  }
  private async load(){
    const raw=await this.vault.read();
    if(raw!==null){
      const j:Journey=JSON.parse(raw);
      if(!j||j.merchant!==this.provider.merchant||!validDraft(j.trip)||
        !['rail','flight'].includes(j.trip.kind))throw Error('Invalid trip checkpoint');
      if(j.phase==='attempt'){
        if(!validFare(j.fare)||!j.result||j.result.offer!==j.fare.id||j.result.total!==j.fare.total||
          !j.result.attempt||!validResult(j.result,j.result))throw Error('Invalid checkout record');
        this.publish(j);
      }else if(j.phase==='options'){
        if(!Array.isArray(j.fares)||!j.fares.every(validFare))throw Error('Invalid fares');
        this.publish(j);
      }else if(validFare(j.fare)&&['review','changed','selected'].includes(j.phase)){
        // Returning to an interrupted review always requires a fresh recheck.
        this.publish({...j,phase:'selected'});
      }else throw Error('Unsupported checkout record');
    }
    this.loaded=true;
  }
  interrupt(){
    this.generation++;
    if(this.row?.phase==='review')this.publish({...this.row,phase:'selected'});
  }
  async discard(){
    this.interrupt();
    await this.restore();
    if(!this.running&&this.row&&this.row.phase!=='attempt')await this.persist(null);
  }
  async run(trip:Trip,action:TripAction,approval?:Journey,active=()=>true):Promise<string>{
    if(this.running)return 'A fare request is already in progress.';
    this.running=true;
    const generation=this.generation;
    const current=()=>generation===this.generation&&active();
    try{
      if(!this.loaded)await this.restore();
      if(!current())return interrupted;
      const row=this.row;
      if(row?.phase==='attempt'){
        if(action!=='status')return blocked;
        try{
          const result=await this.provider.status(row.result.attempt);
          return await this.receive(row,result);
        }catch{return 'Status unavailable. Last known result. '+statusMessage(row.result);}
      }
      if(action==='status')return 'No checkout has been submitted.';
      if(action==='decline'){
        await this.persist(null);
        return 'Checkout declined. No order was submitted.';
      }
      if(!validDraft(trip)||reviewIssue(trip,new Date(this.now())))return reviewIssue(trip,new Date(this.now()))||unavailable;
      const base={merchant:this.provider.merchant,trip:{...trip}};
      if(action==='list'){
        const fares=await this.provider.list({...trip});
        if(!current())return interrupted;
        if(!Array.isArray(fares)||!fares.length||fares.length>3||new Set(fares.map(f=>f.id)).size!==fares.length||
          !fares.every(f=>fresh(f,this.now())))return unavailable;
        await this.persist({...base,phase:'options',fares});
        return 'Sandbox fares. '+fares.map((f,i)=>(i+1)+'. '+fareSummary(f)).join('. ')+'. Which option?';
      }
      if(!row||!sameTrip(trip,row.trip))return 'Check fares for this trip first.';
      if(row.phase==='options'){
        const index=['first','second','third'].indexOf(action);
        const fare=row.fares[index];
        if(!fare)return 'Choose an available fare first.';
        if(!fresh(fare,this.now()))return expired;
        await this.persist({...base,phase:'selected',fare});
        return 'Sandbox selection. '+fareSummary(fare)+'. Say “review fare” to recheck it.';
      }
      if(action==='discount')return 'Sandbox. '+row.fare.discount+'. Applied savings '+money(row.fare.savings)+'.';
      if(action!=='review'&&action!=='confirm')return 'Say “compare fares” to see the options again.';
      if(action==='confirm'&&(approval!==row||row.phase!=='review'))return 'Review the fare and use the exact checkout button to approve it.';
      if(!fresh(row.fare,this.now()))return expired;
      const newer=await this.provider.refresh({...trip},row.fare.id);
      if(!current())return interrupted;
      if(!newer||!fresh(newer,this.now())||newer.id!==row.fare.id){
        await this.persist(null);
        return unavailable;
      }
      if(!sameTerms(row.fare,newer)){
        const difference=row.fare.total!==newer.total?'Fare changed from '+money(row.fare.total)+' to '+money(newer.total)+'.':changed;
        await this.persist({...base,phase:'changed',fare:newer,change:difference});
        return 'Sandbox. '+difference+' No order was submitted. Review the fare again.';
      }
      if(trip.budget&&newer.total>Number(trip.budget)*100)return 'Above your total budget. Choose another option or edit the budget.';
      if(action==='review'){
        await this.persist({...base,phase:'review',fare:newer});
        if(!current()){this.interrupt();return interrupted;}
        return 'Sandbox review. '+base.merchant+'. '+searchQuery(trip)+'. '+fareSummary(newer)+'. '+newer.passengerLabel+'. '+newer.paymentLabel+'. Check the details before approving.';
      }
      if(!fresh(row.fare,this.now()))return expired;
      const attempt=base.merchant+'-'+newer.id+'-'+this.now();
      const pending:Journey={...base,phase:'attempt',fare:newer,
        result:{attempt,offer:newer.id,total:newer.total,currency:'INR',state:'unknown'}};
      await this.persist(pending);
      if(!current()||!fresh(row.fare,this.now())||!fresh(newer,this.now())){
        await this.persist({...base,phase:'selected',fare:newer});
        return interrupted;
      }
      try{
        const result=await this.provider.checkout({...trip},{...newer},attempt);
        return await this.receive(pending,result);
      }catch{return statusMessage(pending.result);}
    }catch{
      this.interrupt();
      return this.row?.phase==='attempt'?statusMessage(this.row.result):
        'Couldn’t verify or save this step. Checkout is paused. Check status before continuing.';
    }finally{this.running=false;}
  }
  private async receive(row:Journey&Attempt,result:Result){
    if(!validResult(result,row.result)||result.state==='unknown'||
      (row.result.reference&&row.result.reference!==result.reference)||
      (['declined','refunded'].includes(row.result.state)&&row.result.state!==result.state)){
      return 'No matching update. '+statusMessage(row.result);
    }
    await this.persist({...row,result});
    return statusMessage(result);
  }
}

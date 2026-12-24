export type ModelState = 'installed'|'available'|'scheduled'|'requested'|'downloaded'|'failed'|'unknown'|'busy'|'unavailable';

export function modelMessage(state:ModelState,tag:string) {
  switch(state) {
    case 'installed': return 'Android lists '+tag+' for offline recognition.';
    case 'available': return 'Android offers '+tag+' for offline recognition. A download uses data and device storage.';
    case 'scheduled': return 'Android queued the '+tag+' download. Check again after it finishes.';
    case 'requested': return 'Download requested. Finish any Android prompts, then check again.';
    case 'downloaded': return 'Android reported a download. Check again to verify the installed language.';
    case 'failed': return 'Android could not complete the request. Check your connection and available storage, or type instead.';
    case 'busy': return 'Android is still handling another language request. Check again shortly.';
    case 'unavailable': return 'Use Android speech settings to manage offline languages on this device.';
    default: return 'Android could not verify offline recognition for '+tag+'. A download may use data and storage.';
  }
}

export async function queryModel(tag:string,download:boolean,request:(tag:string,download:boolean)=>Promise<ModelState>){
  const result=await request(tag,download);
  if(result!=='downloaded')return result;
  const checked=await request(tag,false).catch(()=>'unknown');
  return checked==='installed'||checked==='scheduled'?checked:'downloaded';
}

export function matchesModel(locale:string,installed:string[]) {
  const normalize=(value:string)=>value.toLowerCase().replace(/_/g,'-');
  return installed.some(code=>normalize(code)===normalize(locale));
}

export type OfflineVoiceState='installed'|'regional'|'missing'|'busy'|'unknown';

// Checking inventory is never evidence that the selected pack will
// synthesize a particular reply or that any audio was heard.
export function voiceInventory(read:(tag:string,refresh:boolean)=>Promise<unknown>,show:(state:OfflineVoiceState)=>void){
  let revision=0;
  let pending=false;
  return {
    clear(){revision++;pending=false;},
    async check(tag:string,refresh=false){
      if(pending)return;
      const id=++revision;
      pending=true;
      let result:unknown;
      try{
        if(/^[a-z]{2,3}-[A-Z]{2}$/.test(tag))result=await read(tag,refresh);
      }catch{result=undefined;}
      if(id!==revision)return;
      pending=false;
      show(result==='installed'||result==='regional'||result==='missing'||result==='busy'?result:'unknown');
    },
  };
}

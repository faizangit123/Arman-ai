import {design} from './design';
import React,{useEffect,useState} from 'react';
import {Text,TextInput,View} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {Action} from './AssistantUI';
import {automaticMode,freeMode,keySlot,validProviderKey,reviewGrantKey} from './intelligence/freeOnline';
import {reviewedLlamaKey,webGrantKey,workerModelGrant,reviewedThreadKey,bothMode,workersMode,workersReview,workersKey,readWorkers,workerCredentials,contextKey,planningKey,titles} from './intelligence/routes';
import {searchOnly,managedMode,managedOrigin,enrollManaged,stopEnrollment,disconnectManaged,lastRoute,revokeOnline} from './intelligence/androidOnline';
import {endOnlineSession} from './onlineSession';
import {desktopPair} from './desktopPair';
import {ServiceCheck,type SampleAudio} from './ServiceCheck';
import {PhoneModelPanel} from './PhoneModelPanel';

export function MobileEngine({audio}:{audio:SampleAudio}){
  const [state,setState]=useState<{mode:string;origin:string;web:boolean}>();
  const [busy,setBusy]=useState(false),[detail,setDetail]=useState(false),[note,setNote]=useState('');
  const mounted=React.useRef(true),working=React.useRef(false);
  const load=async()=>{
    const [mode,origin,web]=await Promise.all([SecureStore.getItemAsync('inference.mode'),managedOrigin(),SecureStore.getItemAsync(webGrantKey)]);
    if(mounted.current)setState({mode:mode??'phone',origin,web:!!mode&&(mode==='phone'?web===searchOnly:mode===web)});
  };
  useEffect(()=>{
    mounted.current=true;
    void load().catch(()=>setNote('Could not check your privacy choices.'));
    return ()=>{mounted.current=false;stopEnrollment();};
  },[]);
  const legacy=!!state&&!['auto','phone',managedMode].includes(state.mode);
  const online=state?.mode===managedMode;
  async function choose(action:'managed'|'phone'|'search'){
    if(working.current||!state)return;
    working.current=true;setBusy(true);setNote('');
    try{
      revokeOnline();endOnlineSession();
      if(action==='search'){
        if(legacy||((await SecureStore.getItemAsync('inference.mode'))??'phone')!==state.mode)return;
        if(!online&&state.mode!=='phone')return;
        if(!online)await SecureStore.setItemAsync('inference.mode','phone');
        if(state.web)await SecureStore.deleteItemAsync(webGrantKey);
        else await SecureStore.setItemAsync(webGrantKey,online?managedMode:searchOnly);
      }else if(action==='phone'){
        await SecureStore.setItemAsync('inference.mode','phone');
        if(state.web)await SecureStore.deleteItemAsync(webGrantKey);
        if(online&&!await disconnectManaged())setNote('Online answers are off here. The service could not confirm disconnection.');
      }else{
        if(!state.origin||legacy)return;
        if(!await enrollManaged()){
          if(mounted.current)setNote('Online help couldn’t connect. You can still talk, type and set reminders on this phone.');
          return;
        }
        if(!mounted.current||((await SecureStore.getItemAsync('inference.mode'))??'phone')!==state.mode)return;
        if(!online)await SecureStore.deleteItemAsync(webGrantKey);
        if(mounted.current)await SecureStore.setItemAsync('inference.mode',managedMode);
      }
    }catch{if(mounted.current)setNote('Could not confirm this change. Check the selected option.');}
    finally{
      revokeOnline();working.current=false;
      if(mounted.current){setBusy(false);void load().catch(()=>setState(undefined));}
    }
  }
  const label={color:design.color.text,fontFamily:design.type.family};
  if(detail)return <View style={{gap:12}}>
    <Action title="Back to privacy" onPress={()=>{setDetail(false);void load().catch(()=>setState(undefined));}}/>
    <DeveloperEngine audio={audio}/>
  </View>;
  return <View style={{gap:14}}>
    <Text style={label} accessibilityLiveRegion="polite">{!state?'Checking your choices…':online?'Ask before sharing a public question':legacy?'Your previous connection is still selected.':'Answers on this phone'}</Text>
    <Text style={label}>You can talk, type and set reminders without online help. Personal memory and app controls stay on your phone.</Text>
    {(online||legacy)&&<Action title="Use this phone only for answers" disabled={busy} onPress={()=>void choose('phone')}/>}
    {state?.origin&&!legacy?<><Text style={label}>With your permission Google Play checks this installation. Arman’s service at {state.origin} sends only the question you approve and its language to OpenRouter and a free model provider. They may keep safety logs. No audio, contact list or files are shared with them.</Text>
      <Action title={busy?'Saving…':online?'Reconnect online help':'Allow online help · ask each time'} disabled={busy||audio.blocked} onPress={()=>void choose('managed')}/>
    </>:!legacy&&state?<Text style={label}>Online answers aren’t available in this edition. You can still ask to look up public sources.</Text>:null}
    {state&&!legacy&&state.mode!=='auto'&&<><Text style={label}>Automatic research allows public questions to go to search services and source sites for fact checks. This is separate from online answers.</Text>
      <Action title={state?.web?'Stop automatic research':'Allow automatic public research'} disabled={busy} onPress={()=>void choose('search')}/></>}
    {!!note&&<Text accessibilityLiveRegion="polite" style={label}>{note}</Text>}
    {(__DEV__||legacy)&&<Action title={legacy?'Manage previous connection':'Developer diagnostics'} disabled={busy} onPress={()=>setDetail(true)}/>}
  </View>;
}

function DeveloperEngine({audio}:{audio:SampleAudio}){
  const [mode,setMode]=useState('phone'),[url,setUrl]=useState(''),[token,setToken]=useState(''),[message,setMessage]=useState('');
  const [connected,setConnected]=useState(false),[paired,setPaired]=useState(false),[loaded,setLoaded]=useState(false);
  const [access,setAccess]=useState(''),[configure,setConfigure]=useState(false);
  const [account,setAccount]=useState(''),[secret,setSecret]=useState(''),[workers,setWorkers]=useState(false);
  const [follow,setFollow]=useState(false);
  const [thread,setThread]=useState(false);
  const [plan,setPlan]=useState(false);
  const [multilingual,setMultilingual]=useState(false);
  const [manual,setManual]=useState(false),[automaticWeb,setAutomaticWeb]=useState(false);
  const [check,setCheck]=useState(false);
  const onlineModes=[automaticMode,freeMode,workersMode,workersReview,bothMode];
  const [hasKey,setHasKey]=useState(false);
  const recent=lastRoute();
  const status=recent?.stages.test?undefined:recent;
  const [busy,setBusy]=useState(false),[setup,setSetup]=useState(false);
  useEffect(()=>{
    let active=true;
    void Promise.all([SecureStore.getItemAsync('inference.mode'),SecureStore.getItemAsync('relay.connection'),desktopPair(),SecureStore.getItemAsync(keySlot),
      SecureStore.getItemAsync(workersKey),SecureStore.getItemAsync(contextKey),SecureStore.getItemAsync(planningKey),SecureStore.getItemAsync(reviewGrantKey),SecureStore.getItemAsync(workerModelGrant),SecureStore.getItemAsync(reviewedLlamaKey),SecureStore.getItemAsync(webGrantKey),SecureStore.getItemAsync(reviewedThreadKey)])
      .then(([value,relay,desktop,key,cloud,grant,orderGrant,checkGrant,modelGrant,pinned,web,scope])=>{if(active){
        setThread(!!value&&value===grant&&value===scope&&(value===workersReview||value===freeMode));
        setManual(value===workersReview&&pinned===value);
        setAutomaticWeb(!!value&&web===value);
        setMultilingual(!!value&&modelGrant===value);
        setCheck(!!value&&value===checkGrant);
        setPlan(!!value&&value===orderGrant);setWorkers(!!readWorkers(cloud));setFollow(!!value&&value===grant);setHasKey(!!key&&validProviderKey(key));setMode(value&&(onlineModes.includes(value)||value==='desktop'||value==='online')?value:'phone');setConnected(Boolean(relay));setPaired(Boolean(desktop?.certificate));setLoaded(true);}})
      .catch(()=>{if(active)setMessage('Could not read AI connection preferences.');});
    return ()=>{active=false;};
  },[]);
  async function clearOptionalRoutes(){
    await SecureStore.deleteItemAsync(reviewedThreadKey);setThread(false);
    await SecureStore.deleteItemAsync(webGrantKey);setAutomaticWeb(false);
    await SecureStore.deleteItemAsync(reviewedLlamaKey);setManual(false);
    await SecureStore.deleteItemAsync(workerModelGrant);setMultilingual(false);
  }
  async function preference(key:string,enabled:boolean,update:(next:boolean)=>void){
    setBusy(true);revokeOnline();
    try{
      if(enabled)await SecureStore.deleteItemAsync(key);
      else{
        if(await SecureStore.getItemAsync('inference.mode')!==mode)throw Error();
        await SecureStore.setItemAsync(key,mode);
      }
      update(!enabled);
    }catch{setMessage('Could not save this preference. Check the current mode and try again.');}
    finally{setBusy(false);}
  }
  async function suspendGrant(){
    // A failed key replacement must never activate another account under an old grant.
    await SecureStore.setItemAsync('inference.mode','phone');
    setMode('phone');endOnlineSession();
    await clearOptionalRoutes();
    await SecureStore.deleteItemAsync(reviewGrantKey);setCheck(false);
    await SecureStore.deleteItemAsync(planningKey);setPlan(false);
    await SecureStore.deleteItemAsync(contextKey);
    setFollow(false);
  }
  async function select(value:string){
    setBusy(true);
    revokeOnline();
    try{
      if(value===workersMode||value===workersReview){
        if(account.trim()||secret.trim()){
          if(!workerCredentials(account.trim(),secret.trim()))throw Error('Check the Cloudflare account ID and scoped token.');
          await suspendGrant();
          const serialized=JSON.stringify({account:account.trim(),token:secret.trim()});
          await SecureStore.setItemAsync(workersKey,serialized);
          if(await SecureStore.getItemAsync(workersKey)!==serialized)throw Error('Could not verify Cloudflare access settings.');
          setWorkers(true);
        }else if(!readWorkers(await SecureStore.getItemAsync(workersKey)))throw Error('Cloudflare access is missing.');
      }
      if(value===bothMode&&(!workers||!hasKey))throw Error('Save each service separately first.');
      if(value===freeMode||value===automaticMode){
        const key=access.trim()||await SecureStore.getItemAsync(keySlot);
        if(!key||!validProviderKey(key))throw Error('Enter a valid OpenRouter API key.');
        if(access.trim())await suspendGrant();
        await SecureStore.setItemAsync(keySlot,key);
        if(await SecureStore.getItemAsync(keySlot)!==key)throw Error('Could not verify the saved key.');
        setHasKey(true);
      }
      if(value==='desktop' && !(await desktopPair())?.certificate)throw Error('Use Link a desktop to pair with an updated Windows installation.');
      if(value==='online'){
        const address=new URL(url.trim());
        if(address.protocol!=='https:' || address.username || address.password || address.search || address.hash || token.trim().length<32)
          throw Error('Enter the HTTPS chat address and a current access pass from your private service.');
        await suspendGrant();
        await SecureStore.setItemAsync('relay.connection',JSON.stringify({url:address.toString(),token:token.trim(),followups:true}));
        setConnected(true);
      }
      await clearOptionalRoutes();
      await SecureStore.deleteItemAsync(reviewGrantKey);setCheck(false);
      await SecureStore.deleteItemAsync(planningKey);setPlan(false);
      await SecureStore.deleteItemAsync(contextKey);
      setFollow(false);
      await SecureStore.setItemAsync('inference.mode',value);
      endOnlineSession();
      setAccount('');setSecret('');setAccess('');setConfigure(false);setMode(value);setToken('');setSetup(false);setMessage('');
    }catch(error){setMessage(error instanceof Error?error.message:'Could not save preferences.');}
    finally{setBusy(false);}
  }
  const input={backgroundColor:design.color.raised,minHeight:52,borderWidth:1,borderColor:design.color.line,color:design.color.text,fontFamily:design.type.family,padding:12,borderRadius:10};
  const choice=(value:string,label:string)=>label+(loaded&&mode===value?' · Selected':'');
  return <View style={{gap:12}}><Text style={{color:design.color.text,fontFamily:design.type.family}}>{!loaded?'Reading connection preferences…':mode===bothMode?'Automatic · Both free services allowed. One switch before playback.':mode===workersMode||mode===workersReview?'Cloudflare Workers AI · '+(manual?'Llama 3.3 70B · review each turn':multilingual?'Reviewed models allowed':'Gemma 4')+' · Free accounts only.':mode===automaticMode?'Automatic · Free online AI for public turns and local AI for private or offline work.':mode===freeMode?'Online first for approved public turns. Private work stays on your phone.':mode==='desktop'?'Ollama needs the paired computer online over USB.':mode==='phone'||!connected?'Chat uses the model on this phone.':'Chat tries your private online service first. Offline actions remain available.'}</Text>
    <Text style={{color:design.color.secondary,fontFamily:design.type.family}}>Public conversation, reasoning and planning can use a free model. You choose what to share. Tools, permissions and memory stay on this phone.</Text>
    <Action title={choice(automaticMode,'Automatic · Free online AI')} disabled={busy||!loaded} onPress={()=>setConfigure(!configure)}/>
    {mode===freeMode&&<Text style={{color:design.color.secondary}}>Review each turn · Selected</Text>}
    {mode===workersMode&&<Text style={{color:design.color.secondary}}>Cloudflare only · Selected</Text>}
    {mode===workersReview&&<Text style={{color:design.color.secondary}}>Cloudflare review · Selected</Text>}
    {mode===bothMode&&<Text style={{color:design.color.secondary}}>Automatic switching · Selected</Text>}
    {loaded&&!busy&&<ServiceCheck key={mode} audio={audio} mode={mode} saved={{openrouter:hasKey,workers}}/>}
    {onlineModes.includes(mode)&&status?.excluded&&Object.entries(status.excluded).map(([id,reason])=>
      <Text key={id} style={{color:design.color.secondary}}>{titles[id as keyof typeof titles]} · {reason}</Text>)}
    {onlineModes.includes(mode)&&status?.service&&<Text style={{color:design.color.secondary}}>{titles[status.service]} · {status.reason}</Text>}
    {onlineModes.includes(mode)&&status&&<Text accessibilityLiveRegion="polite" style={{color:design.color.secondary}}>Last online request · {({
      cost:'Free access unverified · Using phone',quota:'Rate limited · Using phone',offline:'Offline · Using phone',
      credentials:'Check your key · Using phone',unavailable:'Service unavailable · Using phone',
      declined:'Kept on phone',rejected:'Reply unverified · Using phone',online:'Received',received:'Checking reply',
      consent:'Awaiting permission',sending:'Request in progress',cancelled:'Cancelled',local:'On phone'
    })[status.state]}{status.model?' · '+status.model:''}
      {status.elapsed!==undefined?' · '+status.elapsed+' ms':''}
      {status.usage?.cost===0?' · Reported $0':status.usage?' · Free eligibility only':''}
      {status.usage?.input!==undefined&&status.usage.output!==undefined?' · '+status.usage.input+' in / '+status.usage.output+' out tokens':''}</Text>}
    {onlineModes.includes(mode)&&status&&<>
      <Text style={{color:design.color.secondary}}>Account checks · {status.stages.preflightMs??'—'} ms · Consent · {status.stages.consentMs??'—'} ms</Text>
      <Text style={{color:design.color.secondary}}>Caption +{status.stages.captionMs??'—'} ms · First spoken range +{status.stages.rangeMs??'—'} ms</Text>
      {status.stages.attempts.map((attempt,i)=><Text key={i} style={{color:design.color.secondary}}>
        {titles[attempt.service]} · Requested {attempt.requestedModel??'—'}{'\n'}
        First network data +{attempt.firstChunkMs??'—'} ms · HTTP {attempt.http??'—'} · Transport end +{attempt.transportMs??'—'} ms{'\n'}
        Request +{attempt.requestMs??'—'} ms · First content +{attempt.contentMs??'—'} ms · Parsed +{attempt.parsedMs??'—'} ms{attempt.review?' · Review '+(attempt.reviewPath??'precheck')+' · '+attempt.review+' +'+attempt.reviewedMs+' ms':''}
        {attempt.reviewRequestMs!==undefined?' · Separate check · '+(attempt.reviewModel??'Model unconfirmed')+' · '+(attempt.reviewCost===0?'Reported $0':'Cost not reported')+' · HTTP '+(attempt.reviewHttp??'—'):''}{attempt.failure?' · Stopped at '+attempt.failure:' · Accepted +'+(attempt.acceptedMs??'—')+' ms'}
      </Text>)}
      <Text style={{color:design.color.secondary}}>Android playback callbacks · Start +{status.stages.playbackMs??'—'} ms · {status.stages.interrupted?'Interrupted':'End +'+(status.stages.completedMs??'—')+' ms'}</Text>
    </>}
    {configure&&<>
      <Text style={{color:design.color.text}}>OpenRouter only</Text>
      <Text style={{color:design.color.secondary}}>Requires a free-tier OpenRouter account. Your key is stored securely on this phone. Arman checks account eligibility with OpenRouter before sharing text. Automatic sends eligible public typed or spoken text and language instructions to OpenRouter and a free provider it selects. It does this for each eligible turn until you change modes. No microphone audio, saved memories, files or tool results. Safety logs may be retained. Choose review for each turn if you prefer to check the text first. If the free route is unavailable, Arman uses the phone. No paid fallback.</Text>
      <TextInput style={input} accessibilityLabel="OpenRouter API key" placeholderTextColor={design.color.secondary}
        placeholder={hasKey?'Saved key · enter to replace':'OpenRouter API key'} secureTextEntry autoComplete="off" autoCorrect={false} autoCapitalize="none" maxLength={240} value={access} onChangeText={setAccess}/>
      <Action title="Allow public turns automatically" disabled={busy||(!hasKey&&!access.trim())} onPress={()=>void select(automaticMode)}/>
      <Action title={choice(freeMode,'Review each turn')} disabled={busy||(!hasKey&&!access.trim())} onPress={()=>void select(freeMode)}/>
      <Text style={{color:design.color.text}}>Cloudflare Workers AI only · Gemma 4</Text>
      <Text style={{color:design.color.secondary}}>Use a Workers Free account with no paid subscriptions. Grant Workers AI Read and Edit and Billing Read for that account only. Arman checks subscriptions and model access first. Only eligible public text and instructions go to Cloudflare. Standard inference is transient, subject to legal exceptions. Global processing may occur. No shared token, gateway credits or paid upgrade.</Text>
      <TextInput style={input} accessibilityLabel="Cloudflare account ID" placeholder="Account ID" autoCapitalize="none" autoCorrect={false} autoComplete="off" value={account} onChangeText={setAccount} maxLength={32}/>
      <TextInput style={input} accessibilityLabel="Cloudflare scoped token" placeholder={workers?'Token saved · enter both fields to replace':'Scoped token'} secureTextEntry autoCapitalize="none" autoComplete="off" autoCorrect={false} maxLength={190} value={secret} onChangeText={setSecret}/>
      <Action title={choice(workersMode,'Allow Cloudflare for public turns')} disabled={busy} onPress={()=>void select(workersMode)}/>
      <Action title={choice(workersReview,'Review every Cloudflare turn')} disabled={busy} onPress={()=>void select(workersReview)}/>
      {workers&&hasKey&&<>
        <Text style={{color:design.color.secondary}}>Allow both saved services for public requests. Arman may send the same question to the second service once if the first is busy or unavailable before answering. Follow-ups with context stay with one service. This replaces per-turn review.</Text>
        <Action title={choice(bothMode,'Allow both and automatic switching')} disabled={busy||!!access||!!account||!!secret} onPress={()=>void select(bothMode)}/>
      </>}
    </>}
    {loaded&&onlineModes.includes(mode)&&<>
      <Text style={{color:design.color.secondary}}>Public fact checks · Search Mwmbl and Wiby and read public pages before answering changing or uncertain questions. Only public search terms and refinements are sent. This is separate from AI sharing. Private and offline turns stay local.</Text>
      <Action title={automaticWeb?'Turn off automatic public searches':'Allow automatic public searches'} disabled={busy}
        onPress={()=>void preference(webGrantKey,automaticWeb,setAutomaticWeb)}/>
    </>}
    {workers&&mode===workersReview&&<>
      <Text style={{color:design.color.secondary}}>Manual model trial · Choose Llama 3.3 70B for ordinary Cloudflare turns. Review each public question before sending. Uses free quota. No automatic ranking change.</Text>
      <Action title={manual?'End manual Llama trial':'Review each turn with Llama 3.3 70B'} disabled={busy}
        onPress={()=>void preference(reviewedLlamaKey,manual,setManual)}/>
    </>}
    {workers&&!manual&&[workersMode,workersReview,bothMode].includes(mode)&&<>
      <Text style={{color:design.color.secondary}}>Gemma 4 is the default. Allow Llama 3.3 70B on this same Workers Free account only when Android listener trials show better results for the task and language. Unrated models stay out of automatic selection. Public samples do not qualify a model.</Text>
      <Action title={multilingual?'Use Gemma 4 only':'Allow qualified Workers models'} disabled={busy} onPress={()=>void (async()=>{
        setBusy(true);revokeOnline();
        try{
          if(multilingual)await SecureStore.deleteItemAsync(workerModelGrant);
          else await SecureStore.setItemAsync(workerModelGrant,mode);
          setMultilingual(!multilingual);
        }catch{setMessage('Could not update model selection.');}finally{setBusy(false);}
      })()}/>
    </>}
    {(mode===automaticMode||mode===bothMode)&&<>
      <Text style={{color:design.color.secondary}}>Optional research planning sends a numbered list of public search terms to OpenRouter and its free provider when more questions are queued than can run at once. Only the order can change. Private tasks and results stay local.</Text>
      <Action title={plan?'Disable online research planning':'Allow OpenRouter to prioritize public reads'} disabled={busy} onPress={()=>void (async()=>{
        setBusy(true);revokeOnline();
        try{
          if(plan)await SecureStore.deleteItemAsync(planningKey);
          else await SecureStore.setItemAsync(planningKey,mode);
          setPlan(!plan);
        }catch{setMessage('Could not update research planning.');}finally{setBusy(false);}
      })()}/>
    </>}
    {[automaticMode,workersMode,bothMode].includes(mode)&&<>
      <Text style={{color:design.color.secondary}}>Optional advice check · If a suggestion or restriction needs review and the phone model is cold, let the same service assess its public reply and approved question once. May use a different model and extra free quota. No private history. Off by default.</Text>
      <Action title={check?'Use phone review only':'Allow same-service answer checks'} disabled={busy} onPress={()=>void (async()=>{
        setBusy(true);revokeOnline();
        try{
          if(check)await SecureStore.deleteItemAsync(reviewGrantKey);
          else await SecureStore.setItemAsync(reviewGrantKey,mode);
          setCheck(!check);
        }catch{setMessage('Could not update answer checks.');}finally{setBusy(false);}
      })()}/>
    </>}
    {onlineModes.includes(mode)&&<>
      <Text style={{color:design.color.secondary}}>{thread?'Review includes up to three earlier approved public questions.':'Optional follow-ups include only the last approved public question.'} Same service for three minutes. No assistant replies or private history.</Text>
      <Action title={follow?'Clear and disable follow-ups':'Allow previous public question'} disabled={busy} onPress={()=>void (async()=>{
        setBusy(true);revokeOnline();
        try{
          await SecureStore.deleteItemAsync(reviewedThreadKey);setThread(false);
          if(follow)await SecureStore.deleteItemAsync(contextKey);
          else await SecureStore.setItemAsync(contextKey,mode);
          setFollow(!follow);
        }catch{setMessage('Could not change the sharing setting.');}finally{setBusy(false);}
      })()}/>
      {follow&&(mode===workersReview||mode===freeMode)&&<>
        <Text style={{color:design.color.secondary}}>Longer follow-ups show the exact questions for approval each turn. The three-minute window starts with the first question.</Text>
        <Action title={thread?'Clear thread and return to one question':'Review up to three earlier questions'} disabled={busy}
          onPress={()=>void preference(reviewedThreadKey,thread,setThread)}/>
      </>}
    </>}
    {workers&&<Action title="Remove Cloudflare access" disabled={busy} onPress={()=>void (async()=>{
      revokeOnline();setBusy(true);setSecret('');setAccount('');
      try{
        if([workersMode,workersReview,bothMode].includes(mode)){
          await SecureStore.setItemAsync('inference.mode','phone');setMode('phone');
          await clearOptionalRoutes();
    await SecureStore.deleteItemAsync(reviewGrantKey);setCheck(false);
          await SecureStore.deleteItemAsync(contextKey);setFollow(false);
        }
        await SecureStore.deleteItemAsync(workersKey);setWorkers(false);setMessage('Cloudflare access removed.');
      }catch{setMessage('Removal incomplete. Check the saved settings.');}finally{setBusy(false);}
    })()}/>}
    {hasKey&&<Action title="Remove OpenRouter key" disabled={busy} onPress={()=>void (async()=>{
      revokeOnline();setBusy(true);setAccess('');
      try{
        if(mode===freeMode||mode===automaticMode||mode===bothMode){
          await SecureStore.setItemAsync('inference.mode','phone');setMode('phone');
          await clearOptionalRoutes();
    await SecureStore.deleteItemAsync(reviewGrantKey);setCheck(false);
          await SecureStore.deleteItemAsync(contextKey);setFollow(false);
        }
        await SecureStore.deleteItemAsync(keySlot);setHasKey(false);setConfigure(false);setMessage('Key removed.');
      }catch{setMessage('Removal incomplete. Check the saved settings.');}finally{setBusy(false);}
    })()}/>}
    <Action title={choice('phone','On this phone')} disabled={busy} onPress={()=>void select('phone')}/>
    <PhoneModelPanel/>
    <Action title={choice('desktop','Paired computer')} disabled={busy} onPress={()=>void select('desktop')}/>
    <Text style={{color:design.color.secondary,fontFamily:design.type.family}}>{paired?'A pairing certificate is saved. Desktop requests check the connection when used.':'Pair your computer in Desktop link to use Ollama.'}</Text>
    {connected&&<Action title={choice('online','Private online service')} disabled={busy} onPress={()=>{revokeOnline();setBusy(true);void SecureStore.setItemAsync('inference.mode','online').then(()=>{endOnlineSession();setMode('online');setMessage('');}).catch(()=>setMessage('Could not select the saved service.')).finally(()=>setBusy(false));}}/>}
    <Action title="Connect private online service" disabled={busy} onPress={()=>setSetup(!setup)}/>
    {connected && <Action title="Disconnect private online service" disabled={busy} onPress={()=>void (async()=>{
      revokeOnline();setBusy(true);try{await SecureStore.setItemAsync('inference.mode','phone');setMode('phone');endOnlineSession();
        for(const key of ['relay.connection','relay.url','relay.token'])await SecureStore.deleteItemAsync(key);
        setConnected(false);setToken('');setMessage('Online access removed from this phone.');
      }catch{setMessage('Could not finish disconnecting. Please retry.');}finally{setBusy(false);}
    })()}/>}
    {setup&&<><Text style={{color:design.color.secondary,fontFamily:design.type.family}}>Sends your current message and up to three recent exchanges from this online session to your private service and its provider. Switching modes clears that context. Requires an HTTPS service and an expiring access pass.</Text>
    <TextInput style={input} accessibilityLabel="HTTPS chat address" placeholderTextColor={design.color.secondary} placeholder="HTTPS chat address" autoCapitalize="none" value={url} onChangeText={setUrl}/>
    <TextInput style={input} accessibilityLabel="Temporary access pass" placeholderTextColor={design.color.secondary} placeholder="Temporary access pass" secureTextEntry autoCapitalize="none" value={token} onChangeText={setToken}/>
    <Action title="Allow online chat" disabled={busy} onPress={()=>void select('online')}/></>}
    {!!message&&<Text accessibilityLiveRegion="polite" style={{color:design.color.secondary,fontFamily:design.type.family}}>{message}</Text>}</View>;
}

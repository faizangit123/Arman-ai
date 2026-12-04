export type DeviceGoal = {kind:'youtube'|'web'|'maps'|'inbox'|'mail'|'calendar'|'app'; value:string};

/** Recognize requests to hand work to an Android app before generating chat text. */
export function deviceIntent(text:string): DeviceGoal | undefined {
  const phrase=text.trim().replace(/[.!?]+$/,'').replace(/^(?:(?:hey arman|please|can you|could you|would you)[, ]+)+/i,'').trim();
  const target='(youtube|you tube|google maps|maps|google|the web|the internet)';
  const inApp=new RegExp('^(?:(?:open|launch|go to)\\s+)?'+target+'(?:\\s+(?:and then|and|then)(?:\\s+d)?)?\\s+(?:search(?:\\s+for)?|look up|find)\\s+(.+)$','i').exec(phrase);
  const after=new RegExp('^(?:search(?: for)?|look up|find)\\s+(.+?)\\s+(?:on|in|using)\\s+'+target+'$','i').exec(phrase);
  const direct=new RegExp('^(?:search|look on)\\s+'+target+'\\s+for\\s+(.+)$','i').exec(phrase);
  const service=inApp?.[1] ?? after?.[2] ?? direct?.[1];
  const value=inApp?.[2] ?? after?.[1] ?? direct?.[2];
  if(service && value) return {kind:/tube/i.test(service)?'youtube':/maps/i.test(service)?'maps':'web',value:value.trim()};
  const web=/^(?:search (?:the web |the internet )?for|google)\s+(.+)$/i.exec(phrase);
  if(web) return {kind:'web',value:web[1].trim()};
  if(/^(?:check|read|show|list)(?: me)? (?:my |the )?(?:new |recent |unread )?(?:e-?mails?|inbox|mail)(?: messages)?$/i.test(phrase)) return {kind:'inbox',value:''};
  const launch=/^(?:open|launch|start|go to|take me to|show me)\s+(?:(?:the|my)\s+)?(.+?)\s*$/i.exec(phrase);
  if(!launch) return;
  const app=launch[1].replace(/\s+app$/i,'').trim();
  if(/^(?:google )?calendar$/i.test(app)) return {kind:'calendar',value:''};
  if(/^(?:e-?mail|mail|inbox)$/i.test(app)) return {kind:'mail',value:''};
  if(/^you\s?tube$/i.test(app)) return {kind:'youtube',value:''};
  if(/^(?:google )?maps$/i.test(app)) return {kind:'maps',value:''};
  if(app.length<=70) return {kind:'app',value:app};
}

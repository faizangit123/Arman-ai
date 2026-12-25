import {outboundLimits} from './deviceLimits.ts';
export type DeviceGoal = {kind:'youtube'|'web'|'maps'|'inbox'|'mail'|'calendar'|'app'|'store'|'scheduleWorkbook'|'news'|'unsupported'; value:string};

/** Recognize requests to hand work to an Android app before generating chat text. */
export function deviceIntent(text:string): DeviceGoal | undefined {
  if(outboundLimits(text))return;
  const phrase=text.trim().replace(/[.!?]+$/,'').replace(/^(?:(?:hey arman|please|can you|could you|would you)[, ]+)+/i,'').trim();
  const listing=/^(?:(?:open|launch|go to) (?:the )?(?:google )?play store (?:and then|and|then) )?(?:install|download|get) (?:the )?(?:microsoft )?excel(?: app)?(?: (?:on|from) (?:the )?(?:google )?play store)?$/i;
  if(listing.test(phrase))return {kind:'store',value:'com.microsoft.office.excel'};
  const install=/^(?:(?:open|launch|go to) (?:the )?(?:google )?play store (?:and then|then|and) )?(?:install|download|search (?:the )?play store for)\s+(.+?)(?:\s+(?:on|from) (?:the )?(?:google )?play store)?$/i.exec(phrase);
  if(install){
    const query=install[1].replace(/^(?:the )|(?: app)$/gi,'').trim();
    if(!query || query.length>100 || /https?:|\.apk\b|[;&]|\band (?:send|call|buy|open|then)\b/i.test(query))return {kind:'unsupported',value:'Which app should I look up in Google Play?'};
    return {kind:'store',value:query};
  }
  const news=/^(?:(?:what(?:'s| is| are)|show me|read me|give me|check|summarize) )?(?:the |some )?(?:latest |current |today['’]s |top )?(?:(world|technology|tech|business) )?(?:news|headlines)(?: today| right now)?$/i.exec(phrase);
  if(news)return {kind:'news',value:/^tech/i.test(news[1] || '')?'technology':news[1]?.toLowerCase() || 'world'};
  const workbook=/^(?:(?:open|launch|start) (?:microsoft )?excel (?:and then|and|then) (?:write|list|add|put|show|export) (?:my )?(?:meeting schedule|meetings|calendar|schedule)|(?:export|save|write|put) (?:my )?(?:meeting schedule|meetings|calendar|schedule) (?:to|in|as) (?:an? )?(?:excel(?: (?:file|workbook|spreadsheet))?|spreadsheet))(?: (?:for )?(today|tomorrow|the next seven days|the next 7 days))?$/i.exec(phrase);
  if(workbook)return {kind:'scheduleWorkbook',value:workbook[1]?.toLowerCase()==='tomorrow'?'tomorrow':workbook[1]?.toLowerCase().startsWith('the next')?'week':'today'};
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
  if(/\b(?:then|and (?:then |also )?(?:write|send|download|install|open|show|make|create|search|find|check|read|tell|play|type|put|add|go|set|call|email|update|post))\b|[,;]/i.test(app))
    return {kind:'unsupported',value:'I can’t complete that combination of actions on this phone yet. Which step should we start with?'};
  if(/^(?:google )?calendar$/i.test(app)) return {kind:'calendar',value:''};
  if(/^(?:e-?mail|mail|inbox)$/i.test(app)) return {kind:'mail',value:''};
  if(/^you\s?tube$/i.test(app)) return {kind:'youtube',value:''};
  if(/^(?:google )?maps$/i.test(app)) return {kind:'maps',value:''};
  if(app.length<=70) return {kind:'app',value:app};
}

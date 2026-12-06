export const readTools = {
  nextMeeting:'Next meeting',
  reminders:'Scheduled reminders',
  notes:'Saved notes',
  commitments:'Personal commitments',
  preferences:'Saved preferences',
  clock:'Local time',
} as const;
export type ReadTool=keyof typeof readTools;

// Expose only the data sources explicitly requested in this turn. A model may
// order reads; it cannot introduce a recipient, grant permission or execute a write.
export function requestedReads(text:string):ReadTool[]{
  if(!/^(?:(?:can|could|would) you |please )?(?:tell|show|give|read|check|summarize|review|list|what|when)\b/i.test(text) ||
     /["“”]|\b(?:don['’]t|not|except|without|ignore|instead of|unless|if|send|call|write|delete|create|set|tomorrow|yesterday)\b/i.test(text))return [];
  const sources:[ReadTool,RegExp][]=[
    ['nextMeeting',/\bnext (?:meeting|appointment)\b/i],
    ['reminders',/\b(?:my |scheduled |pending |upcoming )reminders\b/i],
    ['notes',/\b(?:my |saved )notes\b/i],
    ['commitments',/\b(?:my |pending |saved )commitments\b/i],
    ['preferences',/\b(?:my |saved )preferences\b/i],
    ['clock',/\b(?:local time|current time|time (?:is it|right now))\b/i],
  ];
  const found=sources.map(([id,pattern])=>({id,index:text.search(pattern)})).filter(item=>item.index>=0);
  return found.length>=2?found.sort((a,b)=>a.index-b.index).map(item=>item.id):[];
}
export function checkedReadPlan(raw:string,allowed:ReadTool[]):ReadTool[]{
  try {
    const value:unknown=JSON.parse(raw);
    if(value && typeof value==='object' && 'steps' in value && Array.isArray(value.steps)){
      const steps=value.steps;
      if(steps.length===allowed.length && allowed.every(id=>steps.includes(id)))return steps;
    }
  }catch{/* The owner's requested sources still give a deterministic read order. */}
  return allowed;
}

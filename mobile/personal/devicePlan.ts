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
     /["“”]|\b(?:don't|do not|except|without|ignore|send|call|write|delete|create|set|tomorrow|yesterday)\b/i.test(text))return [];
  const found:ReadTool[]=[];
  if(/\bnext (?:meeting|appointment)\b/i.test(text))found.push('nextMeeting');
  if(/\b(?:my |scheduled |pending |upcoming )reminders\b/i.test(text))found.push('reminders');
  if(/\b(?:my |saved )notes\b/i.test(text))found.push('notes');
  if(/\b(?:my |pending |saved )commitments\b/i.test(text))found.push('commitments');
  if(/\b(?:my |saved )preferences\b/i.test(text))found.push('preferences');
  if(/\b(?:local time|current time|time (?:is it|right now))\b/i.test(text))found.push('clock');
  return found.length>=2?found:[];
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

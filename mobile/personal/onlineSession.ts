type OnlineTurn = {role:'user'|'assistant'; content:string};

// Keep only turns that this endpoint already received during this session.
let recent: OnlineTurn[] = [];
let generation = 0;

export function endOnlineSession() {
  generation++;
  recent = [];
}

export function startOnlineTurn(text:string, includeHistory:boolean) {
  const current = generation;
  return {
    history: includeHistory ? recent.slice() : [],
    finish(answer:string) {
      if (includeHistory && current === generation) {
        recent = [...recent.slice(-4), {role:'user',content:text.slice(0,700)}, {role:'assistant',content:answer.slice(0,700)}];
      }
    }
  };
}

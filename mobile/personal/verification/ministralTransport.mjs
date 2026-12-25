// Isolated audit only. The verified Ministral native template rejects
// adjacent user messages. Join their unchanged content with two line
// breaks. Never create an assistant message or touch the generated reply.
export function alternating(messages){
  const result=[];
  for(const row of messages){
    const prior=result.at(-1);
    if(row.role==='user'&&prior?.role==='user'){
      if(typeof row.content!=='string'||typeof prior.content!=='string'||
         Object.keys(row).length!==2||Object.keys(prior).length!==2)throw Error('Unexpected synthetic history');
      prior.content+='\n\n'+row.content;
    }else result.push({...row});
  }
  return result;
}

if(process.env.ARMAN_CANDIDATE==='ministral'&&['reason93','arch122'].includes(process.env.ARMAN_CONFIRMATION)){
  const send=globalThis.fetch;
  const host='http://127.0.0.1:'+Number(process.argv[2]);
  globalThis.fetch=(url,options)=>{
    if(url===host+'/tokenize')return send(url,options);
    if(url!==host+'/v1/chat/completions')throw Error('Expected isolated loopback');
    const request=JSON.parse(options.body);
    request.messages=alternating(request.messages);
    return send(url,{...options,redirect:'error',body:JSON.stringify(request)});
  };
}

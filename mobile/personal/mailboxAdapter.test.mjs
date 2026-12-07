import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import * as protocol from './mailProtocol.ts';

const compiled=ts.transpileModule(readFileSync(new URL('./mailbox.ts',import.meta.url),'utf8'),
  {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const account={id:'synthetic',provider:'outlook',address:'owner@example.org'};
const sendTo='peer@example.org';
const review={subject:'Lunch',mailAccount:'outlook.synthetic',request:{body:'Tomorrow at noon?'},destination:{address:sendTo},watchHours:2};
const draft={id:'item',conversationId:'conversation',isDraft:true,from:{emailAddress:{address:account.address}},
  toRecipients:[{emailAddress:{address:sendTo}}],ccRecipients:[],bccRecipients:[]};

function mailbox(provider){
  let selected=review.mailAccount;
  const storage={getItemAsync:async key=>key==='mail.accounts.v1'?JSON.stringify({accounts:[account],selected}):'test-grant',setItemAsync:async()=>{}};
  const deps={'expo-secure-store':storage,'react-native':{NativeModules:{ArmanMail:{refreshOutlook:async()=>({access:'test-access'})}}},'./mailProtocol':protocol};
  const api={},calls=[];
  async function fetch(url,request){
    assert.equal(request.headers.Prefer,'IdType="ImmutableId"');
    assert.equal(request.redirect,'error');
    calls.push([request.method,url]);
    const [status,data]=url.startsWith(protocol.graph+'?')?[200,{id:account.id,mail:account.address}]:
      await provider(url.slice(protocol.graph.length),request,()=>{selected=null;});
    return {ok:status>=200 && status<300,status,json:async()=>data};
  }
  runInNewContext(compiled,{exports:api,require:k=>deps[k],fetch,AbortController,setTimeout,clearTimeout,Date,Error});
  return {api,calls};
}
test('reviewed Outlook flow creates one addressed draft, requests one send, and follows paginated replies',async()=>{
  const {api,calls}=mailbox((route,request)=>{
    if(route==='/messages'){
      const body=JSON.parse(request.body);
      assert.deepEqual(body.toRecipients,draft.toRecipients);
      assert.equal(body.body.content,review.request.body);
      return [201,draft];
    }
    if(route==='/messages/item/send'){assert.equal(request.body,undefined);return [202,null];}
    if(route.startsWith('/messages/item?'))return [200,{...draft,isDraft:false,sentDateTime:'2026-01-01T10:00:00Z'}];
    if(route==='/messages?page=2')return [200,{value:[{...draft,id:'reply',isDraft:false,from:{emailAddress:{address:sendTo}},receivedDateTime:'2026-01-01T12:00:00Z'}]}];
    assert.ok(route.startsWith('/messages?$top=50'));return [200,{value:[],'@odata.nextLink':protocol.graph+'/messages?page=2'}];
  });
  const receipt=await api.sendMail(review,false);
  assert.equal(receipt.message,'item');
  assert.equal(await api.readReplyStatus(review,receipt.thread,receipt.message),true);
  assert.equal(calls.filter(([method])=>method==='POST').length,2);
});
test('account change and provider-added recipients stop a monitored send before submission',async()=>{
  for(const switchAccount of [true,false]){
    const {api,calls}=mailbox((route,_,disconnect)=>{
      assert.equal(route,'/messages');
      if(switchAccount)disconnect();
      return [201,switchAccount?draft:{...draft,bccRecipients:draft.toRecipients}];
    });
    await assert.rejects(api.sendMail(review,false),/account changed|recipients/);
    assert.equal(calls.filter(([method])=>method==='POST').length,1);
  }
});

test('checking Sent uses a read-only search in the original account and never resubmits an uncertain job',async()=>{
  for(const scenario of ['match','other recipient','switched account']){
    const {api,calls}=mailbox((route,request,disconnect)=>{
      assert.match(route,/^\/mailFolders\/sentitems\/messages\?/);
      assert.equal(request.method,'GET');
      if(scenario==='switched account')disconnect();
      const address=scenario==='other recipient'?'someone-else@example.org':sendTo;
      return [200,{value:[{subject:review.subject,toRecipients:[{emailAddress:{address}}],sentDateTime:'2026-01-01T12:00:00Z'}]}];
    });
    if(scenario==='switched account')await assert.rejects(api.checkSentFolder(review),/Mailbox selection changed/);
    else assert.match(await api.checkSentFolder(review),scenario==='match'?/matching subject and recipient/:/remains unconfirmed/);
    assert.ok(calls.every(([method])=>method==='GET'));
  }
});

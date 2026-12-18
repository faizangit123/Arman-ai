const fs=require('node:fs'),assert=require('node:assert/strict')
const logic=require('../../../../mobile/personal/companionLogic.ts')
const {newFile,normalizeTurn,revision,webTarget,editDraft,readOffer}=logic
assert.equal(normalizeTurn('Arman, mera Studio folder kholo'),'open folder Studio')
assert.equal(normalizeTurn('B3 mein 4800 daal do'),'change cell B3 to 4800')
const sheet=newFile('Make an Excel sheet named Budget with rows Item,Price next row Trip,5200')
assert.equal(sheet.body,'Item\tPrice\nTrip\t5200')
assert.equal(editDraft(sheet,'change cell B2 to 4800').body,'Item\tPrice\nTrip\t4800')
assert.equal(editDraft(sheet,'add reminder tomorrow'),undefined)
assert.equal(editDraft(sheet,'change cell B501 to 0'),undefined)
assert.equal(revision('In Budget.xlsx, change cell B3 to 4800').source,'Budget.xlsx')
assert.equal(revision('In Word document Launch append Thank you').source,'Launch.docx')
assert.equal(webTarget('Open example.com').url,'https://example.com')
assert.equal(webTarget('Open javascript:alert(1)'),undefined)
assert.ok(webTarget(normalizeTurn('Flipkart par headphones ki offers dekho')).url.includes('headphones'))
assert.ok(webTarget('check train tickets to Jaipur').url.includes('Jaipur'))
const page=(offers)=>'<script type="application/ld+json">'+JSON.stringify({'@type':'Product',name:'Sample',offers})+'</script>'
const item={'@type':'Offer',availability:'https://schema.org/InStock',priceCurrency:'INR',price:'600.00'}
assert.equal(readOffer(page(item)).price,600)
for(const offer of [[item,item],{...item,availability:'https://schema.org/OutOfStock'},{...item,price:'-1'},{...item,priceCurrency:'USD'},{...item,priceValidUntil:'2000-01-01'}])assert.equal(readOffer(page(offer)),undefined)
console.log('Companion parser, revisions, routing and price evidence passed.')
// Test the actual turn logic with in-memory substitutes. No device permissions or network.
const source=fs.readFileSync(require.resolve('../../../../mobile/personal/companionTurn.ts'),'utf8')
const body=source.slice(source.indexOf('const api=')).replace('export async function','async function')
const plain=require('node:module').stripTypeScriptTypes(body)
const store=new Map(),writes=[],requests=[],links=[]
const api={
  releaseWorkspace:async()=>{},
  prepareHandoff:async()=>{},
  automaticReply:async(...args)=>{requests.push(args);return 'rule test'},
  voiceFile:async(...args)=>{writes.push(args);return args[2]}
}
const companionTurn=require('node:vm').runInNewContext(plain+'\ncompanionTurn',{
  ...logic,NativeModules:{ArmanApps:api},Linking:{openURL:async url=>links.push(url)},
  SecureStore:{getItemAsync:async k=>store.get(k),setItemAsync:async(k,v)=>store.set(k,v),deleteItemAsync:async k=>store.delete(k)},
  FS:{StorageAccessFramework:{requestDirectoryPermissionsAsync:async()=>({granted:true,directoryUri:'content://test'})}}
})
async function journey(){
  const state={},say=(text,hi=false)=>companionTurn(state,normalizeTurn(text),hi)
  await say('Make an Excel sheet named Budget with rows Item,Price next row Train,500')
  await say('B2 ko 480 kar do',true)
  assert.match(await say('Save here'),/choose workspace/)
  assert.equal(writes.length,0)
  await say('Choose workspace')
  await say('Trips naam ka folder bana do',true)
  await say('Save here')
  assert.deepEqual(writes[0],['content://test','mkdir','Trips','Workspace',''])
  assert.deepEqual(writes[1],['content://test','save','Budget.xlsx','Trips','Item\tPrice\nTrain\t480'])
  await say('In Budget.xlsx change cell B2 to 550')
  await say('Trips mein save kar do',true)
  assert.deepEqual(writes.at(-1),['content://test','revise:Budget.xlsx','Budget (updated).xlsx','Trips','B2\n550'])
  await say('In Launch.docx append See you Friday')
  await say('save here')
  assert.equal(writes.at(-1)[1],'revise:Launch.docx')
  await say('Open PDF Plans')
  assert.equal(writes.at(-1)[2],'Plans.pdf')
  await say('Create a PDF named Plan saying Depart on Monday')
  await say('discard draft')
  assert.equal(await say('save here'),undefined)
  await say('forget workspace')
  assert.equal(store.size,0)
  await say('When Maya next messages, auto reply with I will call later')
  assert.deepEqual(requests,[['review','Maya','I will call later']])
  await say('enable this auto reply')
  await say('auto reply band karo',true)
  assert.deepEqual(requests.map(c=>c[0]),['review','enable','stop'])
  await say('check train tickets')
  await say('Amazon par headphones ki offers dekho',true)
  assert.equal(links[0],'https://www.irctc.co.in/nget/train-search')
  assert.equal(links[1],'https://www.amazon.in/s?k=headphones')
  console.log('Simulated bridge passed workspace, revision, WhatsApp rule and site handoff tests.')
}
journey().catch(error=>{console.error(error);process.exitCode=1})

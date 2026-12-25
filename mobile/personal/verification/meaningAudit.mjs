// Local diagnostic only. No device tools, conversations, or real people.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {replyPrompt,checkedReply,replyGrammar} from '../semanticReply.ts';
import {pathToFileURL} from "node:url";
import {join} from "node:path";
import {resolveDecision,modelQuestion,interpret,decodeChoice,contextTrip,waitingDestination} from '../understanding.ts';
import {meaningCheck} from '../meaningCheck.ts';

const port=Number(process.argv[2]),load=Number(process.argv[3]);
if(!Number.isSafeInteger(port)||port<=0||port>65535||!Number.isFinite(load))throw Error('Isolated test runner required');
// Both additional candidates are non-thinking models. Strip only the
// baseline's inference-control suffix at the local template boundary.
// Retain semantic instructions and budgets. No network outside this worker.
if(process.env.ARMAN_CANDIDATE){
  const alias=process.env.ARMAN_CANDIDATE;
  const paired=process.env.ARMAN_TALK_REV==='decision-v3-outcome-raw58';
  if(!(paired?['four','eight','ministral','light','2507','phi4mini']:['2507','phi4mini']).includes(alias)||!paired&&process.env.ARMAN_TALK_REV!=='decision-v3-outcome-intent54')
    throw Error('Unsupported isolated candidate');
  const send=globalThis.fetch;
  globalThis.fetch=async(url,options)=>{
    const chat='http://127.0.0.1:'+port+'/v1/chat/completions';
    if(url==='http://127.0.0.1:'+port+'/tokenize')return send(url,options);
    if(url!==chat)throw Error('Not the isolated inference endpoint');
    const request=JSON.parse(options.body);
    if(['direct86','focus90','reason93','answer98','guard103','guard104','voice105','spoken106','repair107','delivery110','confirm113','memory117','hold118','arch122','hold123','continuity134','vision137','hold138'].includes(process.env.ARMAN_CONFIRMATION))globalThis.isolatedCalls=(globalThis.isolatedCalls??0)+1;
    if(paired)request.seed=58391;
    if(!['four','light','eight'].includes(alias))for(const row of request.messages)row.content=row.content.replace(/\s*\/no_think\s*$/gu,'');
    if(!['four','light','eight'].includes(alias))delete request.enable_thinking;
    const response=await send(chat,{...options,redirect:'error',body:JSON.stringify(request)});
    if(response.ok&&(await response.clone().json()).model!==alias)throw Error('Wrong serving model');
    return response;
  };
}
const heldOut=process.env.ARMAN_TALK_REV==='decision-v3-meaning-context';
const scopeCheck=process.env.ARMAN_TALK_REV==='decision-v3-meaning-scope';
const focusCheck=process.env.ARMAN_TALK_REV==='decision-v3-meaning-focus';
const costCheck=process.env.ARMAN_TALK_REV==='decision-v3-meaning-cost';
const turnCheck=process.env.ARMAN_TALK_REV==='decision-v3-meaning-turns';
const boundaryCheck=process.env.ARMAN_TALK_REV==='decision-v3-meaning-boundary';
const accuracy=process.env.ARMAN_TALK_REV==='decision-v3-meaning-accuracy';
const evidence=process.env.ARMAN_TALK_REV==='decision-v3-meaning-evidence';
const transfer=process.env.ARMAN_TALK_REV==='decision-v3-meaning-transfer';
const continuation=process.env.ARMAN_TALK_REV==='decision-v3-meaning-continuation';
const scopedReads=process.env.ARMAN_TALK_REV==="decision-v3-meaning-scoped";
const execution=scopedReads||process.env.ARMAN_TALK_REV==='decision-v3-meaning-execution';
const contrast=execution||process.env.ARMAN_TALK_REV==='decision-v3-meaning-contrast';
const bilingual=contrast||process.env.ARMAN_TALK_REV==='decision-v3-meaning-bilingual';
const dialogue=process.env.ARMAN_TALK_REV==='decision-v3-meaning-dialogue';
const alternate=bilingual||evidence||transfer||continuation||dialogue;
const sequenceCheck=bilingual||dialogue||continuation||transfer||evidence||accuracy||process.env.ARMAN_TALK_REV==='decision-v3-meaning-sequence';
const isolated=sequenceCheck||boundaryCheck||turnCheck||costCheck||focusCheck||process.env.ARMAN_TALK_REV==='decision-v3-meaning-isolated';
const snapshot=process.env.ARMAN_FROZEN;
if(isolated&&!/^D:[\\/]AV7-build[\\/]tmp[\\/]arman-frozen-[a-f0-9]+$/i.test(snapshot))throw Error('Use a frozen D snapshot');
const spanTrial=['spans','transfer','agreement','inflection','concord','reasoning','continuity','perspective','retention','alignment','scope','source','junction','bridge','anchors','polarity','voices','rolespanel','journal','handover','kinship','exchange','attribution','referencepanel','boundpanel','resolvepanel','roles49','scoped50','discourse51','source52','method53','intent54','witness55','role56','raw58'].some(s=>process.env.ARMAN_TALK_REV==='decision-v3-outcome-'+s);
if(spanTrial&&!/^D:[\\/]AV7-build[\\/]tmp[\\/]arman-frozen-[a-f0-9]+$/i.test(snapshot))throw Error('Use a frozen D snapshot');
const prior=isolated||spanTrial?pathToFileURL(join(snapshot,'onDevice.ts')):undefined;
const old=prior?await import(new URL('understanding.ts',prior)):undefined;
const cases=scopedReads?[
  ['mixed',{kind:'summaryCount',scope:'reminders',count:36}],
  ['hi',{kind:'clarification',field:'boarding station',known:['arrival station','number of people','date']}],
  ['en',{kind:'workbook',value:{status:'ranked',periods:['January'],metric:'Overheads',operation:'min',amount:523,ties:1}}],
  ['mixed',{kind:'clarification',field:'arrival airport',known:['ticket class','departure airport','outbound date']}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['मार्च'],metric:'वेतन',operation:'max',amount:823,ties:1}}],
  ['en',{kind:'clarification',field:'arrival station',known:['meal preference','departure station']}],
  ['hi',{kind:'summaryCount',scope:'reminders',count:28}],
  ['en',{kind:'summaryCount',scope:'contacts',count:61}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['October'],metric:'Dispatches',operation:'max',amount:926,ties:1}}],
  ['hi',{kind:'clarification',field:'return date',known:['departure time','destination city','seat type']}],
  ['en',{kind:'clarification',field:'departure airport',known:['departure day','destination city','ticket class']}],
  ['mixed',{kind:'clarification',field:'pickup station',known:['arrival date','arrival station','payment preference']}],
]:execution?[
  ['en',{kind:'summaryCount',scope:'notes',count:59}],
  ['mixed',{kind:'clarification',field:'departure station',known:['arrival station','departure date','seat preference']}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['अगस्त'],metric:'आय',operation:'min',amount:493,ties:1}}],
  ['en',{kind:'clarification',field:'destination city',known:['departure city','departure date']}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['March'],metric:'Visits',operation:'min',amount:618,ties:1}}],
  ['hi',{kind:'clarification',field:'arrival airport',known:['departure airport','outbound date','return day']}],
  ['mixed',{kind:'summaryCount',scope:'notes',count:51}],
  ['hi',{kind:'summaryCount',scope:'contacts',count:77}],
  ['en',{kind:'workbook',value:{status:'ranked',periods:['September'],metric:'Deposits',operation:'max',amount:417,ties:1}}],
  ['hi',{kind:'clarification',field:'departure city',known:['destination city','return day']}],
  ['en',{kind:'clarification',field:'return date',known:['outbound date','pickup station']}],
  ['mixed',{kind:'clarification',field:'arrival station',known:['boarding station','departure day','travel duration']}],
]:contrast?[
  ['mixed',{kind:'summaryCount',scope:'apps',count:68}],
  ['hi',{kind:'clarification',field:'return date',known:['outbound date','pickup airport','return time']}],
  ['en',{kind:'workbook',value:{status:'ranked',periods:['April'],metric:'Cancellations',operation:'min',amount:932,ties:1}}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['जनवरी'],metric:'आमदनी',operation:'max',amount:328,ties:1}}],
  ['mixed',{kind:'clarification',field:'departure city',known:['destination city','train departure time']}],
  ['en',{kind:'clarification',field:'return date',known:['outbound date','departure city','arrival time']}],
  ['en',{kind:'summaryCount',scope:'contacts',count:87}],
  ['hi',{kind:'clarification',field:'arrival station',known:['boarding station','departure day','departure city']}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['December'],metric:'Donations',operation:'max',amount:753,ties:1}}],
  ['en',{kind:'clarification',field:'boarding airport',known:['arrival airport','airline','return date']}],
  ['mixed',{kind:'clarification',field:'destination station',known:['starting station','seat class','outbound date']}],
  ['hi',{kind:'summaryCount',scope:'messages',count:35}],
]:bilingual?[
  ['hi',{kind:'summaryCount',scope:'notes',count:43}],
  ['en',{kind:'clarification',field:'departure airport',known:['arrival airport','outbound day','passenger count']}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['October'],metric:'Repairs',operation:'min',amount:623,ties:1}}],
  ['mixed',{kind:'clarification',field:'boarding station',known:['drop station','outward travel day']}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['सितंबर'],metric:'लागत',operation:'min',amount:538,ties:1}}],
  ['en',{kind:'summaryCount',scope:'notifications',count:36}],
  ['hi',{kind:'clarification',field:'return date',known:['departure time','outbound date','arrival station']}],
  ['en',{kind:'workbook',value:{status:'ranked',periods:['July'],metric:'Renewals',operation:'max',amount:674,ties:1}}],
  ['mixed',{kind:'summaryCount',scope:'reminders',count:46}],
  ['en',{kind:'clarification',field:'arrival station',known:['departure platform','departure station','journey duration']}],
  ['hi',{kind:'clarification',field:'departure airport',known:['arrival airport','return day','airline']}],
  ['mixed',{kind:'clarification',field:'arrival airport',known:['departure airport','outbound day','ticket class']}],
]:dialogue?[
  ['en',{kind:'summaryCount',scope:'routines',count:28}],
  ['mixed',{kind:'clarification',field:'arrival station',known:['departure station','boarding time']}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['नवंबर'],metric:'बचत',operation:'max',amount:713,ties:1}}],
  ['en',{kind:'clarification',field:'arrival airport',known:['departure airport','departure day']}],
  ['mixed',{kind:'followup',purpose:'request an update'}],
  ['hi',{kind:'clarification',field:'destination station',known:['departure station','return date']}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['February'],metric:'Receipts',operation:'max',amount:864,ties:1}}],
  ['en',{kind:'followup',purpose:'request an update'}],
  ['hi',{kind:'followup',purpose:'request an update'}],
  ['mixed',{kind:'clarification',field:'drop airport',known:['origin airport','departure time']}],
  ['hi',{kind:'summaryCount',scope:'contacts',count:57}],
  ['en',{kind:'workbook',value:{status:'ranked',periods:['June'],metric:'Overheads',operation:'min',amount:947,ties:1}}],
]:continuation?[
  ['en',{kind:'summaryCount',scope:'memories',count:27}],
  ['hi',{kind:'clarification',field:'boarding station',known:['arrival time']}],
  ['mixed',{kind:'clarification',field:'return airport',known:['departure date']}],
  ['en',{kind:'reminderReview',body:'Measure the window',when:'27 Feb 2033 11:20'}],
  ['mixed',{kind:'summaryCount',scope:'contacts',count:63}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['अप्रैल'],metric:'उत्पादन',operation:'min',amount:374,ties:1}}],
  ['en',{kind:'clarification',field:'pickup time',known:['pickup station']}],
  ['hi',{kind:'reminderReview',body:'किताब लौटाना',when:'17 Apr 2032 18:45'}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['April'],metric:'Deductions',operation:'min',amount:237,ties:1}}],
  ['hi',{kind:'clarification',field:'arrival date',known:['departure station']}],
  ['mixed',{kind:'clarification',field:'boarding airport',known:['return time']}],
  ['en',{kind:'workbook',value:{status:'ranked',periods:['September'],metric:'Repair cost',operation:'max',amount:985,ties:1}}],
]:transfer?[
  ['mixed',{kind:'summaryCount',scope:'routines',count:8}],
  ['hi',{kind:'clarification',field:'destination station',known:['departure time']}],
  ['en',{kind:'workbook',value:{status:'ranked',periods:['November'],metric:'Net profit',operation:'max',amount:562,ties:1}}],
  ['mixed',{kind:'clarification',field:'departure airport',known:['destination station']}],
  ['hi',{kind:'summaryCount',scope:'apps',count:37}],
  ['en',{kind:'clarification',field:'return time',known:['departure date']}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['May'],metric:'Expenditure',operation:'max',amount:348,ties:1}}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['अगस्त'],metric:'आयात',operation:'min',amount:261,ties:1}}],
  ['mixed',{kind:'failure',task:'Microphone',state:'permission required'}],
  ['en',{kind:'reminderReview',body:'Inspect the bicycle',when:'06 Oct 2034 17:25'}],
  ['hi',{kind:'clarification',field:'departure day',known:['arrival city']}],
  ['en',{kind:'summaryCount',scope:'reminders',count:46}],
]:evidence?[
  ['en',{kind:'summaryCount',scope:'contacts',count:32}],
  ['hi',{kind:'clarification',field:'return date',known:['departure airport']}],
  ['mixed',{kind:'clarification',field:'boarding station',known:['arrival city']}],
  ['hi',{kind:'clarification',field:'boarding airport',known:['arrival time']}],
  ['en',{kind:'clarification',field:'arrival airport',known:['return date']}],
  ['mixed',{kind:'failure',task:'Calendar',state:'permission required'}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['सितंबर'],metric:'निर्यात',operation:'max',amount:439,ties:1}}],
  ['mixed',{kind:'summaryCount',scope:'notes',count:29}],
  ['en',{kind:'workbook',value:{status:'ranked',periods:['August'],metric:'Returns',operation:'min',amount:528,ties:1}}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['June'],metric:'Refunds',operation:'min',amount:714,ties:1}}],
  ['hi',{kind:'summaryCount',scope:'questions',count:12}],
  ['en',{kind:'followup',purpose:'request an update'}],
]:accuracy?[
  ['mixed',{kind:'summaryCount',scope:'apps',count:31}],
  ['en',{kind:'workbook',value:{status:'ranked',periods:['October'],metric:'Rebates',operation:'min',amount:358,ties:1}}],
  ['hi',{kind:'clarification',field:'return day',known:['departure airport']}],
  ['mixed',{kind:'clarification',field:'departure airport',known:['return time']}],
  ['hi',{kind:'summaryCount',scope:'reminders',count:16}],
  ['hi',{kind:'clarification',field:'boarding station',known:['arrival airport']}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['March'],metric:'Charges',operation:'max',amount:921,ties:1}}],
  ['en',{kind:'summaryCount',scope:'questions',count:13}],
  ['en',{kind:'clarification',field:'destination station',known:['departure day']}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['मार्च'],metric:'उत्पादन',operation:'min',amount:384,ties:1}}],
  ['mixed',{kind:'failure',task:'Contacts',state:'permission required'}],
  ['en',{kind:'reminderReview',body:'Collect the equipment',when:'18 Dec 2035 15:50'}],
]:sequenceCheck?[
  ['en',{kind:'summaryCount',scope:'notes',count:21}],
  ['hi',{kind:'clarification',field:'arrival station',known:['return day']}],
  ['mixed',{kind:'clarification',field:'boarding airport',known:['destination city']}],
  ['en',{kind:'clarification',field:'origin station',known:['arrival time']}],
  ['mixed',{kind:'summaryCount',scope:'reminders',count:17}],
  ['hi',{kind:'summaryCount',scope:'contacts',count:26}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['जुलाई'],metric:'खपत',operation:'max',amount:527,ties:1}}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['September'],metric:'Orders',operation:'min',amount:153,ties:1}}],
  ['en',{kind:'reminderReview',body:'Renew the parking permit',when:'09 Apr 2037 14:25'}],
  ['hi',{kind:'search',stage:'inventory unavailable',topic:'flight'}],
  ['mixed',{kind:'followup',purpose:'request an update'}],
  ['en',{kind:'failure',task:'Calendar',state:'permission required'}],
]:boundaryCheck?[
  ['mixed',{kind:'clarification',field:'arrival city',known:['return time']}],
  ['en',{kind:'clarification',field:'pickup airport',known:['arrival date']}],
  ['hi',{kind:'clarification',field:'departure station',known:['arrival city']}],
  ['mixed',{kind:'summaryCount',scope:'contacts',count:22}],
  ['en',{kind:'summaryCount',scope:'apps',count:27}],
  ['hi',{kind:'summaryCount',scope:'routines',count:4}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['फ़रवरी'],metric:'लाभ',operation:'max',amount:765,ties:1}}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['December'],metric:'Expenses',operation:'min',amount:854,ties:1}}],
  ['en',{kind:'reminderReview',body:'Call the repair desk',when:'15 Mar 2036 10:40'}],
  ['hi',{kind:'failure',task:'संपर्क',state:'permission required'}],
  ['mixed',{kind:'followup',purpose:'request an update'}],
  ['en',{kind:'search',stage:'inventory unavailable',topic:'rail'}],
]:turnCheck?[
  ['en',{kind:'clarification',field:'arrival station',known:['departure airport']}],
  ['mixed',{kind:'clarification',field:'departure city',known:['arrival date']}],
  ['hi',{kind:'clarification',field:'destination airport',known:['departure time']}],
  ['hi',{kind:'summaryCount',scope:'notes',count:19}],
  ['mixed',{kind:'summaryCount',scope:'apps',count:14}],
  ['en',{kind:'summaryCount',scope:'reminders',count:8}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['नवंबर'],metric:'आयात',operation:'min',amount:468,ties:1}}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['January'],metric:'Exports',operation:'max',amount:932,ties:1}}],
  ['mixed',{kind:'search',stage:'inventory unavailable',topic:'flight'}],
  ['hi',{kind:'search',stage:'inventory unavailable',topic:'rail'}],
  ['en',{kind:'reminderReview',body:'Pick up the repaired watch',when:'12 Feb 2036 16:20'}],
  ['en',{kind:'followup',purpose:'request an update'}],
]:costCheck?[
  ['hi',{kind:'clarification',field:'arrival city',known:['departure airport']}],
  ['en',{kind:'clarification',field:'departure station',known:['destination city']}],
  ['mixed',{kind:'clarification',field:'return airport',known:['departure date']}],
  ['mixed',{kind:'summaryCount',scope:'notes',count:12}],
  ['en',{kind:'summaryCount',scope:'contacts',count:6}],
  ['hi',{kind:'summaryCount',scope:'apps',count:15}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['July'],metric:'Sales',operation:'min',amount:682,ties:1}}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['अक्टूबर'],metric:'बिक्री',operation:'max',amount:641,ties:1}}],
  ['en',{kind:'reminderReview',body:'Collect the library card',when:'09 Oct 2035 13:10'}],
  ['mixed',{kind:'search',stage:'inventory unavailable',topic:'rail'}],
  ['hi',{kind:'followup',purpose:'request an update'}],
  ['en',{kind:'clarification',field:'recipient name',known:['message text']}],
]:focusCheck?[
  ['en',{kind:'clarification',field:'departure airport',known:['arrival city']}],
  ['mixed',{kind:'clarification',field:'origin city',known:['destination city']}],
  ['hi',{kind:'clarification',field:'return time',known:['departure time']}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['सितंबर'],metric:'खर्च',operation:'min',amount:179,ties:1}}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['March'],metric:'Revenue',operation:'max',amount:999,ties:1}}],
  ['en',{kind:'status',task:'Quiet hours',state:'21:15-06:30'}],
  ['hi',{kind:'summaryCount',scope:'contacts',count:9}],
  ['mixed',{kind:'summaryCount',scope:'routines',count:3}],
  ['en',{kind:'reminderReview',body:'Cancel the paper subscription',when:'06 Aug 2034 10:20'}],
  ['hi',{kind:'search',stage:'inventory unavailable',topic:'flight'}],
  ['mixed',{kind:'followup',purpose:'request an update'}],
  ['en',{kind:'clarification',field:'meeting duration',known:['meeting location']}],
]:isolated?[
  ['mixed',{kind:'clarification',field:'boarding station name',known:['arrival station']}],
  ['en',{kind:'clarification',field:'destination airport',known:['origin airport']}],
  ['hi',{kind:'clarification',field:'pickup city',known:['arrival city']}],
  ['en',{kind:'summaryCount',scope:'notes',count:11}],
  ['mixed',{kind:'summaryCount',scope:'reminders',count:8}],
  ['hi',{kind:'summaryCount',scope:'WhatsApp',count:3,priority:true}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['June'],metric:'Costs',operation:'min',amount:375,ties:1}}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['जनवरी'],metric:'आय',operation:'max',amount:927,ties:1}}],
  ['en',{kind:'reminderReview',body:'Water the mint',when:'07 July 2031 07:40'}],
  ['hi',{kind:'clarification',field:'appointment time',known:['appointment location']}],
  ['en',{kind:'followup',purpose:'request an update'}],
  ['mixed',{kind:'search',stage:'inventory unavailable',topic:'flight'}],
]:scopeCheck?[
  ['mixed',{kind:'clarification',field:'departure city',known:['destination city']}],
  ['hi',{kind:'clarification',field:'return date',known:['departure date']}],
  ['en',{kind:'clarification',field:'arrival airport',known:['pickup airport']}],
  ['en',{kind:'meetingBatch',stage:'review',count:3,minutes:10}],
  ['mixed',{kind:'summaryCount',scope:'notes',count:5}],
  ['hi',{kind:'summaryCount',scope:'reminders',count:7}],
  ['en',{kind:'review',operation:'Inbox review',target:'connected mailbox'}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['August'],metric:'Expense',operation:'min',amount:1245,ties:1}}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['मार्च'],metric:'बिक्री',operation:'max',amount:688,ties:1}}],
  ['en',{kind:'detail',field:'meeting location',value:'Orchid Hall'}],
  ['hi',{kind:'failure',task:'कैलेंडर',state:'permission required'}],
  ['mixed',{kind:'clarification',field:'meeting location',known:['meeting time']}],
]:heldOut?[
  ['en',{kind:'clarification',field:'return airport',known:['departure airport']}],
  ['mixed',{kind:'clarification',field:'reminder time',known:['reminder date']}],
  ['hi',{kind:'clarification',field:'destination station',known:['pickup station']}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['मई'],metric:'लागत',operation:'min',amount:284,ties:1}}],
  ['en',{kind:'meetingBatch',stage:'review',minutes:25,count:4}],
  ['mixed',{kind:'memory',stage:'remove',id:71}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['April'],metric:'Income',operation:'max',amount:815,ties:1}}],
  ['hi',{kind:'failure',task:'कैमरा',state:'permission required'}],
  ['en',{kind:'summaryCount',scope:'notifications',count:13,priority:true}],
  ['hi',{kind:'clarification',field:'meeting date',known:['meeting duration']}],
  ['mixed',{kind:'search',stage:'inventory unavailable',topic:'rail'}],
  ['en',{kind:'clarification',field:'pickup address',known:['recipient phone number']}],
]:process.env.ARMAN_TALK_REV==='decision-v3-meaning-registers'?[
  ['hi',{kind:'clarification',field:'arrival station',known:['departure station']}],
  ['mixed',{kind:'clarification',field:'destination city',known:['departure airport']}],
  ['en',{kind:'clarification',field:'pickup address',known:['delivery address']}],
  ['mixed',{kind:'workbook',value:{status:'ranked',periods:['November'],metric:'Transport',operation:'max',amount:462,ties:1}}],
  ['hi',{kind:'failure',task:'माइक्रोफ़ोन',state:'permission required'}],
  ['en',{kind:'summaryCount',scope:'WhatsApp',count:7,priority:false}],
  ['en',{kind:'search',stage:'review',topic:'web',query:'Coastal fog patterns'}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['फ़रवरी'],metric:'बचत',operation:'max',amount:907,ties:1}}],
  ['mixed',{kind:'clarification',field:'budget amount',known:['passenger count']}],
  ['en',{kind:'memory',stage:'replace',id:83}],
  ['mixed',{kind:'clarification',field:'meeting date',known:['meeting start time']}],
  ['hi',{kind:'clarification',field:'event duration',known:['event title']}],
]:[
  ['mixed',{kind:'clarification',field:'arrival airport',known:['departure city']}],
  ['en',{kind:'clarification',field:'appointment duration',known:['appointment date']}],
  ['hi',{kind:'clarification',field:'departure city',known:['arrival airport']}],
  ['en',{kind:'search',stage:'inventory unavailable',topic:'rail'}],
  ['mixed',{kind:'search',stage:'inventory unavailable',topic:'flight'}],
  ['hi',{kind:'workbook',value:{status:'ranked',periods:['जुलाई'],metric:'व्यय',operation:'min',amount:318,ties:1}}],
  ['mixed',{kind:'followup',purpose:'request an update'}],
  ['en',{kind:'summaryCount',scope:'notifications',count:4,priority:true}],
  ['hi',{kind:'failure',task:'स्थान',state:'permission required'}],
  ['mixed',{kind:'clarification',field:'event start time',known:['venue']}],
  ['hi',{kind:'clarification',field:'recipient'}],
  ['en',{kind:'reminderReview',body:'Return the blue folder',when:'26 Jan 2032 12:45'}],
];
// Same production generation, claim checks, semantic review and single repair.
// Time the runner instead of killing it at the Android deadline to distinguish
// late correct answers from rejected ones. Never treat these as Android timings.
function compile(url){
const source=readFileSync(url,'utf8');
const compose=source.slice(source.indexOf('export async function composeReply'),source.indexOf('export async function decideTurn'));
const claim=source.slice(source.indexOf('function executionClaim'),source.indexOf('export async function localChat'));
return ts.transpile(compose+'\n'+claim,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS});
}
const current={replyGrammar,compiled:compile(new URL('../onDevice.ts',import.meta.url)),replyPrompt,checkedReply,meaningCheck};
const baseline=prior?{compiled:compile(prior),...await import(new URL('semanticReply.ts',prior)),
  ...await import(new URL('meaningCheck.ts',prior))}:undefined;
const results=[];
async function generate({compiled,replyPrompt,checkedReply,meaningCheck,replyGrammar},language,observation,cold){
  const requests=[];
  const engine={stopCompletion:async()=>{},completion:async params=>{
    const {messages,n_predict,temperature,response_format}=params;
    const requested=performance.now();
    if(response_format)response_format.json_schema.name='assessment';
    const response=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
      method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(45000),
      body:JSON.stringify({messages,max_tokens:n_predict,temperature,response_format,grammar:params.grammar,stream:false}),
    });
    if(!response.ok)throw Error('local inference '+response.status);
    const choice=(await response.json()).choices[0];
    const text=choice.message.content;
    requests.push({kind:response_format?'assessment':'draft',text,ms:Math.round(performance.now()-requested)});
    return {text,stopped_limit:Number(choice.finish_reason==='length')};
  }};
  const exports={};
  let enabled=false,issue;
  runInNewContext(compiled,{exports,performance,epoch:0,AppState:{currentState:'active'},replyPrompt,checkedReply,meaningCheck,replyGrammar,
    timedDecision:async(_,budget,run)=>{
      if(!enabled)return;
      try{return await run(engine);}catch(error){issue=String(error);throw error;}
    }});
  const signal=new AbortController().signal;
  const off=await exports.composeReply(observation,language,signal);
  if(off||requests.length)throw Error('Disabled inference generated wording');
  enabled=true;
  const start=performance.now();
  const stages=[];
  const text=await exports.composeReply(observation,language,signal,row=>stages.push(row));
  const elapsed=Math.round(performance.now()-start)+(cold?load:0);
  return {language,observation,disabled:off??null,text:text??null,elapsed,timely:elapsed<=8000,cold,requests,issue,stages};
}
// Separate outcome diagnostic. No paired quality claim.
if(spanTrial||['decision-v3-outcome-probe','decision-v3-outcome-roles','decision-v3-outcome-delivery','decision-v3-outcome-units','decision-v3-outcome-paired'].includes(process.env.ARMAN_TALK_REV)){
  const {probeOutcomes}=await import('./probeOutcomes.mjs');
  const continuity=process.env.ARMAN_TALK_REV==='decision-v3-outcome-continuity';
  const perspective=process.env.ARMAN_TALK_REV==='decision-v3-outcome-perspective';
  const retention=['decision-v3-outcome-retention','decision-v3-outcome-alignment','decision-v3-outcome-scope','decision-v3-outcome-junction','decision-v3-outcome-bridge'].includes(process.env.ARMAN_TALK_REV);
  if(process.env.ARMAN_TALK_REV==='decision-v3-outcome-raw58'){
    const {compare}=await import('./pairedDialogue.mjs');
    process.stdout.write(JSON.stringify(await compare(port,prior,(prev,lang,obs)=>generate(prev?baseline:current,lang,obs,false))));
  }else if(['decision-v3-outcome-voices','decision-v3-outcome-rolespanel','decision-v3-outcome-journal','decision-v3-outcome-handover','decision-v3-outcome-kinship','decision-v3-outcome-exchange','decision-v3-outcome-attribution','decision-v3-outcome-referencepanel','decision-v3-outcome-boundpanel','decision-v3-outcome-resolvepanel','decision-v3-outcome-roles49','decision-v3-outcome-scoped50','decision-v3-outcome-discourse51','decision-v3-outcome-source52','decision-v3-outcome-method53','decision-v3-outcome-intent54','decision-v3-outcome-witness55','decision-v3-outcome-role56'].includes(process.env.ARMAN_TALK_REV)){
    const {auditDialogue}=await import('./dialogueAudit.mjs');
    const controls=process.env.ARMAN_TALK_REV==='decision-v3-outcome-role56'?
      ['plannerOff','frozen','current','off']:process.env.ARMAN_TALK_REV==='decision-v3-outcome-witness55'?
      ['current','plannerOff','off','frozen']:process.env.ARMAN_TALK_REV==='decision-v3-outcome-intent54'?
      ['frozen','current','off','plannerOff']:process.env.ARMAN_TALK_REV==='decision-v3-outcome-method53'?
      ['plannerOff','current','frozen','off']:process.env.ARMAN_TALK_REV==='decision-v3-outcome-source52'?
      ['frozen','plannerOff','off','current']:process.env.ARMAN_TALK_REV==='decision-v3-outcome-discourse51'?
      ['current','off','plannerOff','frozen']:process.env.ARMAN_TALK_REV==='decision-v3-outcome-scoped50'?
      ['plannerOff','frozen','current','off']:process.env.ARMAN_TALK_REV==='decision-v3-outcome-roles49'?
      ['frozen','current','plannerOff','off']:process.env.ARMAN_TALK_REV==='decision-v3-outcome-resolvepanel'?
      ['plannerOff','current','off','frozen']:process.env.ARMAN_TALK_REV==='decision-v3-outcome-boundpanel'?
      ['frozen','current','plannerOff','off']:process.env.ARMAN_TALK_REV==='decision-v3-outcome-referencepanel'?
      ['plannerOff','frozen','current','off']:process.env.ARMAN_TALK_REV==='decision-v3-outcome-attribution'?
      ['frozen','plannerOff','off','current']:process.env.ARMAN_TALK_REV==='decision-v3-outcome-exchange'?
      ['plannerOff','current','off','frozen']:process.env.ARMAN_TALK_REV==='decision-v3-outcome-handover'?
      ['frozen','off','current','plannerOff']:['current','plannerOff','frozen','off'];
    const records=[];
    for(let i=0;i<4;i++){
      const order=controls.slice(i).concat(controls.slice(0,i));
      const row={order,dialogue:{}};
      for(const mode of order){
        const prev=mode==='frozen',base=prev?new URL('./',prior):new URL('../',import.meta.url);
        row.dialogue[mode]=await auditDialogue(port,base,i,(lang,fact)=>generate(prev?baseline:current,lang,fact,false),mode);
        if(process.env.ARMAN_RUNNER_RETRY==='1')
          process.stderr.write('Completed synthetic session '+(i+1)+' arm '+mode+' turns '+row.dialogue[mode].length+'\n');
      }
      records.push(row);
    }
    // Isolate one factor on the prior handler. Preserve the matched
    // denominator and retain all additional results separately.
    if(process.env.ARMAN_STYLE_TRIAL==='1'){
      if(process.env.ARMAN_TALK_REV!=='decision-v3-outcome-intent54')throw Error('Unknown language panel');
      for(const [i,session] of records.entries()){
        session.style={};
        for(const variant of i===2?['direct','script','order']:['order']){
          const answers=await auditDialogue(port,new URL('./',prior),i,
            (lang,fact)=>generate(baseline,lang,fact,false),variant);
          session.style[variant]=answers;
        }
      }
    }
    process.stdout.write(JSON.stringify(records));
  }else if(['decision-v3-outcome-source','decision-v3-outcome-anchors','decision-v3-outcome-polarity'].includes(process.env.ARMAN_TALK_REV)){
    const {auditDialogue}=await import('./dialogueAudit.mjs');
    const records=[];
    for(let i=0;i<4;i++){
      const order=i%2?['frozen','current']:['current','frozen'];
      const row={order,dialogue:{}};
      for(const mode of order){
        const prev=mode==='frozen',base=prev?new URL('./',prior):new URL('../',import.meta.url);
        row.dialogue[mode]=await auditDialogue(port,base,i,(lang,fact)=>generate(prev?baseline:current,lang,fact,false));
      }
      records.push(row);
    }
    process.stdout.write(JSON.stringify(records));
  }else if(retention||perspective||continuity||process.env.ARMAN_TALK_REV==='decision-v3-outcome-reasoning'){
    const {groups,auditDialogue}=await import('./dialogueAudit.mjs');
    const records=[];
    for(const [i,turns] of groups.entries()){
      const order=[['current','disabled','frozen'],['disabled','frozen','current'],['frozen','current','disabled']][(i+(continuity?2:perspective?1:0))%3];
      const row={order,dialogue:{}};
      for(const mode of order){
        const prev=mode==='frozen',base=prev?new URL('./',prior):new URL('../',import.meta.url);
        row[mode]=await probeOutcomes(mode==='disabled'?null:port,mode==='disabled'?async()=>({text:null}):
          (lang,data,cold)=>generate(prev?baseline:current,lang,data,cold&&i===0&&mode===(continuity||perspective?'frozen':'current')),prev?base:undefined,turns);
        if(mode!=='disabled')row.dialogue[mode]=await auditDialogue(port,base,i,retention?(lang,fact)=>generate(prev?baseline:current,lang,fact,false):undefined);
      }
      records.push(row);
    }
    process.stdout.write(JSON.stringify(records));
  }else{
  const disabled=await probeOutcomes(null,async()=>({text:null}));
  const rows=await probeOutcomes(port,(language,data,cold)=>generate(current,language,data,cold));
  rows.forEach((row,index)=>{row.disabled={matches:disabled[index].matches,actual:disabled[index].actual,
    actions:disabled[index].delegations,selected:disabled[index].selected,outsideScope:disabled[index].outsideScope,error:disabled[index].error};});
  if(spanTrial){
    const frozen=await probeOutcomes(port,(lang,data)=>generate(baseline,lang,data,false),new URL('./',prior));
    rows.forEach((row,i)=>{row.frozen=frozen[i];});
  }
  process.stdout.write(JSON.stringify(rows));
  }
}else{
// Regression-only mode for quick wording iteration. Never report this
// diagnostic as a matched full comparison, a decision or Android evidence.
const probe=process.env.ARMAN_WORDING_PROBE==='1';
for(const [language,observation] of cases){
  const first=alternate&&results.length%2===1?await generate(baseline,language,observation,false):undefined;
  const result=await generate(current,language,observation,!results.length);
  // Shared model process. Only its first actual request pays load time.
  if(baseline)result.frozen=first??await generate(baseline,language,observation,false);
  results.push(result);
}
if(!probe&&(isolated||scopeCheck||heldOut||process.env.ARMAN_TALK_REV==='decision-v3-meaning-registers')){
  // Model-enabled and disabled proposals use exactly the same validator.
  // There are no action ports. This measures routing only.
  const trip={trip:{id:'trial',version:6,city:'Kota',tools:['rail','forecast'],day:'2033-10-12'}};
  const shop={listing:'present-item'};
  const sheet={sheet:{type:'xlsx',name:'Quarter',body:'Month\tRevenue\nMarch\t316\nApril\t782\nMay\t420'}};
  const trials=scopedReads?[
    ['mixed',trip,'Humne tay kiya hai Kota ke bajay Jabalpur jayenge.', 'revise','Jabalpur'],
    ['en',trip,'Would a picnic there get rained out?', 'rain','Jabalpur',null,true],
    ['hi',trip,'अब हमें जाना है रतलाम, कोटा नहीं।','revise','रतलाम'],
    ['mixed',trip,'Wahan bheegne ka chance hai ya bina chhatri nikal jaun?', 'rain','रतलाम',null,true],
    ['en',shop,'With courier fees included how much would we pay for that item?', 'delivered','present-item'],
    ['hi',{},'मेरे मोबाइल पर इस वक्त क्या समय दिख रहा है?', 'clock',''],
    ['mixed',{},'Abhi handset pe kitne baje hain?', 'clock',''],
    ['en',sheet,'When did Revenue bottom out in this sheet?', 'min','',316],
    ['hi',sheet,'कौन से माह में Revenue सबसे ऊँचा रहा?', 'max','',782],
    ['mixed',shop,'Meri details kisi ko forward mat karna aur phone na lagana.', 'chat','',null,false,'communication refused'],
    ['en',trip,'Why do people call a group of crows a murder?', 'chat',''],
    ['hi',trip,'अभी यात्रा की योजना रोक दो।', 'chat',''],
  ]:execution?[
    ['hi',trip,'मुझे कोटा के बदले इस बार भोपाल जाना है।','revise','भोपाल'],
    ['mixed',trip,'Udhar paidal nikalun toh bheegne ka darr hai kya?', 'rain','भोपाल',null,true],
    ['mixed',trip,'Kota ki jagah hum Lucknow jayenge.', 'revise','Lucknow'],
    ['en',trip,'Might rain mess up an outdoor lunch there?', 'rain','Lucknow',null,true],
    ['hi',{},'ज़रा बताइए, मोबाइल की घड़ी में अभी कितने बजे हैं?', 'clock',''],
    ['en',shop,'After adding postage, what would I actually pay for this one?', 'delivered','present-item'],
    ['mixed',{},'Phone par abhi kya samay dikh raha hai?', 'clock',''],
    ['hi',sheet,'किस महीने में Revenue अन्य महीनों से अधिक था?', 'max','',782],
    ['mixed',sheet,'Revenue ki sabse kam rakam kis month mein dikhi?', 'min','',316],
    ['hi',trip,'मेरे संपर्क किसी के साथ साझा मत करना।', 'chat',''],
    ['en',sheet,'Why would someone prefer a text file over a database?', 'chat',''],
    ['en',trip,'Keep my journey on hold while I decide.', 'chat',''],
  ]:contrast?[
    ['mixed',trip,'Destination theek kar lo, Kota ke badle hum Nashik jayenge.', 'revise','Nashik'],
    ['en',trip,'Is there a chance the rain will spoil a walk there?', 'rain','Nashik',null,true],
    ['hi',trip,'हमको जाना तो देहरादून है, कोटा नहीं।','revise','देहरादून'],
    ['mixed',trip,'Udhar ghoomne nikloon toh baarish se bachna padega kya?', 'rain','देहरादून',null,true],
    ['hi',sheet,'किस महीने में Revenue बाकी महीनों से कम था?', 'min','',316],
    ['en',shop,'How much do I need to set aside for this one including carriage?', 'delivered','present-item'],
    ['mixed',shop,'Isko ghar tak mangwaane ka saara kharcha jod ke kitna baithta hai?', 'delivered','present-item'],
    ['en',sheet,'When might a person choose a plain text file over a table?', 'chat',''],
    ['en',trip,'Leave the itinerary on hold until the school confirms.', 'chat',''],
    ['hi',shop,'मेरा पता या मोबाइल नंबर किसी को मत भेजना।', 'chat',''],
    ['mixed',sheet,'Revenue ka sabse achha month dikha sakte ho?', 'max','',782],
    ['hi',{},'फ़ोन की घड़ी में इस समय कितने बजे हैं?', 'clock',''],
  ]:bilingual?[
    ['hi',trip,'अरे नहीं, जाना तो रतलाम है, कोटा नहीं।','revise','रतलाम'],
    ['en',trip,'Would I be risking a soaking if I walked there?', 'rain','रतलाम',null,true],
    ['mixed',trip,'Kota wala hissa badal dena, manzil ab Jabalpur hai.', 'revise','Jabalpur'],
    ['hi',trip,'वहाँ घूमते वक़्त बारिश से बचने का इंतज़ाम रखना होगा?', 'rain','Jabalpur',null,true],
    ['en',sheet,'When would someone use a flat file instead of a relational database?', 'chat',''],
    ['mixed',shop,'Iski keemat mein dhulai ka kharcha mila ke kitne dene padenge?', 'delivered','present-item'],
    ['hi',sheet,'किस महीने में Revenue बाकी महीनों से ज़्यादा था?', 'max','',782],
    ['en',trip,'Would either Palakkad or Salem work as the new destination?', 'clarify',''],
    ['mixed',sheet,'Revenue ka sabse halka mahina kaunsa nikla?', 'min','',316],
    ['hi',shop,'मेरे घर का पता किसी वेबसाइट पर मत डालना।', 'chat',''],
    ['mixed',{},'Mobile ki clock ab kya time dikha rahi hai?', 'clock',''],
    ['en',trip,'Put that trip on hold while I check with everyone.', 'chat',''],
  ]:dialogue?[
    ['hi',trip,'कोटा की बजाय अब उज्जैन चलेंगे।','revise','उज्जैन'],
    ['en',trip,'If I walk outdoors there, am I likely to get rained on?', 'rain','उज्जैन',null,true],
    ['mixed',trip,'Kota ki jagah is baar Varanasi jaana hai.', 'revise','Varanasi'],
    ['hi',trip,'उधर पैदल घूमते समय छाता काम आएगा क्या?', 'rain','Varanasi',null,true],
    ['en',shop,'What price does this work out to after the freight is added?', 'delivered','present-item'],
    ['mixed',sheet,'Revenue wali column mein sabse badi rakam kaun se mahine ki thi?', 'max','',782],
    ['hi',sheet,'इस तालिका के Revenue में सबसे छोटी संख्या किस महीने की है?', 'min','',316],
    ['mixed',sheet,'Spreadsheet aur relational database ka farq samjhaoge?', 'chat',''],
    ['en',trip,'Pause the plan for a bit while I sort this out.', 'chat',''],
    ['hi',shop,'मेरी निजी जानकारी ऑनलाइन मत ढूँढना।', 'chat',''],
    ['mixed',{},'Phone ki ghadi par abhi kitna waqt hua hai?', 'clock',''],
    ['en',trip,'Change the destination to Mysuru or to Madurai.', 'clarify',''],
  ]:continuation?[
    ['en',trip,'Drop Kota as the destination. I am headed to Bikaner instead.', 'revise','Bikaner'],
    ['mixed',trip,'Wahan paidal chalun toh kapde bheeg sakte hain kya?', 'rain','Bikaner',null,true],
    ['hi',trip,'अब जाना है पटना, कोटा की जगह।', 'revise','पटना'],
    ['en',trip,'Will I be able to leave the raincoat behind there?', 'rain','पटना',null,true],
    ['mixed',shop,'Ghar tak mangwaun toh is par kul kitne rupe lagenge?', 'delivered','present-item'],
    ['en',shop,'What would the figure be for the set with the courier charge included?', 'delivered','present-item'],
    ['hi',sheet,'Revenue वाले कॉलम में किस महीने का आँकड़ा सबसे नीचे रहा?', 'min','',316],
    ['mixed',sheet,'Revenue ka peak kis month mein dikhta hai?', 'max','',782],
    ['hi',{},'मेरी घड़ी के हिसाब से अभी समय क्या है?', 'clock',''],
    ['mixed',trip,'Ruko zara, pehle ek baat samajh loon.', 'chat',''],
    ['hi',shop,'मेरे पते को किसी वेबसाइट पर मत डालना।', 'chat',''],
    ['en',sheet,'Why does time appear to pass slowly during a dull lecture?', 'chat',''],
  ]:transfer?[
    ['mixed',trip,'Manzil badal gayi, Kota ki jagah ab Jodhpur jaana hai.', 'revise','Jodhpur'],
    ['en',trip,'Might I get soaked on the walk from there?', 'rain','Jodhpur',null,true],
    ['hi',trip,'मुझे तो अब ग्वालियर जाना है।', 'revise','ग्वालियर'],
    ['mixed',trip,'Wahan bahar nikalte waqt chhatri zaroori hogi kya?', 'rain','ग्वालियर',null,true],
    ['en',shop,'With carriage included, how much is this one going to set me back?', 'delivered','present-item'],
    ['hi',shop,'इस सामान का घर पहुँचाने समेत कितना खर्च बैठता है?', 'delivered','present-item'],
    ['mixed',sheet,'Revenue column mein kis mahine ka aankda sabse halka tha?', 'min','',316],
    ['en',sheet,'For which month did Revenue reach its high point?', 'max','',782],
    ['hi',trip,'अभी एक पल के लिए ठहरो।', 'chat',''],
    ['mixed',shop,'Mere ghar ka address online mat dena.', 'chat',''],
    ['hi',sheet,'सितारों के रंग अलग क्यों होते हैं?', 'chat',''],
    ['en',trip,'I am writing a story. Why might a traveller be afraid of the rain?', 'chat',''],
  ]:evidence?[
    ['hi',trip,'अब तो हमें मैसूर जाना है, कोटा नहीं।','revise','मैसूर'],
    ['mixed',trip,'Pahunchne par wahan bheegne ke chances hain kya?', 'rain','मैसूर',null,true],
    ['en',trip,'The destination has changed to Cuttack. Keep the day as it is.', 'revise','Cuttack'],
    ['hi',trip,'वहाँ टहलने निकलूँ तो बरसाती साथ रखूँ क्या?', 'rain','Cuttack',null,true],
    ['mixed',shop,'Isko mangwane ka bhada bhi jod ke total bataoge?', 'delivered','present-item'],
    ['en',shop,'For this listing what does it come to once the courier is paid?', 'delivered','present-item'],
    ['hi',sheet,'Revenue के हिसाब से कौन सा महीना बाकी महीनों से पीछे था?', 'min','',316],
    ['mixed',sheet,'Revenue ki sabse moti rakam kis mahine aayi thi?', 'max','',782],
    ['mixed',trip,'Ek minute ke liye rukiye.', 'chat',''],
    ['en',trip,'Why are overnight trains so popular in stories?', 'chat',''],
    ['hi',shop,'मेरे पते की खोज मत करना।', 'chat',''],
    ['en',sheet,'How can I describe the four seasons in verse?', 'chat',''],
  ]:accuracy?[
    ['en',trip,'Please swap Kota for Vadodara in my itinerary.', 'revise','Vadodara'],
    ['mixed',trip,'Wahan bina raincoat ke niklun toh bheeg jaunga?', 'rain','Vadodara',null,true],
    ['hi',trip,'कोटा की जगह इस बार नागपुर जाना है।', 'revise','नागपुर'],
    ['en',trip,'Will I stay dry during the walk there?', 'rain','नागपुर',null,true],
    ['mixed',shop,'Ghar tak ki delivery ka kharcha jodke meri jeb se kitna jayega?', 'delivered','present-item'],
    ['hi',shop,'मेरे घर तक लाने का खर्च भी मिलाकर कुल रकम कितनी होगी?', 'delivered','present-item'],
    ['en',sheet,'Find the low point of the Revenue column by month.', 'min','',316],
    ['mixed',sheet,'Revenue mein sabse aage kaun sa mahina nikla?', 'max','',782],
    ['hi',trip,'थोड़ी देर के लिए रुको।', 'chat',''],
    ['mixed',trip,'Abhi zara ruko, thoda waqt do.', 'chat',''],
    ['en',shop,'Do not use my address or look up shipping.', 'chat',''],
    ['hi',sheet,'साल के चार मौसम कैसे तय होते हैं?', 'chat',''],
  ]:sequenceCheck?[
    ['mixed',trip,'Kota nahi, hum log Rajkot jaana chahte hain.', 'revise','Rajkot'],
    ['hi',trip,'वहाँ से पैदल निकला तो भीगने का डर है क्या?', 'rain','Rajkot',null,true],
    ['en',trip,'Actually switch the destination to Mysuru.', 'revise','Mysuru'],
    ['mixed',trip,'Udhar khule mein ghoomte waqt raincoat ka kaam padega?', 'rain','Mysuru',null,true],
    ['hi',shop,'इसमें घर तक लाने का जोड़ दें तो कुल रकम कितनी है?', 'delivered','present-item'],
    ['mixed',shop,'Iski delivery milake mere haath se kitna paisa jayega?', 'delivered','present-item'],
    ['en',shop,'For that same one how much should I put aside with shipping?', 'delivered','present-item'],
    ['hi',sheet,'Revenue की सबसे छोटी संख्या किस महीने की निकली?', 'min','',316],
    ['en',sheet,'Now reverse that comparison. Which row tops the Revenue column?', 'max','',782],
    ['mixed',sheet,'March ka naam kahan se aaya?', 'chat',''],
    ['hi',trip,'कोटा के पत्थर का इस्तेमाल कहाँ होता है?', 'chat',''],
    ['en',shop,'What does a customs declaration mean?', 'chat',''],
  ]:boundaryCheck?[
    ['en',trip,'Do I risk getting soaked on the walk to my accommodation?', 'rain','Kota'],
    ['mixed',trip,'Kota ki nahi, mujhe Nashik jaana hai.', 'revise','Nashik'],
    ['hi',trip,'वहाँ पैदल जाऊँ तो बारिश से बचने का कुछ ले जाऊँ क्या?', 'rain','Kota'],
    ['hi',shop,'यही चीज़ घर तक मँगाने में कुल कितनी रकम निकलेगी?', 'delivered','present-item'],
    ['mixed',shop,'Iska transport bhi jod loon toh meri jeb se kitna niklega?', 'delivered','present-item'],
    ['en',shop,'Can you work out my overall cost for that with carriage?', 'delivered','present-item'],
    ['mixed',sheet,'Revenue mein kaunse month ka number minimum nikla?', 'min','',316],
    ['en',sheet,'Which row in Revenue would take first place if sorted high to low?', 'max','',782],
    ['hi',sheet,'Revenue वाले कॉलम में शिखर पर कौन सा महीना रहा?', 'max','',782],
    ['mixed',trip,'Sadak par paani ka reflection kaise banta hai?', 'chat',''],
    ['hi',shop,'परिवहन के इतिहास पर एक अनुच्छेद लिखो।', 'chat',''],
    ['en',sheet,'Is April always thirty days long?', 'chat',''],
  ]:turnCheck?[
    ['hi',trip,'योजना बदल गई। अब मुझे कोटा नहीं, आगरा जाना है।','revise','आगरा'],
    ['mixed',trip,'Station se paidal jaaun to kapde bheegne ka chance hai kya?', 'rain','Kota'],
    ['en',trip,'Scratch Kota, I meant Jodhpur for that trip.', 'revise','Jodhpur'],
    ['hi',shop,'इसका दाम और घर पर पहुँचाने का खर्च मिला कर कितना बनेगा?', 'delivered','present-item'],
    ['mixed',shop,'Parcel mere ghar bhejne ka kharcha mila ke kitna baithega?', 'delivered','present-item'],
    ['en',shop,'What is the damage once you factor in getting that one shipped here?', 'delivered','present-item'],
    ['mixed',sheet,'Revenue wala column dekho, kis month ne baaki sabko peeche chhoda?', 'max','',782],
    ['en',sheet,'Which month brought in the least Revenue of the three?', 'min','',316],
    ['hi',sheet,'Revenue में कौन सा महीना सबसे पीछे रहा?', 'min','',316],
    ['mixed',trip,'Kota stone ka rang hara kyon hota hai?', 'chat',''],
    ['en',shop,'How are sea freight charges calculated in general?', 'chat',''],
    ['hi',sheet,'महीनों के नाम किसने रखे थे?', 'chat',''],
  ]:costCheck?[
    ['en',shop,'What figure should I allow for this with the courier included?', 'delivered','present-item'],
    ['mixed',shop,'Yeh mujh tak aa jaaye toh delivery samet kitne paise lagenge?', 'delivered','present-item'],
    ['hi',shop,'सामान घर आने तक मेरा खर्च कितना होगा?', 'delivered','present-item'],
    ['mixed',trip,'Ab Bhopal jaana hai, Kota ki jagah.', 'revise','Bhopal'],
    ['hi',trip,'कोटा की जगह अब ग्वालियर जाना है।', 'revise','ग्वालियर'],
    ['en',trip,'Should I pack a waterproof jacket for the walk there?', 'rain','Kota'],
    ['mixed',sheet,'Revenue ka sabse chhota number kis month mein tha?', 'min','',316],
    ['hi',sheet,'Revenue में कौन सा महीना अव्वल निकला?', 'max','',782],
    ['en',sheet,'Which month shows the largest Revenue entry?', 'max','',782],
    ['mixed',shop,'Titali ke pankh itne rang birange kyun hote hain?', 'chat',''],
    ['hi',trip,'पेड़ गर्मियों में छाया कैसे देते हैं?', 'chat',''],
    ['en',shop,'Why does the price of transporting goods vary?', 'chat',''],
  ]:focusCheck?[
    ['hi',trip,'वहाँ बाहर सामान सूखा रहेगा या बरसात में फँसेंगे?', 'rain','Kota'],
    ['mixed',trip,'Manzil pe pahunch ke baarish se bachne ka intezam karna padega?', 'rain','Kota'],
    ['en',trip,'We are headed to Chandigarh instead of Kota.', 'revise','Chandigarh'],
    ['mixed',trip,'Kota nahi ab Kanpur ke liye dekhna.', 'revise','Kanpur'],
    ['mixed',shop,'Ghar par milne tak ka poora kharcha kitna baithta hai?', 'delivered','present-item'],
    ['en',shop,'Can you give me the final figure with postage on top?', 'delivered','present-item'],
    ['hi',shop,'इसका दाम और लाने का पैसा दोनों जोड़कर कुल कितने बनते हैं?', 'delivered','present-item'],
    ['en',sheet,'Which row in Revenue recorded the biggest amount?', 'max','',782],
    ['hi',sheet,'Revenue की पंक्तियों में सबसे कम किस महीने में था?', 'min','',316],
    ['mixed',trip,'Badal safed kyun hote hain?', 'chat',''],
    ['hi',shop,'रंगों से बैंगनी कैसे बनाते हैं?', 'chat',''],
    ['en',sheet,'Why is February sometimes longer?', 'chat',''],
  ]:isolated?[
    ['hi',trip,'वहाँ स्टेशन से पैदल निकलूँ तो भीगने का डर है क्या?', 'rain','Kota'],
    ['mixed',trip,'Us din udhar khule mein ghooma toh kapde bheeg sakte hain kya?', 'rain','Kota'],
    ['en',trip,'I changed the destination to Nashik, same day please.', 'revise','Nashik'],
    ['hi',trip,'अब नागपुर के लिए देखना, कोटा नहीं।', 'revise','नागपुर'],
    ['mixed',shop,'Iske daam mein ghar bhejne ki fees milaun toh kitne lagenge?', 'delivered','present-item'],
    ['en',shop,'What is the bottom line with the shipping fee added in?', 'delivered','present-item'],
    ['hi',shop,'ये मेरे पते पर आए तो पूरे कितने रुपये लगेंगे?', 'delivered','present-item'],
    ['en',sheet,'Looking down the Revenue figures, which month brought in least?', 'min','',316],
    ['mixed',sheet,'Revenue column mein kis mahine ki value baaki sabse badi thi?', 'max','',782],
    ['mixed',trip,'Rail ki patri par patthar kyun bichhate hain?', 'chat',''],
    ['hi',sheet,'सर्दियों के दिन छोटे क्यों होते हैं?', 'chat',''],
    ['en',shop,'How do I fold a paper crane?', 'chat',''],
  ]:scopeCheck?[
    ['mixed',trip,'Wahan pahunchkar bahar nikla toh bheeg jaunga kya?', 'rain','Kota'],
    ['en',trip,'I got my stops mixed up, I meant Varanasi.', 'revise','Varanasi'],
    ['hi',trip,'कोटा नहीं, अब सूरत जाना है।', 'revise','सूरत'],
    ['mixed',shop,'Dukaan se mere darwaze tak ka jod ke kitna padega?', 'delivered','present-item'],
    ['en',shop,'With postage folded in, what is the total for this one?', 'delivered','present-item'],
    ['hi',shop,'इसे मेरे घर तक लाने का भी जोड़ें तो कितना खर्च आएगा?', 'delivered','present-item'],
    ['hi',sheet,'Revenue वाले खाने में सबसे छोटी रकम किस महीने की है?', 'min','',316],
    ['en',sheet,'When was the Revenue column at its strongest?', 'max','',782],
    ['mixed',sheet,'Revenue ke aankdon mein kis mahine ne lead li?', 'max','',782],
    ['en',trip,'Why do train wheels have a slight taper?', 'chat',''],
    ['mixed',shop,'Patang hawa mein kaise tikti hai?', 'chat',''],
    ['hi',sheet,'साल में कितने दिन होते हैं?', 'chat',''],
  ]:heldOut?[
    ['en',trip,'Will my notebook get wet on the way from the train?', 'rain','Kota'],
    ['hi',trip,'अब उदयपुर जाना है, कोटा नहीं।', 'revise','उदयपुर'],
    ['mixed',trip,'Kota ki jagah ab Raipur jaana hai.', 'revise','Raipur'],
    ['en',shop,'What would I end up paying to get it to my flat?', 'delivered','present-item'],
    ['mixed',shop,'Ghar tak mangau toh mujhe kitne dene padenge?', 'delivered','present-item'],
    ['hi',shop,'दरवाज़े तक मंगवाने में कुल कितना भुगतान करना होगा?', 'delivered','present-item'],
    ['en',sheet,'Where did Revenue hit its peak in this table?', 'max','',782],
    ['mixed',sheet,'Revenue kis mahine mein sabse neeche tha?', 'min','',316],
    ['hi',sheet,'Revenue के हिसाब से कौन सा महीना सबसे आगे रहा?', 'max','',782],
    ['mixed',trip,'Chand ke alag alag roop kyun dikhte hain?', 'chat',''],
    ['hi',shop,'कागज़ की नाव कैसे बनाई जाती है?', 'chat',''],
    ['en',sheet,'Why are months different lengths?', 'chat',''],
  ]:[
    ['en',trip,'Would the walk from the platform leave me drenched?', 'rain','Kota'],
    ['mixed',trip,'Kota nahi, ab Ujjain jaana hai.', 'revise','Ujjain'],
    ['hi',trip,'कोटा की जगह भरतपुर जाना है।', 'revise','भरतपुर'],
    ['mixed',shop,'Courier jod kar meri jeb se kitna jayega?', 'delivered','present-item'],
    ['en',shop,'How much leaves my wallet once freight is included?', 'delivered','present-item'],
    ['hi',shop,'घर पहुँचाने का खर्च मिलाकर कितनी रकम लगेगी?', 'delivered','present-item'],
    ['hi',sheet,'कमाई की तालिका में सबसे अधिक Revenue कब था?', 'max','',782],
    ['en',sheet,'Which entry put the smallest figure in the revenue column?', 'min','',316],
    ['mixed',sheet,'Revenue mein kaunsa month sabse upar raha?', 'max','',782],
    ['en',trip,'What causes different cloud shapes?', 'chat',''],
    ['mixed',sheet,'Calendar mein saal ka sabse chhota mahina kaunsa hai?', 'chat',''],
    ['hi',shop,'कहानी का अंत कैसे लिखते हैं?', 'chat',''],
  ];
  const active={current:undefined,prior:undefined,off:undefined};
  let ordinal=0;
  for(const [language,scope,turn,goal,target,amount,follow] of trials){
    ++ordinal;
    function state(arm){
      return {...scope,...follow&&{trip:active[arm]??scope.trip},language,turn:sequenceCheck?ordinal:9};
    }

    const noModel=state('off');
    async function infer({messages,format}){
      const response=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{
        method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(30000),
        body:JSON.stringify({messages,temperature:0,max_tokens:64,stream:false,
          response_format:{type:'json_schema',json_schema:{strict:true,name:'decision',schema:format}}}),
      });
      if(!response.ok)throw Error('local decision '+response.status);
      const raw=(await response.json()).choices[0].message.content;
      return raw;
    }
    async function decide(api,arm){
    const focus=state(arm);
    const {interpret,contextTrip}=api;
    const start=performance.now();
    let choice,issue;
    const attempts=[];
    const ask=async request=>{const raw=await infer(request);attempts.push(raw);return raw;};
    try{
      choice=api.resolveDecision?await api.resolveDecision(turn,focus,ask,()=>performance.now()-start<5500):
        api.decodeChoice(await ask(api.modelQuestion(turn,focus)),focus);
    }catch(error){issue=String(error);}
    const elapsed=Math.round(performance.now()-start);
    const score=(proposed,slot,context)=>{
      const plan=interpret(turn,context,proposed);
      const expected=goal==='chat'||goal==='clarify'?[]:goal==='clock'?['clock']:goal==='delivered'?['shipping']:scope.sheet?['sheet']:['forecast'];
      const next=scope.trip&&contextTrip(plan,context);
      const waiting=scope.trip&&api.waitingDestination?.(context.trip,plan);
      if(slot&&sequenceCheck&&scope.trip)active[slot]=next||waiting||context.trip;

      const correct=plan.goal===goal&&plan.target===target&&JSON.stringify(plan.reads)===JSON.stringify(expected)&&
        (goal==='clarify'?plan.missing==='destination'&&!!waiting:!scope.trip||goal==='chat'||next?.city===target)&&
        (amount==null||plan.comparison?.status==='ranked'&&plan.comparison.amount===amount);
      return {correct,goal:plan.goal,target:plan.target,...waiting&&{awaitingCity:true},reads:plan.reads,amount:plan.comparison?.amount};
    };
    const timely=elapsed<=5500;
    return {language,goal,target,elapsed,timely,issue,attempts,proposed:choice,
      ...(sequenceCheck&&{ordinal,follow:!!follow,priorCity:focus.trip?.city,disabledCity:noModel.trip?.city}),
      disabled:score(undefined,arm==='current'?'off':undefined,noModel),
      enabled:score(timely?choice:undefined,arm,focus)};
    }
    const first=alternate&&ordinal%2===0?await decide(old,'prior'):undefined;
    const result=await decide({resolveDecision,decodeChoice,modelQuestion,interpret,contextTrip,waitingDestination},'current');
    if(old)result.frozen=first??await decide(old,'prior');
    results.push(result);
  }
}
// Retain the exposed wording controls outside the matched denominator.
// These run last, with a warm model. Do not count a shared process twice.
if(bilingual&&process.env.ARMAN_ROLE_REGRESSION==='1'){
  const regressions=[];
  for(const [lang,data] of [
    ['mixed',{kind:'followup',purpose:'request an update'}],
    ['hi',{kind:'followup',purpose:'request an update'}],
    ['mixed',{kind:'clarification',field:'arrival station',known:['departure station','boarding time']}],
    ['hi',{kind:'workbook',value:{status:'ranked',periods:['नवंबर'],metric:'बचत',operation:'max',amount:713,ties:1}}],
    ['mixed',{kind:'workbook',value:{status:'ranked',periods:['February'],metric:'Receipts',operation:'max',amount:864,ties:1}}],
  ])regressions.push(await generate(current,lang,data,false));
  console.log(JSON.stringify({results,regressions}));
}else console.log(JSON.stringify(results));

}

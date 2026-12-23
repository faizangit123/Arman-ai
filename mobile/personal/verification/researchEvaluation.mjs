// Development evaluation only. No private data, API calls or model training.
// Keep this question set separate from parser fixtures, then rotate it after fixes.
import {mixedReads,researchGroup} from '../researchGroup.ts';
import {webTurn,webInterruption} from '../webResearch.ts';
import {statusQuestion} from '../goalQueue.ts';

const prior={query:{terms:'tidal power',mixed:false},items:[],status:[],selected:0};
const cases=[
  ['public','Explain coastal erosion',q=>webTurn(q)?.query?.terms==='coastal erosion'],
  ['public','Why does ice float on water',q=>webTurn(q)?.query?.terms.includes('ice float')],
  ['public','Northern lights kaise banti hain',q=>webTurn(q)?.query?.mixed],
  ['public','Why do some deserts get cold at night',q=>webTurn(q)?.query?.terms.includes('deserts')],
  ['public','Neutron stars ke baare mein batao',q=>webTurn(q)?.query?.terms==='neutron stars'],
  ['group','Why do leaves change color and how do trees grow',q=>researchGroup(q)?.rows.length===2],
  ['group','Clouds kya hain aur rainbow kya hai',q=>researchGroup(q)?.rows.length===2],
  ['group','What is a solstice and what is an equinox and why do seasons change',q=>researchGroup(q)?.rows.length===3],
  ['local','What is wind shear and my saved notes',q=>mixedReads(q)?.group.rows[0].query.terms==='wind shear'],
  ['local','Mere reminders aur ocean currents kya hai',q=>mixedReads(q)?.phone[0]==='reminders'],
  ['local','Mere kitne tasks bache hain',q=>statusQuestion(q)==='hi'],
  ['local','What is still running',q=>statusQuestion(q)==='en'],
  ['correction','Nahi, geothermal energy',q=>!!webInterruption(q,'',prior)],
  ['correction','Actually, wave energy',q=>webTurn(q,prior)?.query?.terms==='wave energy'],
  ['follow-up','What about maintenance costs',q=>webTurn(q,prior)?.query?.terms==='tidal power maintenance costs'],
  ['follow-up','Aur kitna kharcha aata hai',q=>webTurn(q,prior)?.query?.terms.includes('tidal power')],
  ...['What is on my desk','Explain my last invoice','What is entropy and forward this to Sam',
    'Do not look up the calendar','Mere notes se email banao','Research stellar winds and send it to the team',
    'Check passwords and tell me about my inbox','How much is in my account','Explain this without the web',
    'What is evaporation and how fast does it work'].map(q=>['exclude',q,t=>!webTurn(t)&&!researchGroup(t)&&!mixedReads(t)]),
];
const stats={};
for(const [group,phrase,check] of cases){
  const row=stats[group]??={pass:0,total:0};
  row.total++;
  if(check(phrase))row.pass++;
  else console.log('Miss',group,phrase);
}
console.log(JSON.stringify(stats));
if(Object.values(stats).some(row=>row.pass!==row.total))process.exitCode=1;

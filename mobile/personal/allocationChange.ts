import type {Allocation} from './allocation';

export type Operand='total'|'reserved'|'count';
export type Mention={value:number;unit?:Allocation['unit'];start:number;tail:string};
type RoleHints=(part:string)=>Operand[];

// Interpret paired operands before reducing the model's alternatives.
// Replacements bind both the original and the proposed amount to one role.
// Conjoined changes bind each quantity to a different role in the same turn.
export function pairedChange(text:string,values:Mention[],prior:Allocation,hints:RoleHints){
  if(values.length!==2)return;
  const [a,b]=values;
  const between=text.slice(a.start,b.start);
  const anchors=hints(text);
  if(!anchors.length)return;
  const valid=(v:Mention,role:Operand)=>!v.unit||role!=='count'&&v.unit===prior.unit;
  const invalid={values,roles:[] as Operand[][]};
  const joint=/\s+(?:and|aur|और)\s+|[,;।]/iu.exec(between);
  const forward=/\b(?:to|se|ki jagah|ke badle)\b|की जगह|के बदले|(?:^|\s)से\s/iu.test(between);
  const reverse=/\b(?:instead of|rather than|in place of)\b/iu.test(between);
  if(joint){
    const boundary=a.start+joint.index;
    const first=hints(text.slice(0,boundary)),second=hints(text.slice(boundary+joint[0].length));
    if(first.length!==1||second.length!==1||first[0]===second[0]||
        !valid(a,first[0])||!valid(b,second[0]))return invalid;
    return {values,roles:[[first[0],second[0]]]};
  }
  if(forward===reverse||anchors.length!==1)return invalid;
  const [was,next]=reverse?[b,a]:[a,b];
  const role=anchors[0];
  if(!valid(was,role)||!valid(next,role)||prior[role].value!==was.value)return invalid;
  return {values:[next],roles:[[role]]};
}

// Work in the same hundredths used by the final division check. Never
// round an input with extra precision into an apparently exact amount.
export function reviseOperand(original:number,value:number,increment:boolean,decrement=false){
  if(![original,value].every(n=>Number.isFinite(n)&&n>=0&&n<=1e8&&Math.round(n*100)/100===n))return;
  if(increment&&decrement)return;
  if(!increment&&!decrement)return value;
  const updated=Math.round(original*100)+(increment?1:-1)*Math.round(value*100);
  if(updated>=0&&updated<=1e10)return updated/100;
}

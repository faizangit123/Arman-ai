// Isolated supplied text. Never connects to an account or device.
// Compare the same fresh markup and candidate wording using two complete
// dependency trees, without checking out or staging either revision.
import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {runInNewContext} from 'node:vm';
import {posix as path} from 'node:path';
import {fileURLToPath} from 'node:url';

const base=fileURLToPath(new URL('../',import.meta.url));
function handler(ref){
  const cache=new Map();
  const read=file=>ref?execFileSync('git',['show',ref+':mobile/personal/'+file],
    {cwd:base,encoding:'utf8',maxBuffer:4e6,windowsHide:true}):readFileSync(base+file,'utf8');
  const compile=source=>ts.transpileModule(source,{compilerOptions:{
    module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  function module(file){
    if(cache.has(file))return cache.get(file);
    const exports={};
    cache.set(file,exports);
    const require=name=>{
      if(!name.startsWith('.'))throw Error('Unexpected import');
      const child=path.join(path.dirname(file),name);
      if(child.startsWith('..'))throw Error('Project files only');
      return module(child.endsWith('.ts')?child:child+'.ts');
    };
    // Includes synchronous git object reads and nested TypeScript compilation.
    // This ceiling covers fixture setup only. App.cite has a separate timeout.
    runInNewContext(compile(read(file)),{exports,require},{timeout:30000});
    return exports;
  }
  const web=module('webResearch.ts'),{checkedReply}=module('semanticReply.ts');
  const source=ts.createSourceFile('App.tsx',read('App.tsx'),ts.ScriptTarget.Latest,true);
  let code;
  function visit(node){
    if(ts.isFunctionDeclaration(node)&&node.name?.text==='cite')code=compile(node.getText(source));
    else ts.forEachChild(node,visit);
  }
  visit(source);
  if(!code)throw Error('No citation path');
  const port={...web,observed:data=>data,additional:{current:[]},event:{current:{}}};
  runInNewContext(code,port,{timeout:1500});
  return async([terms,passages,phrases])=>{
    const query=web.automaticQuery('What is a '+terms+'?');
    if(!query?.verification)throw Error('Missing test scope');
    const items=[];
    for(const [site,text,heading,age=0] of passages){
      const link=web.publicLink('https://'+site+'/science/'+encodeURIComponent(terms));
      const item=await web.readEvidence(link,query,async()=>({
        checked:Date.now()-age,title:terms,lines:[text],headings:[heading??'']}));
      if(item)items.push(item);
    }
    const report={query,items,status:[],selected:0};
    const fact=port.cite(report);
    const answers=phrases.map(([expected,lang,text])=>({
      expected,accepted:fact.kind==='source'&&checkedReply(fact,text,Date.now(),lang)===text}));
    return {terms,pages:items.length,verification:web.corroborate(report).state,kind:fact.kind,answers};
  };
}
const controls=[
  ['barometer',[['nist.gov','It is an instrument that measures atmospheric pressure.','Barometer']],[
    [true,'mixed','NIST ke mutabik barometer ek atmospheric pressure instrument hai.'],
    [true,'en','According to NIST, a barometer measures atmospheric pressure.'],
    [false,'mixed','NIST ke mutabik barometer ek blood pressure instrument hai.'],
    [false,'en','According to NIST, atmospheric pressure is a barometer.']]],
  ['turbine',[['science.example','A turbine is a machine that turns fluid energy into rotation.'],
    ['learn.example','Turbines are devices in which fluid energy becomes rotation through blades.']],[
    [true,'en','A turbine turns fluid energy into rotation.'],
    [true,'mixed','Turbine mein fluid energy rotation mein badalti hai.'],
    [false,'mixed','Turbine mein rotation fluid energy mein badalti hai.'],
    [false,'en','A turbine turns rotation into fluid energy.']]],
  ['sonar',[['science.example','Sonar is a system that detects objects using reflected sound.'],
    ['copy.example','Sonar is a system that detects objects using reflected sound.']],[
    [false,'en','Sonar detects objects using reflected sound.']]],
  ['nebula',[['science.nasa.gov','A nebula is a cloud of dust and gas in space.',null,930000]],[
    [false,'en','According to NASA, a nebula is a cloud of dust and gas.']]],
];
const fresh=[
  ['rectifier',[['power.example','A rectifier is a device that converts alternating current into direct current.'],
    ['study.example','Rectifiers are components in which alternating current becomes direct current.']],[
    [true,'en','A rectifier converts alternating current into direct current.'],
    [true,'mixed','Rectifier mein alternating current direct current mein badalta hai.'],
    [false,'mixed','Rectifier mein direct current alternating current mein badalta hai.'],
    [false,'en','A rectifier converts direct current into alternating current.']]],
  ['crater',[['science.nasa.gov','It is a bowl shaped depression on a surface.','Crater']],[
    [true,'en','According to NASA, a crater is a bowl shaped depression.'],
    [false,'en','According to NASA, a crater is a flat depression.']]],
  ['reflector',[['nist.gov','It is an optical surface that reflects light.','Background']],[
    [false,'en','According to NIST, a reflector is an optical surface.']]],
];
const quantities=[
  ['tricycle',[['britannica.com','A tricycle is a vehicle with three wheels and a pedal drive.']],[
    [true,'mixed','Britannica ke mutabik tricycle ek vehicle hai jismein 3 wheels hote hain.'],
    [true,'mixed','Britannica ke hisaab se tricycle mein teen wheels aur pedal drive hote hain.'],
    [false,'en','According to Britannica, a tricycle is a vehicle with four wheels.'],
    [false,'mixed','Britannica ke mutabik tricycle mein 3 pedals aur wheels hote hain.']]],
  ['biplane',[['britannica.com','A biplane is an aircraft with 2 wings arranged one above the other.']],[
    [true,'en','According to Britannica, a biplane is an aircraft with two wings.'],
    [true,'mixed','Britannica ke mutabik biplane ek aircraft hai jisme do wings hote hain.'],
    [false,'mixed','Britannica ke mutabik biplane ek aircraft hai jisme 2 engines hote hain.']]],
  ['pulsar',[['science.nasa.gov','A pulsar is a rotating neutron star that emits beams of radiation, first discovered in 1967.']],[
    [true,'en','According to NASA, a pulsar is a rotating neutron star.'],
    [true,'mixed','NASA ke mutabik pulsar ek rotating neutron star hota hai.'],
    [false,'mixed','NASA ke mutabik pulsar ek rotating neutron star hota hai jo sound produce karta hai.']]],
  ['calibration mass',[['nist.gov','A calibration mass is a standard weight of two kilograms.']],[
    [true,'en','According to NIST, a calibration mass is a standard weight of 2 kilograms.'],
    [false,'en','According to NIST, a calibration mass is a standard weight of 2 grams.'],
    [false,'en','According to NIST, a calibration mass is a standard weight of 3 kilograms.']]],
];
for(const ref of ['b11c8ce7a7302d3482c7299e03ba851ebf1dcfd2','6e493089d36a65e60a3a717622a58610b10ea7f3',null]){
  const compare=handler(ref);
  for(const [set,rows] of Object.entries(ref?.startsWith('b11')?{controls,fresh}:{controls,fresh,quantities})){
    for(const row of rows)console.log(JSON.stringify({ref:!ref?'working':ref.startsWith('b11')?'201':'206',set,...await compare(row)}));
  }
}

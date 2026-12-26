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
    runInNewContext(compile(read(file)),{exports,require},{timeout:1500});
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
      const link=web.publicLink('https://'+site+'/science/'+terms);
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
for(const ref of ['b11c8ce7a7302d3482c7299e03ba851ebf1dcfd2',null]){
  const compare=handler(ref);
  for(const [set,rows] of Object.entries({controls,fresh})){
    for(const row of rows)console.log(JSON.stringify({ref:ref?'201':'working',set,...await compare(row)}));
  }
}

// Development audit only. A literal hit is a review candidate, not proof
// of speech. Identifiers and line numbers only, no user content.
import ts from 'typescript';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const directory=fileURLToPath(new URL('..',import.meta.url));
const inventory=[];
for(const name of readdirSync(directory).filter(n=>/\.tsx?$/.test(n)&&!n.endsWith('.d.ts'))){
  const code=readFileSync(join(directory,name),'utf8');
  const source=ts.createSourceFile(name,code,ts.ScriptTarget.Latest,true);
  function scan(node,owner='module'){
    if(ts.isFunctionLike(node))owner=node.name?.getText(source)??node.parent?.name?.getText?.(source)??owner;
    function record(kind){
      const line=source.getLineAndCharacterOfPosition(node.getStart(source)).line+1;
      inventory.push({kind,name,owner,line});
    }
    if(ts.isCallExpression(node)){
      const fn=node.expression.getText(source).split('.').at(-1);
      if(['speak','play','announce','composeReply','resolveQuestion','send','observed','saveExchange'].includes(fn))
        record(fn+(node.arguments[0]&&ts.isStringLiteralLike(node.arguments[0])?' literal':''));
    }
    if(ts.isReturnStatement(node)&&node.expression){
      let hit=false;
      const strings=v=>{
        if(ts.isFunctionLike(v))return;
        if((ts.isStringLiteralLike(v)||ts.isTemplateLiteralToken(v))&&v.text.length>12&&/\s/u.test(v.text)&&
          /[a-zA-Z\u0900-\u097f]/u.test(v.text))hit=true;
        ts.forEachChild(v,strings);
      };
      if(!ts.isJsxElement(node.expression)&&!ts.isJsxFragment(node.expression)&&!ts.isJsxSelfClosingElement(node.expression)){
        strings(node.expression);
        if(hit)record('return with prose');
      }
    }
    ts.forEachChild(node,child=>scan(child,owner));
  }
  scan(source);
}
if(process.argv.includes('--locations'))console.log(JSON.stringify(inventory));
else{
  const group=(items,k)=>items.reduce((a,row)=>{a[row[k]]=(a[row[k]]??0)+1;return a;},{});
  const prose=inventory.filter(r=>r.kind==='return with prose');
  console.log(JSON.stringify({sites:group(inventory,'kind'),candidateFiles:Object.keys(group(prose,'name')).length,
    largest:Object.entries(group(prose,'name')).sort((a,b)=>b[1]-a[1]).slice(0,12),
    app:Object.entries(group(prose.filter(r=>r.name==='App.tsx'),'owner')).sort((a,b)=>b[1]-a[1]).slice(0,12)}));
}

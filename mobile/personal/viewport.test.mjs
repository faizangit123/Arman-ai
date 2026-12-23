import {test} from 'node:test';
import assert from 'node:assert/strict';
import {viewport,sheetGeometry,sourceColumns} from './viewport.ts';
test('source comparisons fit their own pane after rotation, split screen and font changes',()=>{
  for(const [width,scale,n] of [[290,1,1],[580,1,1],[584,1,2],[900,1.5,2],[900,2,1],[325,2,1],[NaN,1,1]]){
    assert.equal(sourceColumns(width,scale,2),n);
    assert.equal(sourceColumns(width,scale,1),1);
  }
});
import {dockLayout,stageSize} from './ivoryLogic.ts';

test('Android window and measured frame reconcile rotation, keyboard and compact panel',()=>{
  const portrait={width:412,height:892},landscape={width:892,height:412};
  assert.deepEqual(viewport(portrait,{width:0,height:0}),portrait);
  assert.deepEqual(viewport(landscape,portrait),landscape);
  assert.deepEqual(viewport(portrait,landscape),portrait);
  assert.deepEqual(viewport(portrait,{width:412,height:308}),{width:412,height:308});
  assert.deepEqual(viewport({width:1200,height:960},{width:330,height:720}),{width:330,height:720});
  assert.deepEqual(viewport({width:280,height:620},portrait),{width:280,height:620});
});

test('voice controls retain Android touch targets across narrow and large viewports',()=>{
  for(const width of [168,180,195,200,220,240,280,360,412,600,768,1280]){
    for(const font of [1,1.4,2]){
      const {compact,inset,body}=sheetGeometry(width,320,font);
      assert.ok(compact&&inset+body<=24);
      const {rail}=stageSize(width,320,font,true,true);
      assert.ok(rail<=width);
      for(const kind of ['home','result','compact']){
        const {dial,content,gutter,gap}=dockLayout(rail,kind);
        assert.ok(dial>=48);
        assert.ok(content+gutter*2<=rail);
        assert.ok(100+dial+2*gap+3<=content);
      }
    }
  }
});

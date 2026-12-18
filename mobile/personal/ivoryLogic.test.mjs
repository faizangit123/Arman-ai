import test from 'node:test';
import assert from 'node:assert/strict';
import {controlState,headerLayout,heroOffset,mediaKey,stageSize,voiceScene} from './ivoryLogic.ts';

test('Home and plain Listening share the measured body center with safe insets',()=>{
  for(const [w,h,expected] of [[360,640,311],[412,892,436.72],[432,960,470.68],[600,960,469.13]]){
    for(const inset of [0,24,48])for(const session of [false,true]){
      const {measures,size,short}=stageSize(w,h,1,session,false);
      const header=headerLayout(w,h,inset);
      assert.ok(header.bottom>=inset+header.barHeight);
      const dockHeight=measures.dial+(short?18:24);
      const viewport=measures.voiceY-dockHeight/2-(short?9:h*.028)-32-header.bottom;
      const y=heroOffset(measures.center,header.bottom,size,viewport);
      assert.ok(y>=0&&y+size<=viewport+.01);
      assert.ok(Math.abs(header.bottom+y+size*.516-expected)<1.2);
    }
  }
});
test('A constrained viewport drops excess space before scrolling the character',()=>{
  assert.equal(heroOffset(430,130,454,480),26);
  assert.equal(heroOffset(430,130,454,240),0);
  assert.equal(heroOffset(170,130,140,400),0);
});

for(const [w,h] of [[320,568],[360,640],[412,892],[432,960],[600,960],[892,412],[640,320],[1024,768],[1261,911],[915,412],[1280,720]]){
  test('Home and voice geometry '+w+' x '+h,()=>{
    for(const scale of [1,1.35,2])for(const session of [true,false])for(const card of [true,false]){
      const {rail,dock,size,short}=stageSize(w,h,scale,session,card);
      assert.ok(rail<=560 && rail<=w && size>=104);
      assert.ok(dock<=rail-24 && dock>=52*2+68);
      assert.ok(size>=0 && size<=610 && size*.68<=w);
      assert.ok(h-64-60-(short?96:131)-(session?0:Math.ceil(30*scale))>0);
      if(!card&&!session&&w===412)assert.ok(Math.abs(size*.46-210)<2);
    }
  });
}
test('Voice state follows confirmed input, output and task phases',()=>{
  for(const [a,b] of Object.entries({Idle:'Ready',Listening:'Listening',Speaking:'Speaking',Paused:'Paused',Working:'Thinking',Executing:'Executing',Complete:'Completed'}))assert.equal(voiceScene(a),b);
});
test('Output remains interruptible while processing',()=>{
  assert.deepEqual(controlState(true,true,false,true),{icon:'stop',label:'Stop speaking',disabled:false});
  assert.equal(controlState(true,false,false,true).disabled,true);
  assert.equal(controlState(true,false,true,false).icon,'resume');
  assert.equal(controlState(true,false,false,false).icon,'pause');
  assert.equal(controlState(false,false,false,false).label,'Speak to Arman');
});
test('Motion requires foreground, known preference and successful decode',()=>{
  for(const scene of ['Ready','Listening','Opening','Speaking','Thinking','Paused']){
    assert.equal(mediaKey(scene,true,false,false),scene);
    for(const args of [[false,false,false],[true,null,false],[true,true,false],[true,false,true]])assert.equal(mediaKey(scene,...args),'Still');
  }
});

// Compile Three.js mesh positions/face UVs + GSAP motion for Android's GL thread.
// No JS frame callbacks or graphics runtime in the APK. Run node motion.mjs after editing.
import {BoxGeometry, CylinderGeometry, Matrix4} from 'three';
import gsapPackage from 'gsap';
import {writeFileSync} from 'node:fs';
const {gsap}=gsapPackage;
const pose={camera:.67,wall:0,sweep:-1.4,mark:0,flash:0,open:1,check:0};
const timeline=gsap.timeline({paused:true,defaults:{ease:'power3.out'}})
  .to(pose,{camera:1,duration:1.32,ease:'power2.inOut'},0)
  .to(pose,{wall:1,duration:.52,ease:'sine.inOut'},0)
  .to(pose,{sweep:1.5,duration:1.28,ease:'power1.inOut'},.05)
  .to(pose,{mark:1,duration:.57,ease:'expo.out'},.25)
  .to(pose,{flash:1,duration:.18,ease:'power2.in'},.43)
  .to(pose,{flash:.08,duration:.68},.61)
  .to(pose,{wall:.12,duration:.52,ease:'sine.inOut'},.8)
  .to(pose,{open:0,duration:.86,ease:'power2.inOut'},0)
  .to(pose,{check:1,duration:.49,ease:'power2.out'},.11);
const keys=['camera','wall','sweep','mark','flash','open','check'];
const frames=Array.from({length:81},(_,i)=>{
  timeline.seek(i/60);
  return keys.map(k=>pose[k]);
});
function mesh(g){
  const flat=g.index?g.toNonIndexed():g;
  return Array.from({length:flat.attributes.position.count},(_,i)=>
    ['position','normal','uv'].flatMap(n=>{const a=flat.attributes[n];return [...a.array.slice(i*a.itemSize,(i+1)*a.itemSize)]}));
}
const hex=new CylinderGeometry(1,1,.27,6,1,false,Math.PI/6).applyMatrix4(new Matrix4().makeRotationX(Math.PI/2));
const table=(name,rows)=>'    val '+name+'=floatArrayOf(\n'+rows.map(row=>'        '+row.map(v=>+v.toFixed(4)+'f').join(',')).join(',\n')+'\n    )';
writeFileSync('android/app/src/main/java/ai/arman/personal/OpticsData.kt',
`// Generated from motion.mjs. Do not edit by hand.
package ai.arman.personal

internal object OpticsData {
${table('track',frames)}
${table('cube',mesh(new BoxGeometry(2,2,2)))}
${table('tile',mesh(hex))}
}
`);
gsap.ticker.sleep();

// The SafeAreaProvider frame is the area allocated to this React root.
// Android's reported window can include space outside a floating activity.
export type Bounds={width:number;height:number};
export function viewport(window:Bounds,frame:Bounds){
  const usable=(n:number)=>Number.isFinite(n)&&n>0;
  if(!usable(frame.width)||!usable(frame.height))return window;
  if(!usable(window.width)||!usable(window.height))return frame;
  // Preserve the last complete frame during rotation. Intersecting the old
  // portrait frame with a new landscape window produces an artificial square.
  if((frame.width-frame.height)*(window.width-window.height)<0&&
    (frame.width>window.width+1||frame.height>window.height+1))return window;
  return {width:Math.min(frame.width,window.width),height:Math.min(frame.height,window.height)};
}
// Use the actual card width inside the voice rail or floating surface.
// Preserve source order when a resize changes the number of columns.
export function sourceColumns(width:number,fontScale:number,items:number){
  const min=Math.ceil(286*Math.max(1,fontScale));
  return items>=2&&Number.isFinite(width)&&width>=2*min+12?2:1;
}
export function sheetGeometry(width:number,height:number,fontScale:number){
  const large=fontScale>1.35;
  const compact=width<350||height<430||large;
  const inset=width<300?6:compact?10:14;
  const body=width<300?10:compact?14:20;
  return {compact,inset,body,title:compact?19:24,wrapHeader:height<340||fontScale>1.65};
}

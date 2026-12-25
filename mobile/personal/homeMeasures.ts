/** B01-A through D measured in full-window dp. The full-height anchor includes
 * system insets. Keep the 3D camera square so the silhouette never stretches. */
export function homeMeasures(width:number,height:number) {
  const ratio=height/Math.max(1,width);
  const clamp=(x:number)=>Math.max(0,Math.min(1,x));
  const tall=clamp((ratio-1.778)/.387);
  const tablet=clamp((width-432)/168);
  const landscape=width>height;
  const nominal=width*(.973+.129*tall);
  const size=landscape?Math.min(520,height*.648):Math.min(nominal,510);
  const cy=landscape?.451:.486+.004*tall+.003*tablet;
  const dock=landscape?.86:.89+.008*tall+.004*tablet;
  // B01 scales the orange disk with the art, while the halo and
  // the side targets retain their own touch dimensions.
  const dial=Math.max(48,Math.min(72,Math.round(size*.151)));
  return {size:Math.round(size),center:height*cy-size*.016,voiceY:height*dock,
    dial,headerY:height*(landscape?.128:.123-.012*tall-.006*tablet)};
}

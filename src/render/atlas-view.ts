/** Fit actual landmark centers, including the space their labels need below
 * them. The unoccupied corners of staggered rows should not shrink the map. */
export function mapScale(points: readonly { x:number; z:number }[], yaw:number, elevation:number,
  width:number, height:number, tagWidth:number, tagHeight:number) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  let across = 0, down = 0;
  for (const {x,z} of points) {
    across = Math.max(across,Math.abs(x*c-z*s));
    down = Math.max(down,Math.abs(x*s+z*c));
  }
  const clearance = 1.56 + .11*Math.cos(elevation);
  const side = Math.min(width*.15,tagWidth/2+8);
  return Math.min(
    width/(2*across+5.65),
    (width/2-side)/Math.max(.1,across),
    (height/2-tagHeight/2-4)/(down*Math.sin(elevation)+clearance),
    height/(2*down*Math.sin(elevation)+4.25*Math.sin(elevation)+2.7*Math.cos(elevation)),
  );
}

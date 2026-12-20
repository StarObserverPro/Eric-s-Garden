import { describe, expect, it } from "vitest";
import { mapScale } from "../src/render/atlas-view";

describe("overview camera", () => {
  for (const [w,h] of [[320,568],[390,844],[568,320],[712,320],[844,390],[1024,768],[1363,936],[1440,900]] as const) {
    it(`reserves the toolbar for every bearing at ${w}×${h}`, () => {
      const portrait=w<h*1.02;
      const wide=w>=540 && w>=h*1.56 && h<=560;
      const gap=portrait ? 5.72 : wide ? Math.min(6.9,Math.max(5.8,w/h*2.88)) : Math.min(7.25,Math.max(5.7,w/h*4.15));
      const stride=portrait ? Math.max(6,Math.min(8.8,h/w*4)) : wide ? Math.max(6.6,Math.min(8.4,h/w*15.5)) : 6.35;
      const counts=portrait ? [2,3,3,2] : wide ? [5,5] : [3,4,3];
      const points=counts.flatMap((n,row)=>Array.from({length:n},(_,i)=>({
        x:(i-(n-1)/2)*gap*(n===Math.max(...counts) ? 1 : 1.11),
        z:(row-(counts.length-1)/2)*stride
      })));
      const room=h-Math.min(96,Math.max(46,h*.093))-Math.min(80,Math.max(46,h*.087));
      const tagHeight=Math.max(34,Math.min(52,h*.06));
      let margin=Infinity;
      for(let i=0;i<160;i++) {
        const a=i*Math.PI/80;
        for(const e of [38,46,53,72].map(n=>n*Math.PI/180)) {
          const scale=mapScale(points,a,e,w,room,160,tagHeight);
          for(const {x,z} of points) {
            const y=((x*Math.sin(a)+z*Math.cos(a))*Math.sin(e)+.11*Math.cos(e)+1.56)*scale;
            const side=(x*Math.cos(a)-z*Math.sin(a))*scale;
            margin=Math.min(margin,room/2-y-tagHeight/2,w/2-Math.abs(side)-24);
          }
        }
      }
      expect(margin).toBeGreaterThan(3.99);
    });
  }
});

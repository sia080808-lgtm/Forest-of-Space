'use strict';
// Synthetic developed save for repeatable visual checks on 1.3.168. Input is
// the fully unlocked QA seed. No screenshots or render-time overlays needed.
module.exports = (F,src) => {
 const s=F.clone(src), D=F.BambooDecor;
 s.environment.tutorialDone=true;
 s.sunlight.balance=1600;
 // A real crossing gives the relocated rock shelter a route to the spring.
 F.placeStreamCrossing(s,{x:1.58,y:2.43});
 F.purchaseShelter(s,'shelter-1','move',{x:2.25,y:2.79});
 F.purchaseShelter(s,'shelter-1','flip');
 function place(id,x,y,purchase=true,flip=false) {
  F.layout(s,{[id]:{x,y,flip}},{purchase});
 }
 // Preserve existing trees, ruins and benches. Keep mature zelkova #3
 // behind the original stairs, within the legal planting area.
 place('zelkova-2',.52,2.626,false);
 place('zelkova-3',2.347,4.29,false,true);
 place('zelkova-4',.465,-.49,false);
 place('willow-1',2.2,.004,false);
 place('zelkova-5',1.26,2.737);
 place('zelkova-6',.015,2.4);
 place('zelkova-7',-.046,2.78);
 place('zelkova-8',.77,1.84);
 for(let i=0;i<2700;i++) F.Trees.grow(s);
 place('meadow-decor-thatch-shelter-1',2.326,3.865);
 place('meadow-decor-stone-bench-1',2.416,3.67);
 place('meadow-decor-wood-platform-1',.971,4.518);
 place('meadow-decor-cairn-1',1.39,4.002);
 place('meadow-decor-cairn-2',2.79,4.397);
 place('meadow-decor-cairn-3',.92,3.801);
 place('meadow-decor-slate-1',-.031,3.304);
 place('bamboo-decor-log-seat-1',1.32,-1.27);
 place('bamboo-decor-platform-1',1.945,-2.33);
 place('bamboo-decor-moss-stone-1',1.05,-.87);
 // Snap each path segment using the game's own module ports.
 function path(type,x,y,turn,edge,segments) {
  const start={id:D.nextId(s,type,new Set()),x,y,turn,flip:false};
  const points=[start];
  let end=D.shape(start).ports[edge];
  for(const [type,x,y] of segments) {
   const id=D.nextId(s,type,new Set(points.map(p=>p.id)));
   const next=D.extensions(id,end,{x,y})[0];
   points.push(next.p);
   end=next.end;
  }
  F.placeModules(s,points);
 }
 path(D.GRAVEL,1.54,3.87,2,0,[
  [D.GRAVEL+'-bend',1.85,3.6],[D.GRAVEL+'-bend',2.14,3.4],[D.GRAVEL,2.14,3.22]
 ]);
 path(D.BEND,1.208,-.885,1,1,[
  [D.BEND,1.86,-.885],[D.BEND,2.07,-1.08],[D.ROAD,2.07,-1.32]
 ]);
 path(D.BEND,1.64,-2.32,0,1,[]);
 // Model recent rain in the basin ledger without advancing occupants.
 const exposure=F.Weather.patchRain({exposure:.30},1);
 for(let i=0;i<22;i++) F.MeadowPuddles.step(s,.9,F.World.streamIce(s),F.Weather.rainCover,exposure);
 // A greeted visitor by the eaves matches the reference and avoids intro overlays.
 F.Recruitment.arrive(s,"bonbon",F.personality,F.event,{point:{x:1.275,y:-.94}});
 F.Recruitment.open(s);
 F.Recruitment.greet(s);
 F.valid(s);
 return s;
};

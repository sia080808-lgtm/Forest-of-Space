const test=require('node:test'),a=require('node:assert/strict');
const web=__dirname+'/../../app/src/main/assets/web/';
const F=require(web+'engine'),A=require(web+'admin'),R=require(web+'recruitment');
// 만남 조건 점검(1.3.270): 보러 온 친구가 그 곁에 멈춰 서면 발견으로 센다.
// 전에는 코로나는 볕을 쬐는 순간만, 엘레판은 쉬는 자세만 인정해 하루 넘게 걸리곤 했다.
function garden(){
 const s=F.firstGarden(0,{discovery:true});s.started=true;s.sunlight.balance=9000;
 for(const id of F.World.ADMIN_AREAS)A.run(F,s,'area',id,true);
 for(const sp of ['bonbon','dico','madi'])A.run(F,s,'welcome',sp);
 return s;
}
function stand(s,z){
 const p=s.individuals[0];
 for(const q of s.individuals){q.motion={...q.motion,tick:s.worldTick,distance:.02,kind:'walk'};}
 p.x=z.x;p.y=z.y+.02;p.motion={...p.motion,tick:s.worldTick,distance:0,kind:'idle',photosynthesizing:false};
 delete p.mounted;
 R.observeCombinations(s,F.event);
}
test('a friend who stops by the sun rock at night still finds the leaf rustle',()=>{
 const s=garden();
 F.layout(s,{rock:{x:.35,y:1.45}},{purchase:true});
 const L=require(web+'litter'),leaf={x:.55,y:1.44};L.land(s,L.sectorOf(leaf),leaf);
 const row=R.pairs(s,'jureong')[0];a.ok(row,'a leaf lies by the rock');
 delete s.firstDay.trail.discovery.found?.jureong;
 stand(s,row.site);
 a.equal(s.firstDay.trail.discovery.found.jureong,row.key);
});
test('a friend who stops under the leaf canopy finds it without lying down',()=>{
 const s=garden();
 F.layout(s,{'bamboo-decor-leaf-canopy-1':{x:1.6,y:-2}},{purchase:true});
 const row=R.pairs(s,'neolbi')[0];a.ok(row,'the canopy pairs with the water catch');
 delete s.firstDay.trail.discovery.found?.neolbi;
 stand(s,row.site);
 a.equal(s.firstDay.trail.discovery.found.neolbi,row.key);
});
test('a friend at home is offered a walk to the far leaf canopy',()=>{
 const s=garden();
 F.layout(s,{'bamboo-decor-leaf-canopy-1':{x:1.6,y:-2}},{purchase:true});
 const d=s.firstDay.trail.discovery;d.found??={};d.found.duri=R.pairs(s,'duri')[0]?.key;delete d.walkAt;
 const p=s.individuals[0];p.x=.5;p.y=.6;
 const walk=R.discoveryWalk(s,p);
 a.equal(walk?.discovery,'bamboo-decor-leaf-canopy-1');
});

'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine'),S=F.Space;

function crossing(path,y){
 const a=path.findIndex((q,i)=>i>0&&(q.y<y)!==(path[i-1].y<y));
 assert.ok(a>0,'must cross the object depth line');
 const l=path[a-1],r=path[a];
 return l.x+(r.x-l.x)*(y-l.y)/(r.y-l.y);
}
test('walking in either direction clears the full width of a crevice, including mirrored copies',()=>{
 for(const flip of [false,true])for(const species of ['ridley','superbum']){
  const s=F.create(0,5),p=s.individuals[0],c=F.Objects.patch(s,'crevice');
  Object.assign(p,{species,xp:120,visualStage:3});
  Object.assign(c,{flip,id:flip?'crevice-2':'crevice'});
  const cx=c.x+(flip?-.003:.003);
  for(const side of [-1,1]){
   const x=cx+side*(.104+S.shoulder(p)-.003);
   const back={x,y:c.y-.09},front={x,y:c.y+.06};
   for(const [a,b] of [[back,front],[front,back]]){
    assert.equal(S.segment(s,a,b,p.id),false);
    const path=S.route(s,a,b,p.id);
    assert.ok(path);
    const gap=side*(crossing([a,...path],c.y)-cx);
    assert.ok(gap>=.104+S.shoulder(p)-1e-9&&gap<.104+S.shoulder(p)+.08);
   }
  }
 }
});
test('live steps replace unsafe pre-upgrade routes even during a replan cooldown',()=>{
 const s=F.create(0,5),p=s.individuals[0],c=F.Objects.patch(s,'crevice');
 Object.assign(p,{x:c.x+.136,y:c.y-.092,xp:120,visualStage:3});
 const target={x:p.x,y:c.y+.068};
 p.walkPlan={tx:target.x,ty:target.y,pts:[target],layout:s.layoutRevision,at:s.worldTick};
 const path=[{x:p.x,y:p.y}];
 for(let i=0;i<20;i++,s.worldTick++){
  const m=S.travel(s,p,target,8);
  assert.ok(m.distance>0);
  path.push(...m.path.slice(1));
  if(m.arrived)break;
 }
 assert.ok(S.distance(p,target)<1e-8);
 assert.ok(crossing(path,c.y)-c.x>=.107+S.shoulder(p)-1e-9);
});

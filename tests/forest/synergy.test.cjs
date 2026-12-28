const {test}=require('node:test'),a=require('node:assert/strict'),path=require('node:path');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine'),A=require(web+'/admin'),S=F.Synergy,O=F.Objects,D=F.BambooDecor;
function forest(){
 const s=F.create(0,341);s.started=true;s.environment.tutorialDone=true;s.sunlight.balance=400;
 for(const id of ['lakeshore','south','creek','meadow','lower'])A.run(F,s,'area',id,true);
 return s;
}
const noon=s=>{while(!F.Environment.calendar(s)||!require(web+'/vitals').isDay(s))s.worldTick++;s.weather.kind='sun';};
test('a spring in shade dries one step slower on a sunny day, and only then',()=>{
 const s=forest();noon(s);
 const z=O.springs(s)[0],shade=s.patches.find(p=>p.id==='shade');
 const far={...z,x:shade.x+.6,y:shade.y},near={...z,x:shade.x+.05,y:shade.y};
 a.equal(S.springEvaporation(s,far),1);a.equal(S.springEvaporation(s,near),1-S.STEP);
 s.weather.kind='cloud';a.equal(S.springEvaporation(s,near),1);
 s.weather.kind='sun';
 Object.assign(s.spring,{x:near.x,y:near.y});
 const row=S.list(s).find(r=>r.kind==='shade-water');
 a.ok(row&&row.active&&row.amount===S.STEP);
 const before=JSON.stringify(s);S.list(s);a.equal(JSON.stringify(s),before);
});
test('a rain basin under a leaf canopy or beside a laid broad leaf collects one step more rain, never both',()=>{
 const s=forest();
 const at=D.candidates(s,null,D.BASIN).find(p=>{try{F.validateLayout({...s},{[D.BASIN+'-1']:p});return true;}catch{return false;}})??D.candidates(s,null,D.BASIN)[0];
 D.state(s,'lower').unlocked[D.BASIN]=true;
 D.state(s,'lower').items.push({id:D.BASIN+'-1',x:at.x,y:at.y,flip:false});
 const basin=D.basin(s,D.BASIN+'-1');
 a.equal(S.basinRain(s,basin),1);a.equal(S.list(s).some(r=>r.kind==='leaf-drip'),false);
 const leaf=F.FieldCraft.add(s,'broad-leaf',{x:at.x+.05,y:at.y});
 a.equal(S.basinRain(s,basin),1+S.STEP);
 D.state(s,'lower').items.push({id:'bamboo-decor-leaf-canopy-1',x:at.x-.1,y:at.y,flip:false});
 a.equal(S.basinRain(s,basin),1+S.STEP);
 const rows=S.list(s).filter(r=>r.kind==='leaf-drip');
 a.equal(rows.length,1);a.equal(rows[0].with,'bamboo-decor-leaf-canopy-1');a.equal(rows[0].active,false);
 a.equal(F.FieldCraft.find(s,leaf.id).type,'broad-leaf');
 const plain=F.clone(s);plain.world.bambooDecor.items=plain.world.bambooDecor.items.filter(p=>p.id===D.BASIN+'-1');plain.world.naturals.items=[];
 D.collectRain(s,10);D.collectRain(plain,10);
 a.ok(Math.abs(D.basin(s,D.BASIN+'-1').water/D.basin(plain,D.BASIN+'-1').water-(1+S.STEP))<1e-9);
});
test('the wall-and-thatch wind lee is only reported, not added again',()=>{
 const s=forest();
 for(const r of S.list(s).filter(r=>r.kind==='wind-lee'))a.equal(r.existing,true);
 a.equal(S.list(s).filter(r=>r.kind==='wind-lee').length,0);
});

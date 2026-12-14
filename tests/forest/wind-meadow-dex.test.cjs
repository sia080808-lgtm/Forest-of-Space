const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const G=require('../../app/src/main/assets/web/observation-guide');
const Gobi=require('../../app/src/main/assets/web/meadow-gobi');
const Life=require('../../app/src/main/assets/web/wind-meadow-life');
const Ruins=require('../../app/src/main/assets/web/fortress-ruins');

const WIND=['wind-gobi','wind-bunting','wind-lizard'];
const openMeadow=seed=>{
 const s=F.create(seed,5);s.started=true;
 for(const id of F.World.ADMIN_AREAS.slice(0,-1))A.run(F,s,'area',id,true);
 return s;
};
const seeAll=s=>{
 const home=Gobi.HOMES[0];
 F.step(s,{visible:true,neighborSightings:WIND,journalSightings:[
  ['wind-gobi',{x:home.x,y:home.y}],['wind-bunting',{x:1.58,y:3.90}],['wind-lizard',{x:1.05,y:4.19}]]});
};

test('the wind meadow is a region of its own, and the editable bounds do not move',()=>{
 const W=F.World,s=openMeadow(31);
 a.equal(W.REGION_NAMES.meadow,'바람들판');
 a.equal(W.regionAt(s,Gobi.HOMES[0]),'meadow');
 a.equal(W.regionAt(s,{x:1.58,y:4.18}),'meadow','고성 아치');
 a.equal(W.regionAt(s,{x:1.58,y:2.80}),'south','시냇가는 그대로 남쪽 숲이다');
 a.equal(W.regionAt(s,{x:1.58,y:5.50}),undefined,'들판 아래는 아직 지역이 아니다');
 a.equal(W.bounds(s).y1,W.SOUTH_STREAM.end,'걷기·배치·저장 검증이 쓰는 bounds는 건드리지 않는다');
 const locked=F.create(31,5);locked.started=true;
 a.equal(W.regionAt(locked,Gobi.HOMES[0]),undefined,'잠겨 있으면 지역이 아니다');
});

test('three wind meadow neighbours reach the dex and survive a save round trip',()=>{
 const s=openMeadow(32);
 seeAll(s);
 for(const id of WIND)a.ok(s.discoveries[id],id+' 첫 발견');
 a.deepEqual(Object.keys(s.world.neighborObservations.meadow).sort(),[...WIND].sort());
 F.valid(s);
 const row=s.world.neighborObservations.meadow['wind-gobi'];
 a.deepEqual(row.point,{x:Gobi.HOMES[0].x,y:Gobi.HOMES[0].y});
 a.ok(row.season&&row.phase&&row.weather,'언제 봤는지도 함께 적는다');
 const again=F.migrate(JSON.parse(JSON.stringify(s)));
 a.deepEqual(Object.keys(again.world.neighborObservations.meadow).sort(),[...WIND].sort());
});

test('a locked wind meadow records nothing and says how to open it',()=>{
 const s=F.create(33,5);s.started=true;
 seeAll(s);
 a.deepEqual(Object.keys(s.discoveries).filter(id=>id.startsWith('wind-')),[]);
 a.equal(s.world.neighborObservations?.meadow,undefined);
 F.valid(s);
 const guide=G.guide(s,F,'wind-gobi','meadow',G.live(s,F,{}));
 a.match(guide.text,/바람들판이 열리면/);
 a.equal(guide.point,undefined,'갈 수 없는 자리는 가리키지 않는다');
});

test('the dex finds a duffy that is out of the soil, and waits for one that is buried',()=>{
 const s=openMeadow(34);
 F.step(s,{visible:true});
 const actors=s.world.meadowGobi?.actors??[];
 a.ok(actors.length,'더피가 억새밭에 산다');
 for(const actor of actors)Object.assign(actor,{mode:'roam',since:s.worldTick-5,from:undefined});
 a.ok(Gobi.poses(s,s.worldTick+.5,false).every(g=>g.depth<Gobi.VISIBLE_DEPTH));
 a.ok(G.live(s,F,{}).has('wind-gobi'),'몸이 보이면 지금 보러 갈 수 있다');
 for(const actor of actors)Object.assign(actor,{mode:'down',since:s.worldTick-5});
 a.ok(Gobi.poses(s,s.worldTick+.5,false).every(g=>g.depth>=Gobi.VISIBLE_DEPTH));
 a.equal(G.live(s,F,{}).has('wind-gobi'),false,'흙에 다 묻히면 잎 끝만 남는다');
 a.match(G.guide(s,F,'wind-gobi','meadow',G.live(s,F,{})).text,/흙 속에 들어가 있어요/);
});

test('the lizard guide points at a real stone, and changes when every ruin is stored',()=>{
 const s=openMeadow(35);
 const sight=G.live(s,F,{});
 const sites=Life.lizardSites(s);
 a.ok(sites.length);
 const onStone=G.guide(s,F,'wind-lizard','meadow',sight);
 a.deepEqual(onStone.point,{x:sites[0].bask.x,y:sites[0].bask.y});
 a.equal(onStone.action,'주로 나타나는 자리 보기');
 F.storeMeadowRuin(s,'wind-meadow-ruin');
 for(const host of Ruins.placed(s))F.storeFortressRuin(s,host.id);
 a.equal(Life.lizardSites(s).length,0);
 const bare=G.guide(s,F,'wind-lizard','meadow',G.live(s,F,{}));
 a.match(bare.text,/고성 아치나 성벽, 계단이 들판에 있어야/);
 a.equal(bare.point,undefined);
 F.valid(s);
});

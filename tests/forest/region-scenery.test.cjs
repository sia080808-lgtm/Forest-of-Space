const {test}=require('node:test');
const a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const S=require('../../app/src/main/assets/web/region-scenery');
const Creek=require('../../app/src/main/assets/web/creek-neighbors');

const openAll=seed=>{
 const s=F.create(seed,4);s.started=true;
 for(const id of F.World.ADMIN_AREAS.slice(0,-1))A.run(F,s,'area',id,true);
 return s;
};

test('every region scenery entry has a name, a picture and a short note',()=>{
 const seen=new Set();
 for(const [region,ids] of Object.entries(S.REGIONS)){
  // 시냇가는 regionAt이 남쪽 숲으로 보는 띠라 지역 이름표가 따로 없고, 관찰 기록도 시냇가 기록을 쓴다.
  a.ok(region==='creek'||Object.hasOwn(F.World.REGION_NAMES,region),region);
  for(const entry of S.list(region)){
   a.ok(entry.name&&entry.art&&entry.note,entry.id);
   a.ok(entry.note.length<=40,entry.id+' 설명은 한 줄이다');
   a.ok(!seen.has(entry.id),entry.id+' 중복');
   seen.add(entry.id);
   a.ok(ids.includes(entry.id));
  }
 }
 // 시냇가 네 가지는 예전 도감 항목을 그대로 쓴다(저장된 발견 기록을 잃지 않는다).
 for(const id of S.REGIONS.creek)a.equal(S.CATALOG[id].name,Creek.CATALOG[id].name);
 a.ok(!S.OWN_IDS.some(id=>id.startsWith('creek-')));
});

test('scenery reaches the dex and the region journal, and survives a save round trip',()=>{
 const s=openAll(61);
 const points={'forest-ferns':{x:.18,y:-.13},'wind-arch':{x:1.58,y:4.18},'south-stone-shelf':{x:2.63,y:1.38}};
 F.step(s,{visible:true,neighborSightings:new Set(Object.keys(points)),
  journalSightings:Object.entries(points).map(([id,point])=>[id,point])});
 for(const id of Object.keys(points))a.ok(s.discoveries[id],id);
 a.ok(s.world.neighborObservations.forest['forest-ferns']);
 a.ok(s.world.neighborObservations.meadow['wind-arch']);
 a.ok(s.world.neighborObservations.south['south-stone-shelf']);
 F.valid(s);
 const again=F.migrate(JSON.parse(JSON.stringify(s)));
 a.ok(again.world.neighborObservations.meadow['wind-arch']);
});

test('a locked region records none of its scenery',()=>{
 const s=F.create(62,4);s.started=true;
 F.step(s,{visible:true,neighborSightings:new Set(['lakeshore-lily','wind-silvergrass','south-rock-shelter']),
  journalSightings:[['lakeshore-lily',{x:2.2,y:.5}],['wind-silvergrass',{x:1.58,y:3.9}]]});
 for(const id of ['lakeshore-lily','wind-silvergrass','south-rock-shelter'])a.equal(s.discoveries[id],undefined,id);
 a.equal(s.world.neighborObservations,undefined);
 F.valid(s);
});

test('a clock that runs backwards keeps the earlier sighting as the first one',()=>{
 const s=openAll(63);
 const point={x:.18,y:-.13};
 s.worldTick=900;
 F.step(s,{visible:true,journalSightings:[['forest-ferns',point]]});
 const late=s.world.neighborObservations.forest['forest-ferns'].tick;
 s.worldTick=120; // 관리자 시계 되돌리기
 F.step(s,{visible:true,journalSightings:[['forest-ferns',point]]});
 const row=s.world.neighborObservations.forest['forest-ferns'];
 a.ok(row.first.tick<=row.tick,'첫 관찰이 마지막 관찰보다 늦을 수 없다');
 a.ok(row.first.tick<late);
 F.valid(s);
});

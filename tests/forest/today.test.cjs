const {test}=require('node:test'),a=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const Today=require('../../app/src/main/assets/web/today');
const Warm=require('../../app/src/main/assets/web/warm-stone');
const Skills=require('../../app/src/main/assets/web/skills');

test('show a shared warm stone only while both friends are actually sitting there',()=>{
 const s=F.create(0,2),ridley=s.individuals[0];
 const madi=F.Recruitment.arrive(s,'madi',F.personality).pet;
 madi.active=true;s.individuals.push(madi);
 s.worldTick=11000;
 Skills.init(s);
 const stone=Warm.place(s,madi,{x:.53,y:.71},24,75,1);
 for(const [seat,p] of [madi,ridley].entries()){
  const x=stone.x+(seat?1:-1)*Warm.RULE.seatGap,y=stone.y+.006;
  Object.assign(p,{x,y,warmVisit:{stone:stone.id,seat,x,y,layout:s.layoutRevision,deadline:s.worldTick,stalled:0,until:s.worldTick+10}});
 }
 a.match(Today.collect(s).now.text,/마디와 리들리가 온돌/);
 a.deepEqual(Today.collect(s).now.target.point,{x:stone.x,y:stone.y});
 delete ridley.warmVisit.until;
 a.equal(Today.collect(s).now,null);
});

test('today keeps up to three recent stories, with usable targets and legacy swim results',()=>{
 const s=F.create(0,2),p=s.individuals[0];
 F.World.openLake(s);
 s.worldTick=1199;F.event(s,'skill','어제 쓰던 스킬',{individual:p.id});
 s.worldTick=1290;F.event(s,'discovery','작은 이웃, 돌돌이를 만났어요.',{discovery:'neighbor'});
 F.event(s,'world','물가에 반딧불이 떠올랐어요.',{viewPoint:{x:1.51,y:.56}});
 F.event(s,'discovery','여름밤 물가의 반딧불을 보았어요.',{discovery:'lake-fireflies'});
 s.worldTick=1450;F.event(s,'swim','마리아가 친구를 물가로 이끌었어요.',{individual:p.id});
 F.event(s,'swim','마리아와 친구가 수영을 마치고 돌아왔어요.',{individual:p.id});
 F.event(s,'drink','리들리가 물을 마셨어요.',{individual:p.id});
 s.worldTick=1480;
 const past=Today.collect(s).history;
 a.deepEqual(past.map(x=>x.label),['조금 전','오늘 아침','오늘 아침']);
 a.match(past[0].text,/수영을 마치고/);
 a.deepEqual(past[0].target,{individual:p.id});
 a.deepEqual(past[1].target,{point:{x:F.World.LAKE.cx-F.World.LAKE.ru,y:F.World.LAKE.cy}});
 a.ok(past[2].target.point);
 s.worldTick=2400;
 a.deepEqual(Today.collect(s).history,[]);
});

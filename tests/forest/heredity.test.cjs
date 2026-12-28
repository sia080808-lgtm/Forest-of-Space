'use strict';
// SRS v2.40 새싹·수용력·취향·독립·모색 유전 (HD-AC01~17 가운데 엔진으로 볼 수 있는 것)
const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs'),path=require('node:path');
const web=path.join(__dirname,'../../app/src/main/assets/web');
const F=require(web+'/engine.js'),T=require(web+'/traits.js'),H=require(web+'/heredity.js'),O=require(web+'/objects.js');
const R=F.Recruitment;

const start=(seed=18)=>{const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;return s;};
// 호수와 남쪽 숲이 열린 맑은 낮. 남쪽 숲에 산벚나무 한 그루를 심는다(사람이 하는 일은 이것뿐이다).
function grove(seed=18){
 const s=start(seed);
 F.World.openLake(s);s.worldTick=7199;F.step(s);F.Shelter.discoverSouth(s);s.worldTick=7400;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});s.environment.windTarget=8;
 F.layout(s,{'cherry-1':{x:1.65,y:1.58}});
 const p=s.individuals[0];
 Object.assign(p,{x:1.51,y:1.67,visualStage:2,xp:45,B:50,nutrition:50,energy:70,action:'wander',nextObjectChoice:0});
 return {s,p,tree:'cherry-1'};
}
const friend=(s,p,id,extra={})=>{const q={...F.clone(p),id,name:id,perchTree:undefined,stroll:undefined,sporeSac:undefined,sporeSeconds:undefined,objectTask:undefined,...extra};
 for(const k of Object.keys(q))if(q[k]===undefined)delete q[k];
 s.individuals.push(q);return q;};
// 포자가 다 여문 순간까지 만든 뒤 한 틱 돌린다.
function ripen(s,p,mate){
 p.sporeSac=mate.id;F.step(s);
 assert.equal(p.perchTree,'cherry-1','스스로 착생한다');
 p.sporeSeconds=R.SPORE_SECONDS;
 const before=new Set(s.individuals.map(q=>q.id));
 F.step(s);
 return s.individuals.find(q=>!before.has(q.id));
}

test('HD-AC03·04 여문 포자는 나무 밑동의 새싹이 되고, 두 게임일 뒤 대기 목록 없이 식구가 된다',()=>{
 const {s,p}=grove(),mate=friend(s,p,'mate',{active:false});
 const kid=ripen(s,p,mate);
 assert.ok(kid,'아이가 생겼다');
 assert.equal(kid.active,false);
 assert.deepEqual(Object.keys(kid.sprout).sort(),['at','tree']);
 assert.equal(kid.sprout.tree,'cherry-1');
 assert.equal(R.isSprout(kid),true);
 assert.equal(s.events.some(e=>e.type==='sprout'&&e.individual===kid.id&&e.viewPoint),true,'오늘의 숲이 밑동을 가리킬 수 있다');
 assert.equal(s.events.some(e=>e.type==='welcome'&&e.individual===kid.id),false,'아직 맞이하지 않았다');
 F.valid(s);F.valid(F.migrate(F.clone(s)));
 assert.throws(()=>F.roster(s,kid.id,true),/스스로 걸어 나와요/,'사람이 먼저 들이지 않는다');
 assert.throws(()=>F.storeObject(s,'cherry-1'),/새싹/,'새싹이 있는 나무는 보관하지 않는다');
 // 새싹은 물·먹이·쉼 자리를 쓰지 않는다: 자라는 동안 몸의 수치가 그대로다.
 const body=JSON.stringify([kid.B,kid.Q,kid.nutrition,kid.energy,kid.xp]);
 for(let i=0;i<200;i++)F.step(s);
 assert.equal(JSON.stringify([kid.B,kid.Q,kid.nutrition,kid.energy,kid.xp]),body);
 assert.equal(kid.objectTask,undefined);assert.equal(kid.stroll,undefined);
 assert.ok(R.sproutLeft(s,kid)>0&&R.sproutLeft(s,kid)<R.SPROUT_TICKS);
 // 기한이 지나면 스스로 걸어 나온다.
 kid.sprout.at=s.worldTick-R.SPROUT_TICKS+1;
 F.step(s);
 assert.equal(kid.active,true);assert.equal(kid.sprout,undefined);
 const welcome=s.events.find(e=>e.type==='welcome'&&e.individual===kid.id);
 assert.ok(welcome?.sprouted,'이름 카드를 띄울 신호가 있다');
 assert.ok(Math.hypot(kid.x-1.65,kid.y-1.58)<.35,'밑동 곁에 선다');
 F.valid(s);
 F.storeObject(F.clone(s),'cherry-1');   // 걸어 나온 뒤에는 보관할 수 있다
});

test('HD-AC06 직접 맞이하기를 켜면 예전처럼 대기 목록으로 들어오고, HD-AC02 대기 중인 2세는 그대로 맞이한다',()=>{
 const {s,p}=grove(),mate=friend(s,p,'mate',{active:false});
 s.settings.adoptByHand=true;F.valid(s);
 const kid=ripen(s,p,mate);
 assert.equal(kid.sprout,undefined);assert.equal(kid.active,false);
 assert.equal(s.events.some(e=>e.type==='welcome'&&e.individual===kid.id),true);
 F.roster(s,kid.id,true);assert.equal(kid.active,true);F.valid(s);
 // 예전 저장의 대기 2세: 새싹 기록이 없으므로 목록에 그대로 있고 들일 수 있다.
 const old=start(5),parent=old.individuals[0];
 old.individuals.push({...F.clone(parent),id:'spore-1',parentId:parent.id,generation:2,active:false,coat:undefined});
 delete old.individuals[1].coat;
 const back=F.migrate(F.clone(old)),waiting=back.individuals[1];
 assert.equal(waiting.active,false);assert.equal(waiting.sprout,undefined);
 F.roster(back,waiting.id,true);assert.equal(waiting.active,true);F.valid(back);
 const bad=F.clone(s);bad.settings.adoptByHand='yes';assert.throws(()=>F.valid(bad),/설정/);
});

test('HD-AC05 땅에 자리가 없으면 포자낭이 맺히지 않고, 자리가 나면 다음 만남에 맺힌다',()=>{
 const {s,p}=grove();
 p.homeArea='forest';                        // 이끼숲에 사는 두 친구가 남쪽 숲 나무에서 만난다
 const mate=friend(s,p,'mate',{x:1.55,y:1.70});
 const f=O.family(s);
 assert.deepEqual(Object.keys(f.areas).sort(),['forest','lakeshore','south']);
 assert.equal(f.areas.forest.seats,6,'기본 배치의 이끼숲');
 assert.equal(f.areas.lakeshore.seats,5,'호수는 물자리 둘로 센다');
 assert.equal(f.areas.south.seats,2,'물자리 없이 쉼터 하나뿐인 땅');
 assert.equal(O.sporeArea(s,p),'south','포자가 여물 나무가 선 땅');
 // 남쪽 숲의 두 자리를 이미 누가 차지했다.
 const settler=friend(s,p,'settler',{x:1.45,y:1.75,homeArea:'south'});
 friend(s,p,'settler-2',{x:1.40,y:1.80,homeArea:'south'});
 const award=()=>O.awardAffinity(s,p,mate);
 for(let i=0;i<14;i++){s.worldTick+=1300;award();}   // 하루에 한 점씩, 가득 찬 뒤에도 몇 번 더 만난다
 assert.equal(R.hasSporeSac(p)||R.hasSporeSac(mate),false,'자리가 없어 맺히지 않는다');
 assert.equal(O.affinity(s,p,mate),O.AFFINITY.close,'친밀도는 가득 찬 채 기다린다');
 // 자리가 난다: 그 친구가 이끼숲으로 집을 옮겼다.
 settler.homeArea='forest';
 s.worldTick+=1300;award();
 assert.equal(R.hasSporeSac(p)||R.hasSporeSac(mate),true,'다음 만남에 맺힌다');
 F.valid(s);
 // 숲 전체 상한: 자리가 넉넉한 땅이어도 숲이 가득하면 맺히지 않는다.
 const g=grove(),q=g.p;
 assert.equal(O.sporeRoom(g.s,q),true);
 for(let i=0;i<O.family(g.s).total.seats;i++)friend(g.s,q,'crowd-'+i,{homeArea:'forest'});
 assert.equal(O.sporeRoom(g.s,q),false);
 // 여물고 있는 포자와 새싹도 자리를 차지한다.
 const h=grove(),r=h.p,other=friend(h.s,r,'other',{active:false});
 r.sporeSac=other.id;
 assert.equal(O.family(h.s).areas.south.coming,1);
 friend(h.s,r,'sprout-1',{active:false,parentId:r.id,generation:2,sprout:{at:h.s.worldTick,tree:'cherry-1'},bornAt:{area:'south'},x:1.65,y:1.58});
 assert.equal(O.family(h.s).areas.south.coming,2);
 assert.equal(O.sporeRoom(h.s,friend(h.s,r,'second',{homeArea:'forest'})),false);
});

test('HD-AC07·08 취향은 부모와 두 항목만 한 칸씩 다르고 합계가 같으며, 생존 계산은 종 그대로다',()=>{
 for(const species of Object.keys(T.HEX)){
  let taste=null;
  for(let g=0;g<12;g++){
   const next=T.inheritTaste('spore-'+species+'-'+g,species,taste)??{};
   const diff=T.TASTE_KEYS.filter(k=>(next[k]??0)!==(taste?.[k]??0));
   assert.equal(diff.length,2,species+' '+g+'세대: 두 항목이 움직인다');
   assert.deepEqual(diff.map(k=>(next[k]??0)-(taste?.[k]??0)).sort(),[-1,1]);
   assert.equal(Object.values(next).reduce((a,b)=>a+b,0),0);
   for(const k of T.TASTE_KEYS){
    assert.ok(Math.abs(next[k]??0)<=T.TASTE_MAX,'종족값에서 두 칸을 넘지 않는다');
    assert.ok(T.HEX[species][k]+(next[k]??0)>=1&&T.HEX[species][k]+(next[k]??0)<=5);
   }
   assert.equal(next.pest,undefined,'해충 칸은 취향으로 움직이지 않는다');
   if(Object.keys(next).length)assert.equal(T.validTaste(species,next),true);
   taste=Object.keys(next).length?next:null;
  }
 }
 assert.deepEqual(T.inheritTaste('spore-1','ridley',null),T.inheritTaste('spore-1','ridley',null),'같은 id는 같은 취향');
 const plain={species:'ridley',xp:45},kin={species:'ridley',xp:45,taste:{water:1,sun:-1}};
 assert.deepEqual(T.ofPet(kin),T.ofPet(plain),'수분·추위·광합성에 쓰는 특성은 같은 종끼리 같다');
 assert.deepEqual(T.preference(plain),T.ofPet(plain),'취향이 없으면 지역 점수도 예전 그대로다');
 const pref=T.preference(kin);
 assert.equal(pref.hex.water,T.ofPet(plain).hex.water+1);assert.equal(pref.hex.sun,T.ofPet(plain).hex.sun-1);
 assert.notDeepEqual(pref.light,T.ofPet(plain).light);
 assert.equal(pref.keep,T.ofPet(plain).keep);assert.equal(pref.sun,T.ofPet(plain).sun);
 assert.equal(T.tasteText(kin),T.TASTE_TEXT.water);assert.equal(T.tasteText(plain),'');
 assert.equal(T.validTaste('ridley',{water:1}),false,'합계가 0이 아니면 거절');
 assert.equal(T.validTaste('ridley',{pest:1,sun:-1}),false);
 assert.equal(T.validTaste('ridley',{water:3,sun:-3}),false);
 // 취향을 읽는 곳은 지역 점수와 독립 판단뿐이다.
 const src=fs.readFileSync(web+'/objects.js','utf8');
 // 철 나기 1단계(SRS v2.41)의 누적 기록이 셋째다. 적기만 하고 어떤 점수도 바꾸지 않는다(season-lean.test.cjs).
 // 넷째는 철 나기 2단계(SR-10)의 '갈 수 있는 땅인가'다. 지역을 고르는 판단이라 취향이 닿는 범위 안이다.
 assert.equal((src.match(/\.preference\(p\)/g)||[]).length,4);
 for(const file of ['vitals.js','engine.js','creatures.js','weather-care.js','social.js','skills.js'])
  assert.equal(/\.taste\b|preference\(/.test(fs.readFileSync(web+'/'+file,'utf8')),false,file+'은 취향을 읽지 않는다');
});

test('HD-AC10·12·14·17 몸통은 부모의 기질에서, 잎색은 부모와 상대에게서, 나무 흔적은 그 아이에게만',()=>{
 const parent={id:'pa',species:'ridley',coat:{body:'mid',bodyGene:'brown',leaf:['grass','red']}};
 const mate={id:'ma',species:'neolbi',coat:{body:'pale',bodyGene:'pale',leaf:['deep','deep']}};
 const seen={body:new Set(),a:new Set(),b:new Set(),shown:new Set()};
 let shifted=0;
 for(let i=1;i<=400;i++){
  const {coat}=H.inherit('spore-'+i,parent,mate,{area:'south',tree:'cherry'});
  assert.equal(H.valid(coat),true);
  assert.equal(coat.body,coat.bodyGene,'숲에서 태어난 아이는 겉과 기질이 같다');
  seen.body.add(coat.body);if(coat.body!=='brown')shifted++;
  assert.ok(coat.leaf.includes('deep'),'하나는 상대에게서 온다');
  assert.ok(coat.leaf.some(c=>['grass','red'].includes(c)),'하나는 부모에게서 온다');
  seen.shown.add(coat.leaf[0]);
  assert.equal(coat.tip,'cherry');
  assert.deepEqual(H.inherit('spore-'+i,parent,mate,{area:'south',tree:'cherry'}).coat,coat,'같은 id는 같은 모색');
 }
 assert.ok(seen.body.has('brown')&&shifted>0&&shifted<80,'대개 부모의 숨은 기질(갈빛)대로, 드물게 한 단계 흔들린다: '+shifted);
 assert.equal(seen.body.has('pale'),false,'한 번에 두 단계는 흔들리지 않는다');
 assert.ok(seen.shown.size>=2,'같은 무리의 색끼리는 아이마다 갈린다');
 // 나무 흔적은 유전하지 않는다: 흔적 있는 부모의 아이가 나무 없이 태어나면 흔적이 없다.
 const tipped={id:'kid',species:'ridley',coat:H.inherit('spore-1',parent,mate,{tree:'willow'}).coat};
 assert.equal(tipped.coat.tip,'willow');
 assert.equal(H.inherit('spore-9',tipped,mate,{}).coat.tip,undefined);
 assert.equal(H.founder('visit-3-ridley','ridley').tip,undefined,'1세에게는 흔적이 없다');
});

test('HD-AC11 땅의 빛은 그 땅에서 발아한 아이의 숨은 색으로만 들어오고 자손에게 이어진다',()=>{
 const parent={id:'pa',species:'bonbon',coat:{body:'mid',bodyGene:'mid',leaf:['deep','grass']}};
 const count=(area,adapt)=>{let n=0;
  for(let i=1;i<=1500;i++){const {coat,touched}=H.inherit('spore-'+area+i,parent,parent,{area,adapt});
   if(touched){n++;assert.equal(coat.leaf[1],H.AREA_LIGHT[area]);assert.ok(H.COMMON.includes(coat.leaf[0]),'겉은 그대로 흔한 색이다');}
   else assert.ok(coat.leaf.every(c=>H.COMMON.includes(c)));}
  return n/1500;};
 assert.equal(count('forest',2),0);assert.equal(count('south',2),0);
 const low=count('creek',0),mid=count('creek',1),high=count('creek',2);
 assert.ok(low>.03&&low<.10,'0단계 '+low);assert.ok(mid>.08&&mid<.17,'1단계 '+mid);assert.ok(high>.15&&high<.26,'2단계 '+high);
 assert.equal(H.AREA_LIGHT.lakeshore,'teal');assert.equal(H.AREA_LIGHT.meadow,'silver');assert.equal(H.AREA_LIGHT.lower,'bamboo');
 // 숨은 땅의 빛 둘이 만나면 겉으로 드러난다.
 const carrier={id:'c',species:'bonbon',coat:{body:'mid',bodyGene:'mid',leaf:['teal','teal']}};
 assert.deepEqual(H.inherit('spore-1',carrier,carrier,{area:'forest'}).coat.leaf,['teal','teal']);
 // 흔한 색이 땅의 빛을 덮는다.
 const mixed={id:'m',species:'bonbon',coat:{body:'mid',bodyGene:'mid',leaf:['deep','deep']}};
 for(let i=1;i<=40;i++)assert.equal(H.inherit('spore-'+i,carrier,mixed,{area:'forest'}).coat.leaf[0],'deep');
});

test('HD-AC13 첫 리들리는 무늬가 없고 이후 손님에게 5%,, 반엽 부모의 아이도 반드시 반엽은 아니며, 연속 실패가 확률을 바꾸지 않는다',()=>{
 const arrivals=Array.from({length:10000},(_,i)=>H.founder('visit-'+i+'-ridley','ridley'));
 const spotted=arrivals.filter(c=>c.vari==='speckle').length;
 assert.ok(spotted>420&&spotted<580);
 for(let i=0;i<300;i++)assert.equal(H.starter('forest-'+i).vari,undefined);
 const plain={id:'p',species:'ridley',coat:{body:'mid',bodyGene:'mid',leaf:['grass','grass']}};
 const vari={id:'v',species:'ridley',coat:{...plain.coat,vari:'speckle'}};
 const rate=(parent,miss)=>{let n=0;for(let i=1;i<=3000;i++)if(H.inherit('spore-x'+i,parent,plain,{miss}).speckle)n++;return n/3000;};
 const base=rate(plain,0),fromVari=rate(vari,0),pity=rate(plain,20);
 assert.ok(base>.04&&base<.08,'기본 '+base);
 assert.ok(fromVari>.2&&fromVari<.4,'반엽 부모 '+fromVari);
 assert.equal(pity,base);
 const child=Array.from({length:60},(_,i)=>H.inherit('spore-y'+i,vari,plain,{}).coat).find(c=>c.vari!=='speckle');
 assert.equal(child.vari,'carrier','무늬 없이 태어난 아이는 반엽 기질을 가진다');
 // 이전 저장의 실패 횟수는 읽을 수 있지만 새로 쌓지 않는다.
 const {s,p}=grove(),mate=friend(s,p,'mate',{active:false});
 const kid=ripen(s,p,mate);
 assert.ok(kid);assert.equal(s.heredity?.variMiss,undefined);
 const bad=F.clone(s);bad.heredity={variMiss:-1};assert.throws(()=>F.valid(bad),/핏줄/);
});

test('HD-AC01·17 기존 저장: 겉은 보통·종 고유색 그대로, 숨은 색과 기질만 정해지고 다시 열어도 같다',()=>{
 const s=start(7),p=s.individuals[0];
 for(const species of ['bonbon','neolbi','superbum','dico'])friend(s,p,'old-'+species,{species});
 friend(s,p,'spore-1',{parentId:p.id,generation:2});
 for(const q of s.individuals)delete q.coat;
 const before=JSON.stringify(s.individuals.map(q=>[q.id,q.species,q.visualStage,q.xp]));
 const back=F.migrate(F.clone(s));
 F.valid(back);
 assert.equal(JSON.stringify(back.individuals.map(q=>[q.id,q.species,q.visualStage,q.xp])),before);
 const genes=new Set();
 for(const q of back.individuals){
  assert.equal(q.coat.body,'mid','겉은 보통');
  assert.equal(q.coat.leaf[0],H.native(q.species),'보이는 잎은 종 고유색');
  assert.ok(H.COMMON.includes(q.coat.leaf[1]));
  assert.equal(q.coat.tip,undefined);assert.equal(q.coat.vari,undefined);
  assert.equal(H.plain(q),true,'그림을 물들일 일이 없다');
  genes.add(q.coat.bodyGene);
 }
 assert.equal(back.individuals.find(q=>q.id==='spore-1').coat.bodyGene,back.individuals[0].coat.bodyGene,'이미 태어난 2세는 부모의 기질');
 const again=F.migrate(F.clone(back));
 assert.deepEqual(again.individuals.map(q=>q.coat),back.individuals.map(q=>q.coat),'다시 열어도 그대로');
 // 기질이 갈빛인 기존 친구의 아이는 갈빛으로 태어난다(겉은 보통이었다).
 const parent={id:'legacy',species:'ridley',coat:{body:'mid',bodyGene:'brown',leaf:['grass','grass']}};
 let brown=0;for(let i=1;i<=50;i++)if(H.inherit('spore-z'+i,parent,parent,{}).coat.body==='brown')brown++;
 assert.ok(brown>=40);
 // 새로 영입하는 1세는 보통 몸통 5색 중 하나이며 희귀 기질을 숨겨 올 수 있다.
 const bodies=new Set(),leaves=new Set();
 for(let i=1;i<=1000;i++){const coat=H.founder('visit-'+i+'-ridley','ridley');
  assert.ok(coat.body===coat.bodyGene||H.RARE_BODIES.includes(coat.bodyGene));assert.ok(H.COMMON.includes(coat.leaf[1]));
  bodies.add(coat.body);leaves.add(coat.leaf[0]);}
 assert.equal(bodies.size,5);assert.equal(leaves.size,5);
 const bad=F.clone(back);bad.individuals[0].coat.leaf=['grass'];assert.throws(()=>F.valid(bad),/모색/);
});

test('HD-AC15 모색이 달라도 능력치와 행동은 달라지지 않는다',()=>{
 const run=coat=>{const s=start(11),p=s.individuals[0];p.coat=coat;
  for(let i=0;i<600;i++)F.step(s);
  const q=F.clone(s.individuals[0]);delete q.coat;return JSON.stringify([q,s.rng,s.spring.water]);};
 assert.equal(run({body:'mid',bodyGene:'mid',leaf:['grass','grass']}),
  run({body:'brown',bodyGene:'pale',leaf:['teal','silver'],tip:'willow',vari:'speckle'}));
});

test('HD-AC09 붐비는 땅에서 다 자란 아이는 살 수 있고 취향에 더 맞고 자리가 있는 땅으로 분가한다. 한 번뿐이다',()=>{
 const {s,p}=grove();
 require(web+'/admin.js').run(F,s,'season',1);   // 여름: 봄 낮에는 추워서 몸 녹이기가 걸음을 자꾸 끊는다
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 s.worldTick=Math.floor(s.worldTick/1200)*1200+320;                       // 한낮(이 검사는 해가 지기 전까지 280틱쯤 돌린다)
 const kid=friend(s,p,'spore-1',{parentId:p.id,generation:2,x:.5,y:.6,visualStage:2,xp:45,bornAt:{area:'forest'},homeArea:'forest'});
 for(let i=0;i<5;i++)friend(s,p,'home-'+i,{x:.3+.08*i,y:.55,homeArea:'forest'});
 p.homeArea='forest';
 assert.ok(O.family(s).areas.forest.family>=5);
 // 붐비지 않으면 남는다.
 const calm=F.clone(s);calm.individuals=calm.individuals.filter(q=>!q.id.startsWith('home-'));
 const stay=calm.individuals.find(q=>q.id==='spore-1');
 assert.equal(O.independence(calm,stay),null);
 // 밤에는 판단을 미룬다.
 const night=F.clone(s);night.worldTick+=580;
 assert.equal(O.independence(night,night.individuals.find(q=>q.id==='spore-1')),undefined);
 // 호숫가에 물은 있지만 먹이와 쉼 자리가 없다. 살 수 없는 땅으로는 분가하지 않고, 남은 것으로 적어 둔다.
 kid.taste={water:2,sun:-1,nutr:-1};
 assert.equal(O.independence(F.clone(s),F.clone(s).individuals.find(q=>q.id==='spore-1')),null,'물만 있는 땅은 후보가 아니다');
 for(let i=0;i<20;i++)F.step(s);
 assert.deepEqual(Object.keys(kid.independent),['at'],'남기로 했다');
 assert.equal(kid.homeArea,'forest');
 // 사람이 호숫가에 잎 그늘과 낙엽 자리를 놓는다. 하루가 지나기 전에는 다시 보지 않는다.
 const copy=(kind,x,y,extra={})=>s.patches.push({...F.clone(s.patches.find(z=>O.kindOf(z.id)===kind)),id:O.nextCopyId(s,kind),x,y,...extra});
 copy('shade',1.75,.05);copy('litter',1.42,.12,{L:0,U:6});
 Object.assign(kid,{x:.5,y:.6,B:50,nutrition:50,energy:70});delete kid.stroll;delete kid.objectTask;
 const waited=kid.independent.at;
 for(let i=0;i<20;i++)F.step(s);
 assert.equal(kid.independent.at,waited,'하루 안에는 다시 판단하지 않는다');
 // 하루 뒤 맑은 낮: 자리를 넘긴 이끼숲에서, 살 수 있고 자리가 빈 호숫가로 간다.
 kid.independent.at=s.worldTick-R.INDEPENDENT_RECHECK;
 Object.assign(kid,{x:.5,y:.6,B:50,nutrition:50,energy:70});delete kid.stroll;delete kid.objectTask;kid.nextObjectChoice=0;delete kid.areaWalkAfter;
 let walked=false;
 for(let i=0;i<120;i++){F.step(s);walked||=kid.stroll?.areaVisit==='lakeshore';}
 assert.deepEqual(Object.keys(kid.independent).filter(k=>k!=='arrived').sort(),['at','to']);
 assert.equal(kid.independent.to,'lakeshore');
 assert.equal(kid.homeArea,'lakeshore','그곳이 집이 된다');
 assert.ok(walked||kid.independent.arrived,'새 집으로 걸어간다');
 assert.ok(s.events.some(e=>e.type==='independent'&&e.individual===kid.id&&/호숫가로 분가했어요/.test(e.text))||
  s.worldTick-kid.independent.at>600,'오늘의 숲에 소식이 남는다');
 // 하루 머문 자리로 집이 다시 바뀌지 않는다.
 kid.areaDay={day:Math.floor(s.worldTick/1200)-1,at:{forest:900}};
 O.homeStep(s,kid);
 assert.equal(kid.homeArea,'lakeshore');
 const at=kid.independent.at;
 for(let i=0;i<60;i++)F.step(s);
 assert.equal(kid.independent.at,at,'분가는 한 번뿐이다');
 // 이끼숲에 나와 있다가 할 일이 없어지면 집으로 돌아간다.
 kid.independent.arrived=true;
 Object.assign(kid,{x:.5,y:.6,B:50,nutrition:50,energy:70,action:'wander',nextObjectChoice:0});
 delete kid.stroll;delete kid.objectTask;delete kid.areaWalkAfter;delete kid.walkPlan;
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 let homeward=false;
 for(let i=0;i<60&&!homeward;i++){F.step(s);homeward=kid.stroll?.areaVisit==='lakeshore'||O.lifeArea(s,kid)==='lakeshore';}
 assert.ok(homeward,'집으로 돌아가는 길을 잡는다');
 F.valid(s);F.valid(F.migrate(F.clone(s)));
 // 숲에서 태어난 기록이 없는 친구(1세, 예전 2세)는 판단하지 않는다.
 assert.equal(p.independent,undefined);
});

/* 독립 리뷰가 짚은 여섯 가지의 회귀 검사. */
test('HD-AC09 가장 맞는 땅에 길이 없으면 다음 땅을 보고, 길은 둘까지만 잰다',()=>{
 const {s,p}=grove(),Sp=require(web+'/spatial.js');
 require(web+'/admin.js').run(F,s,'season',1);
 Object.assign(s.weather,{kind:'sun',wind:8,intensity:0,remaining:240,transition:0});
 s.worldTick=Math.floor(s.worldTick/1200)*1200+320;
 friend(s,p,'spore-1',{parentId:p.id,generation:2,x:.5,y:.6,bornAt:{area:'forest'},homeArea:'forest',taste:{water:2,sun:-1,nutr:-1}});
 for(let i=0;i<5;i++)friend(s,p,'home-'+i,{x:.3+.08*i,y:.55,homeArea:'forest'});
 p.homeArea='forest';
 // 호숫가와 남쪽 숲 둘 다 살 수 있는 땅으로 만든다.
 const copy=(kind,x,y,extra={})=>s.patches.push({...F.clone(s.patches.find(z=>O.kindOf(z.id)===kind)),id:O.nextCopyId(s,kind),x,y,...extra});
 copy('shade',1.75,.05);copy('litter',1.42,.12,{L:0,U:6});
 copy('shade',2.1,1.55);copy('litter',2.25,1.85,{L:0,U:6});
 (s.objects.springCopies||=[]).push({...F.clone(s.spring),id:O.nextCopyId(s,'spring'),x:1.95,y:1.8});
 F.valid(s);
 const pick=deny=>{
  const c=F.clone(s),kid=c.individuals.find(q=>q.id==='spore-1'),route=Sp.route;let calls=0;
  Sp.route=function(st,who,to,...rest){calls++;return deny.includes(O.lifeArea(st,to))?null:route.call(this,st,who,to,...rest);};
  try{return {to:O.independence(c,kid),calls,home:kid.homeArea};}finally{Sp.route=route;}
 };
 assert.deepEqual(pick([]),{to:'lakeshore',calls:1,home:'lakeshore'});
 assert.deepEqual(pick(['lakeshore']),{to:'south',calls:2,home:'south'},'첫 땅에 길이 없으면 다음 땅으로 간다');
 assert.deepEqual(pick(['lakeshore','south']),{to:null,calls:2,home:'forest'},'갈 길이 없으면 남는다');
});

test('HD-AC03 처음 물은 발아한 순간의 소식에 남고, 걸어 나올 때의 맞이에는 붙지 않는다',()=>{
 const {s,p}=grove(),mate=friend(s,p,'mate',{active:false});
 const kid=ripen(s,p,mate);
 const sprout=s.events.find(e=>e.type==='sprout'&&e.individual===kid.id);
 assert.equal(sprout.arrivalWater,kid.B);
 kid.sprout.at=s.worldTick-R.SPROUT_TICKS+1;
 F.step(s);
 const welcome=s.events.find(e=>e.type==='welcome'&&e.individual===kid.id);
 assert.ok(welcome.sprouted);
 assert.equal('arrivalWater' in welcome,false);
});

test('HD-AC17 굴림은 숲마다 다르고, 같은 숲에서는 다시 굴려도 같다',()=>{
 const parent={id:'a',species:'ridley',coat:{body:'moss',bodyGene:'moss',leaf:['green','lime']}};
 const mate={id:'b',species:'ridley',coat:{body:'sand',bodyGene:'sand',leaf:['teal','green']}};
 const coats=salt=>JSON.stringify(Array.from({length:40},(_,i)=>H.inherit('spore-'+i,parent,mate,{area:'south',tree:'cherry',salt}).coat));
 assert.equal(coats('forest-a'),coats('forest-a'));
 assert.notEqual(coats('forest-a'),coats('forest-b'));
 assert.equal(coats(''),JSON.stringify(Array.from({length:40},(_,i)=>H.inherit('spore-'+i,parent,mate,{area:'south',tree:'cherry'}).coat)),'소금이 없는 옛 저장은 그대로');
 // 발아가 숲의 소금을 실제로 쓴다: 같은 숲은 같은 아이, 숲이 다르면 열두 번 중 어딘가는 다르다.
 const born=device=>{const {s,p}=grove();s.deviceId=device;p.coat=H.starter(device+'|'+p.id);const kid=ripen(s,p,friend(s,p,'mate',{active:false}));return JSON.stringify([kid.coat,kid.taste]);};
 assert.equal(born('forest-a'),born('forest-a'));
 assert.ok(new Set(Array.from({length:12},(_,i)=>born('forest-'+i))).size>1);
});

test('HD-AC01 모색이 빈 저장은 부모보다 아이가 앞에 적혀 있어도 읽고, 부모 고리는 세대 기록 오류로 거절한다',()=>{
 // 숨은 잎색을 부모에게서 받는 굴림(절반)이 걸리는 아이가 있도록 여럿을 둔다.
 const {s,p}=grove(),kids=Array.from({length:6},(_,i)=>friend(s,p,'old-kid-'+i,{parentId:p.id,generation:2}));
 p.coat={};for(const k of kids)k.coat={};
 s.individuals=[...kids,...s.individuals.filter(z=>!kids.includes(z))];
 const out=F.migrate(F.clone(s));
 for(const z of out.individuals)assert.equal(H.valid(z.coat),true,z.id);
 // 서로를 부모로 적은 기록은 모색을 채우다 넘어지지 않고, 세대 검사에서 걸린다.
 for(const kid of kids){
  const loop=F.clone(s),a=loop.individuals.find(z=>z.id===p.id);
  loop.individuals=[a,...loop.individuals.filter(z=>z!==a)];
  a.parentId=kid.id;a.generation=3;
  assert.throws(()=>F.migrate(loop),e=>!(e instanceof TypeError)&&/세대 기록/.test(e.message),kid.id);
 }
});

test('HD-AC01 엘레판은 첫 친구의 모색·취향·출생 기록을 물려받지 않는다',()=>{
 const s=F.create(0,18),p=s.individuals[0];
 Object.assign(p,{taste:{water:2,sun:-1,nutr:-1},bornAt:{area:'forest',tree:'cherry'},independent:{at:0}});
 assert.equal(F.welcomeNeolbi(s),true);
 const n=s.individuals[1];
 assert.deepEqual(n.coat,H.founder(n.id+'|'+s.deviceId,n.species));
 for(const key of ['taste','bornAt','sprout','independent','sporeOrigin'])assert.equal(key in n,false,key);
 F.valid(s);
});

/* 모색 유전 버그 사냥(v1.3.205 기준)에서 나온 것. */
test('모색 버그 사냥: 포자를 여물리러 나무로 가는 길과 나무 위에서는 고유 스킬이 끼어들지 않는다',()=>{
 // 코로나 둘레에 긁어모을 낱잎이 있고, 나무로 떠난 뒤에 스킬 대기가 풀리는 장면.
 const Admin=require(web+'/admin.js'),Skills=require(web+'/skills.js');
 let {s,p}=grove();
 Object.assign(p,{species:'jureong',x:.6,y:.9});delete p.coat;   // 이끼숲에서 남쪽 숲의 나무까지 간다
 friend(s,p,'mate',{x:1.2,y:1.8});   // 상대는 멀리 둔다(같은 코로나라 곁에 있으면 제가 먼저 긁는다)
 s=F.migrate(s);F.valid(s);
 const me=()=>s.individuals[0];
 Admin.run(F,s,'skillShow',me().id);                      // 둘레에 낱잎을 떨어뜨린다
 assert.equal(me().skill?.k,'rake');
 Skills.stop(s,me());
 me().skillRest={rake:s.worldTick+9};me().sporeSac='mate';
 let left=false,down=false;
 for(let i=0;i<110;i++){
  F.step(s);
  const q=me();
  if(q.stroll?.perch){left=true;assert.equal(q.skill,undefined,i+'틱째: 나무 산책 중에 스킬이 시작됐다');}
  else if(left)down=true;
  if(!down&&left&&!q.stroll?.perch)assert.fail('나무 산책이 사라졌다');
 }
 assert.ok(left,'나무로 떠난다');
 assert.ok(me().sporeSeconds>=20,'나무에 닿아 머무는 동안 여문다: '+me().sporeSeconds);
 F.valid(s);
});

test('모색 버그 사냥: 마지막으로 햇볕을 얻은 친구도 숲으로 보낼 수 있다',()=>{
 const s=start(),p=s.individuals[0];friend(s,p,'stay');const go=friend(s,p,'go');
 s.sunlight={...(s.sunlight||{balance:0,units:0}),gain:{tick:s.worldTick,amount:1,id:go.id}};
 F.valid(s);
 F.sendAway(s,[go.id],true);
 assert.equal(s.sunlight.gain,undefined);
 F.valid(s);
 assert.equal(F.migrate(F.clone(s)).individuals.some(q=>q.id===go.id),false);
});

test('모색 버그 사냥: 잎 도시락을 싸 둔 친구와 마지막으로 먹은 친구도 숲으로 보낼 수 있다',()=>{
 const {s:first,p}=grove();
 let s=F.transaction(first,v=>F.createSpecimen(v,{species:'duri',coat:{body:'mid',bodyGene:'mid',leaf:['grass','deep']}}),()=>true);
 const duri=s.individuals.find(q=>q.species==='duri'),pal=friend(s,s.individuals[0],'pal');
 s.shelters.facilities[0].compostMeal={amount:1,by:duri.id,at:s.worldTick,u:.5,v:.5,eater:pal.id,started:s.worldTick,lastEater:pal.id};
 F.valid(s);
 s=F.transaction(s,v=>F.sendAway(v,[pal.id],true),()=>true);
 assert.deepEqual(Object.keys(s.shelters.facilities[0].compostMeal).sort(),['amount','at','by','u','v']);
 s=F.transaction(s,v=>F.sendAway(v,[duri.id],true),()=>true);
 // 도시락은 쉼터에 남고, 다시 열어도 그대로다.
 assert.equal(F.migrate(F.clone(s)).shelters.facilities[0].compostMeal.amount,1);
 // 싸 둔 친구가 숲의 기록 어디에도 없는 도시락은 여전히 거절한다.
 s.shelters.facilities[0].compostMeal.by='nobody';
 assert.throws(()=>F.valid(s),/잎 도시락/);
});

test('모색 버그 사냥: 함께 걷거나 길을 배운 친구가 떠나도 남은 친구의 산책 기록이 저장을 막지 않는다',()=>{
 const s=start(),p=s.individuals[0],a=friend(s,p,'pal-a'),b=friend(s,p,'pal-b');
 a.recentWalks=[{phase:Object.keys(T.WALK_PHASES)[0],distance:.2,stay:10,walkMate:b.id,stop:{x:.5,y:.5}},
  {phase:Object.keys(T.WALK_PHASES)[0],distance:.3,stay:12,learnedFrom:b.id}];
 a.stroll={x:.5,y:.6,ordinaryDistance:.2,since:s.worldTick,deadline:s.worldTick+90,linger:20,walkMate:b.id};
 F.valid(s);
 const next=F.transaction(s,v=>F.sendAway(v,[b.id],true),()=>true),left=next.individuals.find(q=>q.id===a.id);
 assert.equal(left.stroll,undefined);
 assert.equal(left.recentWalks.length,2,'걸은 기록은 남는다');
 assert.ok(left.recentWalks.every(r=>r.walkMate===undefined&&r.learnedFrom===undefined));
});


test('모색 버그 사냥: 두 부모에게서 잎 유전자를 하나씩 받는 굴림은 서로 닮지 않는다',()=>{
 // 부모 둘 다 [보이는 색, 숨은 색]이 다를 때 아이가 받는 네 조합은 고르게 나와야 한다.
 const a={species:'ridley',coat:{body:'mid',bodyGene:'mid',leaf:['grass','deep']}},b={species:'ridley',coat:{body:'mid',bodyGene:'mid',leaf:['lime','olive']}};
 const seen={};let n=0;
 for(let d=0;d<400;d++)for(let i=1;i<=25;i++){
  const c=H.inherit('spore-'+i,a,b,{salt:'device-'+d*7919});
  const key=[...c.coat.leaf].sort().join('+');seen[key]=(seen[key]||0)+1;n++;
 }
 assert.equal(Object.keys(seen).length,4,JSON.stringify(seen));
 for(const [k,v] of Object.entries(seen))assert.ok(Math.abs(v/n-.25)<.012,k+' '+(v/n*100).toFixed(2)+'%');
});


test("모색 버그 사냥: '으로/로'는 ㄹ받침 뒤에서 '로'이고, 종 이름 안내와 빛깔 수첩 분모가 맞다",()=>{
 const josa=(w)=>R.josa(w,'으로','로');
 assert.deepEqual(['엘레판','슈퍼범','리들리','달','대숲','호숫가'].map(josa),['엘레판으로','슈퍼범으로','리들리로','달로','대숲으로','호숫가로']);
 assert.equal(R.josa('달','이','가'),'달이');
 const app=fs.readFileSync(web+'/forest-app.js','utf8');
 assert.ok(!app.includes("speciesName(p)+'로 유지돼요"),'종 이름 뒤 조사를 고정하지 않는다');
 // 희귀 몸통 셋이 더해져 여덟 칸을 그리는데 분모는 5로 남아 "몸통 8 / 5"가 나왔다.
 assert.ok(app.includes("' / '+H.BODY_PALETTE.length")&&app.includes("' / '+H.LEAVES.length")&&!app.includes("bodies.size+' / 5"));
 // 새싹에서 '정원에서 보기'를 누르면 대기 안내가 아니라 자라는 자리를 비춘다.
 assert.ok(app.includes('F.sendAway(s,ids,second,spore)')&&app.includes('포자를 지닌 친구가 있어요'));
 const at=app.indexOf("if(a==='find-pet')"),end=app.indexOf("if(a==='visit')",at);
 const findPet=app.slice(at,end),sprout=findPet.indexOf('isSprout(p)'),waiting=findPet.indexOf('if(!p?.active)');
 assert.ok(at>=0&&end>at&&sprout>=0&&sprout<waiting,'새싹은 대기 중인 친구보다 먼저 처리한다');
 const focus=findPet.slice(sprout,waiting);
 assert.ok(focus.includes('sproutSite(')&&focus.includes("scene.onSelect('sprout','sprout:'+p.id);return;"),'새싹이 자라는 곳을 선택하고 대기 안내로 넘어가지 않는다');
});


test('모색 버그 사냥: 포자를 지닌 친구도 한 번 더 확인하면 숲으로 보낼 수 있고, 나무 자리는 비워진다',()=>{
 // 나무에 착생해 포자를 여물리던 친구.
 const {s,p}=grove(),mate=friend(s,p,'mate',{x:1.42,y:1.72}),next=friend(s,p,'next',{x:1.45,y:1.75});
 p.sporeSac=mate.id;F.step(s);
 assert.equal(p.perchTree,'cherry-1');
 for(let i=0;i<40;i++)F.step(s);
 assert.ok(p.sporeSeconds>0,'여무는 중');
 assert.throws(()=>F.sendAway(F.clone(s),[p.id],true),/포자를 지닌 친구/);
 const after=F.transaction(s,v=>F.sendAway(v,[p.id],true,true),()=>true);
 assert.equal(after.individuals.some(q=>q.id===p.id),false);
 assert.equal(after.departed.at(-1).id,p.id);
 for(const k of ['sporeSac','sporeSeconds','sporeStored','perchTree'])assert.equal(after.departed.at(-1)[k],undefined,k);
 F.valid(F.migrate(F.clone(after)));
 // 비워진 나무에는 다음 친구가 착생한다.
 const heir=after.individuals.find(q=>q.id===next.id);heir.sporeSac=mate.id;
 for(let i=0;i<5&&!heir.perchTree;i++)F.step(after);
 assert.equal(heir.perchTree,'cherry-1');
 F.valid(after);
 // 채집해 둔 포자를 지닌 친구도 같다.
 const {s:t2,p:holder}=grove();friend(t2,holder,'stay');
 holder.sporeStored=true;F.valid(t2);
 assert.throws(()=>F.sendAway(F.clone(t2),[holder.id],true),/포자를 지닌 친구/);
 F.transaction(t2,v=>F.sendAway(v,[holder.id],true,true),()=>true);
});


test('모색을 입은 친구의 카드 초상은 종 기본 그림이 아니라 그 빛깔로 그린다(배선)',()=>{
 const app=fs.readFileSync(web+'/forest-app.js','utf8');
 // 월드 카드 둘, 친구 목록, 자세히 보기, 관리자 친구 줄, 사이 목록.
 assert.equal(app.split("'+petPortraitAttrs(").length-1,5);
 assert.ok(app.includes('src=petPortrait(friend)'));
 assert.ok(!/<img[^>]*src="'\+portrait\((p|x|friend)\.species\)/.test(app),'친구 초상에 종 기본 그림을 바로 쓰지 않는다');
 // 월드와 같은 조각으로 그리고, 기본 빛깔이면 종 초상을 그대로 쓴다.
 const at=app.indexOf('function petPortrait(p)'),body=app.slice(at,app.indexOf('const petPortraitAttrs',at));
 assert.ok(body.includes('H.plain(p)')&&body.includes('return hit.url||base'));
 assert.ok(app.includes('window.ForestCoatArt.forPet(scene.assets,p,true)'));
 // 개체 생성은 기본 빛깔로 연다(특별한 빛깔이 잎색·새순·반엽을 덮어 옵션이 안 먹는 것처럼 보였다).
 assert.ok(/let sample=\{[^}]*edition:''/.test(app));
});


test('배선: 스크립트 목록과 화면이 새 모듈을 읽는다',()=>{
 for(const file of ['index.html','wallpaper.html']){
  const html=fs.readFileSync(web+'/'+file,'utf8');
  assert.ok(html.indexOf('traits.js')<html.indexOf('heredity.js')&&html.indexOf('heredity.js')<html.indexOf('recruitment.js'),file);
 }
 const app=fs.readFileSync(web+'/forest-app.js','utf8');
 for(const word of ['familySeatsHtml','coatChips','offerSproutName','adoptByHand','sproutLine'])assert.ok(app.includes(word),word);
 assert.ok(fs.readFileSync(web+'/scene.js','utf8').includes('this.paintSprouts(c,s,meadowLayers)'));
});

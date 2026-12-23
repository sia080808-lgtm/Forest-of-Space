const {test}=require('node:test'),a=require('node:assert/strict'),F=require('../../app/src/main/assets/web/engine'),O=F.Objects;
const game=seed=>{const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;s.recruitment.nextAttempt=1e9;return s;};
const balance=(s,t0,l0)=>{const l=s.ledger,d=k=>(l[k]||0)-(l0[k]||0);return F.totalWater(s)-(t0+d('rain')+d('snow')+d('condensation')+d('spring')+d('lake')-d('evaporation')-d('outflow')-d('physiology'));};
// 흐리고 추운 날을 붙잡아 둔다(눈이 녹지도 새로 내리지도 않는다).
const hold=s=>{s.weather.kind='cloud';s.weather.intensity=100;s.weather.transition=0;s.weather.remaining=200;s.climate.T=8;};
// 겨울의 샘터: 물은 거의 없고 눈이 쌓여 있다. 추워서 녹지 않는다.
function winterSpring(seed,friends){
 const s=game(seed),first=s.individuals[0];
 hold(s);
 s.spring.water=0;s.spring.snowWater=40;
 Object.assign(first,{visualStage:1,xp:8,B:30,nutrition:50,energy:70,action:'wander',nextObjectChoice:0});
 for(let i=1;i<friends;i++)s.individuals.push({...F.clone(first),id:'friend-'+i,name:'친구'+i});
 s.individuals.forEach((p,i)=>{p.x=s.spring.x+.16+i*.07;p.y=s.spring.y+.11;});
 return s;
}
const sipping=p=>p.objectTask?.object==='spring'&&p.objectTask.arrived&&p.motion?.water>0;

test('1.3.186 얕은 샘터의 가장자리 한 칸이 차 있으면 물가 자리에서 눈을 먹는다',()=>{
 // 고치기 전에는 물이 용량의 5분의 1 아래면 모두 한 칸뿐인 마른 가장자리로만 가서, 한 친구가 그 자리를 쓰는 동안
 // 나머지는 눈이 수북한 샘터 곁에서 "샘터 자리가 나길 기다리며" 거닐었다.
 const s=winterSpring(186,2),[x,y]=s.individuals;
 let together=0,rim=0,shore=0,waited=0;
 for(let i=0;i<150;i++){
  hold(s);F.step(s);
  if(sipping(x)&&sipping(y))together++;
  for(const p of [x,y]){if(sipping(p)){if(p.objectTask.kind==='edgeDrink')rim++;else if(p.objectTask.kind==='drink'){shore++;a.equal(p.objectTask.shallow,true);}}
   if(p.objectWait?.object==='spring'&&p.objectWait.reason==='capacity')waited++;}
 }
 a.ok(rim>0,'가장자리 자리를 먼저 쓴다');
 a.ok(shore>0,'가장자리가 차 있으면 물가 자리를 쓴다');
 a.ok(together>20,'두 친구가 같은 때에 눈을 먹는다: '+together);
 a.ok(waited<10,'샘터 자리를 기다리며 거니는 시간이 거의 없다: '+waited);
 a.ok(x.B>40&&y.B>40,'둘 다 수분을 채웠다 '+x.B.toFixed(1)+' '+y.B.toFixed(1));
 F.valid(s);
});

test('1.3.186 뿌리를 말리는 친구는 가장자리가 차 있어도 물가 자리로 들어가지 않는다',()=>{
 const s=winterSpring(187,2),[x,y]=s.individuals;
 y.burden=45;
 let wetShore=0;
 for(let i=0;i<150;i++){hold(s);y.burden=Math.max(y.burden,45);F.step(s);if(y.objectTask?.object==='spring'&&y.objectTask.kind==='drink')wetShore++;}
 a.equal(wetShore,0);
});

test('1.3.186 샘터가 바닥나면 눈이 깊이 쌓인 사물에서 눈을 먹고, 그 눈밭은 줄지 않으며 물 수지가 맞는다',()=>{
 const s=winterSpring(188,3);
 s.spring.snowWater=0;                                  // 샘터는 물도 눈도 없다
 for(const z of s.patches)z.snowWater=12*z.exposure;    // 숲은 눈에 덮여 있다
 const before=s.patches.map(z=>z.snowWater),t0=F.totalWater(s),l0={...s.ledger};
 const places=new Set();let label='',ate=0;
 for(let i=0;i<260;i++){
  hold(s);F.step(s);
  for(const p of s.individuals)if(p.objectTask?.kind==='snow'&&p.motion?.water>0){
   ate+=p.motion.water;places.add(p.objectTask.object);label||=O.reason(s,p);
   a.equal(p.motion.springSnow,true);a.equal(p.motion.snowAt,p.objectTask.object);
  }
  if(i%20===0){F.valid(s);a.ok(Math.abs(balance(s,t0,l0))<1e-6,'물 수지 '+balance(s,t0,l0));}
 }
 a.ok(ate>20,'쌓인 눈을 실제로 먹었다: '+ate.toFixed(1));
 a.ok(places.size>=1&&[...places].every(id=>O.GROUND_SNOW.kinds.includes(O.kindOf(id))),[...places].join(','));
 a.match(label,/에 쌓인 눈으로 수분을 보충하고 있어요$/);
 for(const p of s.individuals)a.ok(p.B>40,p.name+' '+p.B.toFixed(1));
 s.patches.forEach((z,i)=>a.ok(Math.abs(z.snowWater-before[i])<1e-9,z.id+'의 눈은 그대로다'));   // 겨울 땅이 하얗게 남는다
 a.ok(s.ledger.snow-l0.snow>=ate-1e-9,'먹은 눈은 내린 눈으로 적힌다');
 a.ok(Math.abs(balance(s,t0,l0))<1e-6);
 const copy=F.clone(s);F.valid(copy);                    // 눈을 먹는 중인 저장이 열린다
});

test('1.3.186 눈이 얇게 깔렸을 뿐이면 눈을 먹으러 가지 않고, 샘터에 자리가 있으면 샘터가 먼저다',()=>{
 const thin=winterSpring(189,1);thin.spring.snowWater=0;
 for(const z of thin.patches)z.snowWater=12*z.exposure*.3;
 for(let i=0;i<120;i++){hold(thin);F.step(thin);a.notEqual(thin.individuals[0].objectTask?.kind,'snow');}
 const deep=winterSpring(190,1);
 for(const z of deep.patches)z.snowWater=12*z.exposure;
 let spring=0;
 for(let i=0;i<120;i++){hold(deep);F.step(deep);const t=deep.individuals[0].objectTask;a.notEqual(t?.kind,'snow');if(sipping(deep.individuals[0]))spring++;}
 a.ok(spring>10,'샘터의 눈을 먹는다');
});

test("1.3.187 '로'와 '으로': 받침이 있는 자리 이름에는 '으로'가 붙는다(ㄹ받침은 '로')",()=>{
 a.equal(O.toward('바위틈'),'바위틈으로');a.equal(O.toward('죽순'),'죽순으로');a.equal(O.toward('무너진 성벽'),'무너진 성벽으로');
 a.equal(O.toward('잎 그늘'),'잎 그늘로');a.equal(O.toward('샘터'),'샘터로');a.equal(O.toward('낙엽더미'),'낙엽더미로');
 const s=F.create(0,7),p=s.individuals[0];
 const going=(object,kind)=>O.reason(s,{...p,x:.9,y:.9,motion:{tick:s.worldTick,distance:.02},objectTask:{object,kind,x:0,y:0}});
 a.equal(going('crevice','rest'),'바위틈으로 가고 있어요');a.equal(going('spring','drink'),'샘터로 가고 있어요');
 a.equal(O.reason(s,{...p,x:.9,y:.9,motion:{tick:s.worldTick,distance:0},objectTask:{object:'crevice',kind:'rest',x:0,y:0}}),'바위틈으로 갈 준비를 하고 있어요');
});

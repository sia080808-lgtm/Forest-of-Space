const {test}=require('node:test');
const assert=require('node:assert/strict');
const F=require('../../app/src/main/assets/web/engine');
const A=require('../../app/src/main/assets/web/admin');
const {MeadowPuddles:P,World:W}=F;

function meadow(){
 const s=F.create(0,25);
 s.started=true;
 for(const id of W.ADMIN_AREAS.slice(0,-1))A.run(F,s,'area',id,true);
 A.run(F,s,'season',1);
 A.run(F,s,'time','morning');
 return s;
}
function weather(s,kind){
 A.run(F,s,'weather',kind);
 s.weather.remaining=240;
}
function advance(s,seconds){
 for(let i=0;i<seconds;i++)F.step(s,{visible:false});
}
const waterBudget=s=>F.totalWater(s)-s.ledger.rain-s.ledger.spring+s.ledger.evaporation+s.ledger.outflow+s.ledger.physiology;

test('five meadow depressions appear on older saves and fill and dry with conserved water',()=>{
 const old=meadow(),s=F.migrate(old,0);
 const initial=P.active(s);
 assert.equal(s.world.meadowPuddles,undefined);
 assert.equal(initial.length,5);
 for(const p of initial)assert.deepEqual(F.previewMeadowPuddle(s,p,p.id),p);
 const budget=waterBudget(s);
 weather(s,'rain');
 advance(s,100);
 assert.ok(P.active(s).every(p=>p.water>0));
 assert.ok(Math.abs(waterBudget(s)-budget)<1e-6);
 weather(s,'sun');
 advance(s,36);
 const after=P.active(s);
 assert.ok(after.find(p=>p.id==='meadow-puddle-3').water>after.find(p=>p.id==='meadow-puddle-4').water);
 s.weather.remaining=240;
 advance(s,210);
 assert.ok(P.active(s).every(p=>p.water===0));
 assert.deepEqual(P.active(s).map(p=>[p.x,p.y]),initial.map(p=>[p.x,p.y]));
 assert.ok(Math.abs(waterBudget(s)-budget)<1e-6);
 F.valid(s);
});

test('moving a basin preserves its water, checks the footprint and survives reload and area toggles',()=>{
 let s=meadow();
 weather(s,'rain');
 advance(s,60);
 const [p,other]=P.active(s),point={x:.58,y:3.32};
 const original=F.clone(s);
 assert.throws(()=>F.previewMeadowPuddle(s,other,p.id),/겹치지 않게/);
 assert.throws(()=>F.previewMeadowRuin(s,other),/아치와 웅덩이/);
 assert.throws(()=>F.previewMeadowPuddle(s,{x:1.58,y:3.70},p.id),/흙길/);
 assert.throws(()=>F.previewMeadowPuddle(s,{x:.70,y:2.72},p.id),/들판 안/);
 assert.throws(()=>F.transaction(s,next=>F.moveMeadowPuddle(next,point,p.id),()=>false),/저장하지 못했어요/);
 assert.deepEqual(s,original);
 s=F.transaction(s,next=>F.moveMeadowPuddle(next,point,p.id),()=>true);
 assert.equal(s.sunlight.balance,original.sunlight.balance);
 assert.equal(P.total(s),P.total(original));
 assert.deepEqual(P.active(s)[0],{...p,...point});
 assert.deepEqual(P.active(s).slice(1),P.active(original).slice(1));
 s=F.migrate(s,0);
 assert.deepEqual(P.active(s)[0],{...p,...point});
 A.run(F,s,'southScrollPreview',false);
 assert.equal(P.active(s).length,0);
 const total=P.total(s);
 advance(s,20);
 assert.equal(P.total(s),total);
 A.run(F,s,'southScrollPreview',true);
 assert.deepEqual(P.active(s)[0],{...p,...point});
});

test('a frozen basin retains its water and snow does not fill dry basins with liquid',()=>{
 const s=meadow();
 weather(s,'rain');
 advance(s,60);
 const wet=P.total(s);
 assert.ok(wet>0);
 A.run(F,s,'season',3);
 s.worldTick+=150;
 weather(s,'snow');
 W.updateIce(s);
 assert.equal(W.streamIce(s),1);
 advance(s,25);
 assert.equal(P.total(s),wet);
 const dry=meadow();
 A.run(F,dry,'season',3);
 weather(dry,'snow');
 advance(dry,100);
 assert.equal(P.total(dry),0);
 assert.equal(P.active(dry).length,5);
});

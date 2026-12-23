const {test}=require('node:test'),a=require('node:assert/strict'),{createCanvas}=require('@napi-rs/canvas');
const F=require('../../app/src/main/assets/web/engine.js'),S=require('../../app/src/main/assets/web/surfaces.js');
function draw(state,t=1){const canvas=createCanvas(240,160),c=canvas.getContext('2d');c.scale(3,3);S.spring(c,state,40,32,t);return canvas;}
const pixels=canvas=>canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
function state(water=60,inflow=0){const s=F.create(1000,88);s.started=true;s.spring.water=water;s.spring.inflow=inflow;return s;}
test('water, stream, shadows and wet soil rendering never mutate simulation state',()=>{const s=state(30,10/60),before=JSON.stringify(s),c=createCanvas(360,576).getContext('2d');for(let t=0;t<3;t+=.1){S.spring(c,s,76,420,t);for(const p of s.patches){S.ground(c,p,p.x*360,p.y*576,100,1);S.puddle(c,p,p.x*360,p.y*576,100,t,false,true);}}a.equal(JSON.stringify(s),before);});
test('zero water without inflow is entirely dry',()=>a.ok(pixels(draw(state(0))).every(v=>v===0)));
test('only actual inflow draws a stream above the basin',()=>{for(const amount of [0,30,60]){const still=draw(state(amount,0)),flow=draw(state(amount,10/60));const alphaTop=can=>{const d=pixels(can);let n=0;for(let y=10;y<50;y++)for(let x=80;x<130;x++)n+=d[(y*240+x)*4+3];return n;};a.equal(alphaTop(still),0);a.ok(alphaTop(flow)>0);}const s=state(30,10/60);s.mode='landscape';a.deepEqual(pixels(draw(s)),pixels(draw({...s,spring:{...s.spring,inflow:0}})));});
test('reduced motion is frame-invariant for rain and inflow',()=>{const s=state(30,10/60);s.settings.reducedMotion=true;s.weather.kind='rain';a.deepEqual(pixels(draw(s,.2)),pixels(draw(s,2.6)));});
test('normal water and inflow move gently over time',()=>{const s=state(30,10/60);a.notDeepEqual(pixels(draw(s,.2)),pixels(draw(s,2.6)));});
test('rain and drinking ripples remain inside the water mask',()=>{const s=state(40),base=pixels(draw(s));s.weather.kind='rain';s.individuals[0].target='spring';s.individuals[0].motion={kind:'drink',water:1};const rain=pixels(draw(s));for(let i=3;i<rain.length;i+=4)if(base[i]===0)a.equal(rain[i],0);});
test('moist soil with W=0 cannot create a pool',()=>{const s=state(),p=s.patches[0],can=createCanvas(200,100);p.W=0;p.film=1;S.puddle(can.getContext('2d'),p,100,50,100,1,false,true);a.ok(pixels(can).every(v=>v===0));});

test('half-full water is lower and smaller than full, with both inside the rim',()=>{const stats=can=>{const d=pixels(can);let n=0,ySum=0;for(let i=3;i<d.length;i+=4)if(d[i]>10){n++;ySum+=Math.floor((i/4)/240);}return {n,y:ySum/n};};const half=stats(draw(state(30))),full=stats(draw(state(60)));a.ok(full.n>half.n*1.25);a.ok(half.y>full.y+2);const halfPixels=pixels(draw(state(30))),fullPixels=pixels(draw(state(60)));for(let i=3;i<halfPixels.length;i+=4)if(halfPixels[i]>10)a.ok(fullPixels[i]>0);});

test('after rain, a shrinking pool leaves a diffuse damp rim below its gameplay visibility threshold',()=>{
 const pool={cap:.78,radius:.032,amount:.16},volume=pool.amount;
 const full=S.rainPoolPaint({...pool,amount:.65},360,1),low=S.rainPoolPaint(pool,360,1);
 const rim=S.rainPoolPaint({...pool,amount:.05},360,1),dry=S.rainPoolPaint({...pool,amount:.025},360,1);
 a.ok(full.wide>low.wide&&low.wide>rim.wide);
 a.ok(low.water>0&&low.water<full.water);
 a.equal(rim.water,0);a.ok(rim.edge>0&&rim.edge<low.edge);
 a.equal(dry.edge,0);
 a.equal(pool.amount,volume);
 a.equal(S.rainPoolPaint(pool,360,0).wide,S.rainPoolSize(pool,360).wide);
});

function wavePixels(paint){
 const canvas=createCanvas(240,120),c=canvas.getContext('2d');
 c.setTransform(3,0,0,3,120,60);c.globalAlpha=.8;c.lineWidth=2;c.fillStyle='#527875';
 const context=()=>{
  // Probe the restored paint itself. The native canvas getter can retain the last assigned colour.
  c.fillRect(-40,-20,1,1);
  const ink=c.getImageData(0,0,1,1).data;
  c.clearRect(-40,-20,1,1);
  return [c.getTransform().toString(),c.globalAlpha,c.lineWidth,ink];
 };
 const before=context();
 paint(c);
 a.deepEqual(context(),before);
 return pixels(canvas);
}
test('wave phase changes the crest shape at a fixed radius',()=>{
 const crest=phase=>wavePixels(c=>S.waveStroke(c,0,0,22,7,.85,.9,.11,phase));
 const first=crest(0),next=crest(1.6);
 a.deepEqual(crest(),first);
 let gained=0,lost=0;
 for(let i=3;i<first.length;i+=4){
  if(first[i]<=12&&next[i]>12)gained++;
  if(first[i]>12&&next[i]<=12)lost++;
 }
 a.ok(gained>6&&lost>6,'the crest should move across pixels as its phase advances');
});

test('a splash sends a repeatable wave outward and fades without changing the spring',()=>{
 const s=state(),before=JSON.stringify(s);
 const frame=t=>wavePixels(c=>S.splashBeat(c,s.spring,1,t,1,1,1,7.3,false,false));
 const measure=data=>{
  let opacity=0,distance=0;
  for(let i=3;i<data.length;i+=4){
   opacity+=data[i];
   distance+=data[i]*Math.abs(Math.floor(i/4)%240+.5-120-3*s.spring.x);
  }
  return {opacity,radius:distance/opacity};
 };
 const early=measure(frame(.08)),ripple=frame(.7),wide=measure(ripple),tail=measure(frame(1.22));
 a.ok(wide.radius>2*early.radius);
 a.ok(tail.opacity<wide.opacity*.4);
 a.deepEqual(frame(.7),ripple);
 a.equal(JSON.stringify(s),before);
});

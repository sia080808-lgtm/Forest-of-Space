const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const V=require(web+'/vitals');
const T=require(web+'/traits');
const F=require(web+'/engine');

const SPECIES=Object.keys(T.HEX);

test('the comfortable temperature range follows each species: cold stat sets the floor, sun stat the ceiling',()=>{
 const expected={ridley:[38,67],bonbon:[38,65],neolbi:[41,69],bosong:[35,69],jureong:[41,63],superbum:[29,65],duri:[35,65],maria:[38,65],dico:[38,65],madi:[29,63]};
 assert.deepEqual(SPECIES.slice().sort(),Object.keys(expected).sort());
 for(const sp of SPECIES){
  const {lo,hi}=V.tempBand({species:sp,xp:0}),h=T.hex(sp,1);
  assert.deepEqual([lo,hi],expected[sp],sp);
  assert.equal(lo,35-3*(h.cold-3),sp);
  assert.equal(hi,65+2*(h.sun-3),sp);
  assert(lo<hi-20,sp+' keeps a real range');
 }
 // the species with every stat in the middle keeps the range every friend used to have
 assert.deepEqual({...V.tempBand({species:'duri',xp:0})},{...V.TEMPERATURE_BAND});
 // a point with no species (a place being scored, not a friend) keeps the common range
 assert.equal(V.tempBand({x:.5,y:.5}),V.TEMPERATURE_BAND);
 assert.equal(V.tempBand(undefined),V.TEMPERATURE_BAND);
});

test('a level that raises the cold or sun stat moves the temperature range with it; taste does not',()=>{
 for(const sp of SPECIES)for(const xp of [0,8,25,60,115,150]){
  const L=T.level(xp),h=T.hex(sp,L),b=V.tempBand({species:sp,xp});
  assert.deepEqual([b.lo,b.hi],[35-3*(h.cold-3),65+2*(h.sun-3)],sp+' '+xp);
 }
 const child={species:'ridley',xp:0,taste:{cold:2,sun:-2}};
 assert(T.validTaste('ridley',child.taste));
 assert.deepEqual({...V.tempBand(child)},{...V.tempBand({species:'ridley',xp:0})});
});

test('the label, the cold rule and the heat rule all read the same per-friend range',()=>{
 const s=F.create(0,3);s.started=true;s.environment.tutorialDone=true;
 const base=s.individuals[0];
 const friend=sp=>Object.assign(F.clone(base),{id:'t-'+sp,species:sp,active:true,xp:0,x:.5,y:.6});
 s.weather.kind='sun';s.weather.wind=0;
 for(const sp of SPECIES){
  const p=friend(sp),{lo,hi}=V.tempBand(p),W=F.WeatherCare||require(web+'/weather-care');
  for(let air=20;air<=85;air++){
   s.climate.T=air;
   const felt=W.feltAir(s,p),t=V.temperature(s,p);
   assert.equal(V.isCold(s,p),felt<lo,sp+' cold at '+air);
   if(t.value<lo)assert.equal(t.label,'추움',sp+' '+air);
   else if(t.value>hi)assert.equal(t.label,'더움',sp+' '+air);
   else assert.equal(t.label,'적정',sp+' '+air);
  }
 }
 // the same air is cold for one friend and comfortable for another
 const hardy=friend('superbum'),tender=friend('neolbi'),W=require(web+'/weather-care');
 let split=0;
 for(let air=20;air<=60;air++){s.climate.T=air;if(V.isCold(s,tender)&&!V.isCold(s,hardy))split++;assert(!(V.isCold(s,hardy)&&!V.isCold(s,tender)),'air '+air);void W;}
 assert(split>=8,'a band of air that only the tender friend finds cold: '+split);
});

test('water and nutrition are read through separate bands that still hold the same numbers',()=>{
 for(const sp of SPECIES)for(const xp of [0,8,60,150]){
  const p={species:sp,xp},w=V.band(p),n=V.band(p,'n'),L=T.level(xp),k=(L-1)*10/9;
  assert.deepEqual({...w},{...n},sp+' '+xp);
  assert.deepEqual([w.lo,w.hi,w.warnLo,w.warnHi,w.mid],[Math.round(35-k),Math.round(65+k),Math.round(35-k)+5,Math.round(65+k)-5,50],sp+' '+xp);
  const t=V.targets(p);
  assert.equal(t.band,w);assert.equal(t.nutritionBand,n);
  assert.equal(t.water.start,w.warnLo);assert.equal(t.nutrition.start,n.warnLo);
 }
});

test('the friend card draws the temperature bar with that friend\'s own range',()=>{
 const app=fs.readFileSync(web+'/forest-app.js','utf8');
 assert.match(app,/rangeStat\('체감온도',temp\.value,V\.tempBand\(p\),/);
 assert.match(app,/care\('영양',p\.nutrition,nutritionBand,/);
 assert.match(app,/care\('수분',p\.B,waterBand,/);
 // nothing outside vitals.js reads the common range for a friend any more
 for(const file of fs.readdirSync(web).filter(f=>f.endsWith('.js')&&f!=='vitals.js'))
  assert.equal(/TEMPERATURE_BAND/.test(fs.readFileSync(web+'/'+file,'utf8')),false,file);
});

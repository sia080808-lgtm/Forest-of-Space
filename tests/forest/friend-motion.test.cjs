const {test,before}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const web=path.resolve(__dirname,'../../app/src/main/assets/web');
const Rig=require(web+'/rig'),Species=require(web+'/species-rig');
const assets={},width=224,height=216;
const ctx=createCanvas(width,height).getContext('2d');

before(async()=>{
 for(const [key,file] of Object.entries(Rig.files)){
  if(/^(ellisii|species_|dico|willinckii|maria)/.test(key))assets[key]=await loadImage(path.join(web,file));
 }
});

function frame(opt,rect=[0,0,width,height],renderer=Rig){
 ctx.resetTransform();ctx.clearRect(0,0,width,height);
 ctx.translate(width/2,198);ctx.scale(.17,.17);ctx.translate(-627,-1065.9);
 renderer.draw(ctx,assets,Object.freeze({kind:'idle',expression:'neutral',phase:1.2,...opt}));
 return Buffer.from(ctx.getImageData(...rect).data);
}

// At this scale a stationary foot can shift by a pixel during breathing.
// Compare the lower contours of the two feet, ignoring all torso and leaf motion.
function stance(opt){
 const pixels=frame(opt,[0,176,width,40]);
 function floor(from,to){
  for(let y=39;y>=0;y--)for(let x=from;x<to;x++){
   if(pixels[(width*y+x)*4+3]>96)return y;
  }
  assert.fail(opt.species+' missing foot');
 }
 const left=floor(0,width/2),right=floor(width/2,width);
 return {split:left-right,ground:Math.max(left,right)};
}
for(const species of ['bonbon','bosong','jureong']){
 test(species+' steps alternately on a hurry to water and keeps the supporting foot planted',()=>{
  for(const kind of ['hurry','slow','walk','step','avoid','duck','run','idle']){
   const samples=Array.from({length:11},(_,i)=>stance({species,kind,phase:i/8}));
   const gap=samples.map(p=>p.split),ground=samples.map(p=>p.ground);
   if(kind==='idle')assert.ok(gap.every(d=>Math.abs(d)<=1),'no idle shuffle');
   else assert.ok(Math.min(...gap)<=-2&&Math.max(...gap)>=2,kind+' alternates feet');
   assert.ok(Math.max(...ground)-Math.min(...ground)<=2,kind+' stays grounded');
  }
 });
}

test('reduced motion holds the entire pose without freezing a raised foot halfway through a stride',()=>{
 for(const species of ['bonbon','bosong','jureong','duri','dico']){
  for(const kind of ['hurry','walk','groom']){
   const opt={species,kind,reduced:true};
   assert.ok(frame(opt).equals(frame({...opt,phase:3.81})),species+' '+kind);
   if(kind!=='groom'&&['bonbon','bosong','jureong'].includes(species)){
    assert.ok(Math.abs(stance(opt).split)<=1,species+' both feet down');
   }
  }
 }
});

for(const [species,young,face] of [
 ['bonbon',false,[117,121,42,28]],
 ['dico',false,[86,143,52,30]],
 ['dico',true,[86,143,52,30]]
]){
 test(species+(young?' young':'')+' expresses six moods with the face alone',()=>{
  const seen=new Map();
  for(const expression of ['neutral','happy','sad','focused','surprised','sleepy']){
   const pixels=frame({species,young,expression},face);
   for(const [other,base] of seen){
    let changed=0;
    for(let i=0;i<pixels.length;i+=4)if(Math.abs(pixels[i]-base[i])>30)changed++;
    assert.ok(changed>=5,expression+' and '+other+' look alike');
   }
   seen.set(expression,pixels);
  }
 });
}

test('Willinckii grooms with the dedicated arm and curled frond in the world rig',()=>{
 const opt={species:'duri',kind:'groom',phase:1.3,expression:'focused'};
 const actual=frame(opt);
 assert.ok(actual.equals(frame(opt,undefined,Species)),'world dispatch reaches the species gesture');
 assert.ok(!actual.equals(frame({...opt,kind:'idle'})),'gesture visible');
});

test('ladybird smile and silk tracking still take priority over everyday expressions',()=>{
 const ellisii={species:'bonbon',ladyGuest:{smile:true,draw(){}}};
 const smile=frame({...ellisii,expression:'sad'});
 assert.ok(smile.equals(frame(ellisii)));
 assert.ok(!smile.equals(frame({species:'bonbon',expression:'sad'})));
 for(const young of [false,true]){
  const dicoYoyo={focus:true,lookX:1.5,lookY:1.1,smile:.8,draw(){}};
  const dico={species:'dico',kind:'rest',young,expression:'sleepy',dicoYoyo};
  const watching=frame(dico);
  assert.ok(watching.equals(frame({...dico,expression:'happy'})));
  assert.ok(!watching.equals(frame({...dico,dicoYoyo:{...dicoYoyo,lookX:0,lookY:0}})));
  assert.ok(!watching.equals(frame({...dico,dicoYoyo:{...dicoYoyo,focus:false}})));
 }
});

test('Maria keeps both foot roots opaque when her focused pose tilts over the supporting leg',()=>{
 // Crop the ankle band at native rig resolution. The same joints used to
 // reach the water identify the middle of each ankle, before its step.
 const c=createCanvas(400,126).getContext('2d');
 for(const phase of [.196,.59,1.12,2.66]){
  const roots=[];
  c.resetTransform();c.clearRect(0,0,400,126);c.translate(200-627,-942);
  Rig.draw(c,assets,{species:'maria',kind:'walk',expression:'focused',phase,
   tap(ctx,side,x,y,joint){
    roots.push(ctx.getTransform().transformPoint({x,y:joint}));
   }
  });
  assert.equal(roots.length,2);
  for(const root of roots){
   const {data}=c.getImageData(Math.round(root.x)-8,Math.round(root.y)-26,17,45);
   for(let i=3;i<data.length;i+=4)assert.ok(data[i]>230,'gap above a foot at '+phase);
  }
 }
});

// Visual regression sheet from the game rig at a fixed scale per species.
'use strict';
const {createCanvas,loadImage}=require('@napi-rs/canvas'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'../app/src/main/assets/web')+'/';
const R=require(root+'rig'),H=require(root+'heredity'),E=require(root+'editions'),A=require(root+'coat-art');
(async()=>{
 const art={},sp=Object.keys(H.NATIVE);
 for(const [name,f] of Object.entries(R.files))art[name]=await loadImage(root+f);
 const out=process.argv[2]||'/tmp/coat';
 const draw=(p,k)=>{
  const im=createCanvas(750,750),g=im.getContext('2d');
  g.translate(380,600);g.scale(.27,.27);g.translate(-627,-1065.9);
  R.draw(g,A.forPet(art,p),{species:p.species,kind:'idle',phase:1,reduced:true,seed:0,leafState:0,expression:'neutral'});
  return im;
 };
 const rect=im=>{
  const d=im.getContext('2d').getImageData(0,0,750,750).data;let x=750,y=750,r=0,b=0;
  for(let i=3;i<d.length;i+=4)if(d[i]>15){let u=(i>>2)%750,v=(i>>2)/750|0;x=Math.min(x,u);y=Math.min(y,v);r=Math.max(r,u);b=Math.max(b,v);}
  return [x-2,y-2,r-x+5,b-y+5];
 };
 const sprites=[0,1].map(()=>createCanvas(10*175,9*159));
 for(const im of sprites){let g=im.getContext('2d');g.fillStyle='#fbf2e3';g.fillRect(0,0,im.width,im.height);}
 for(const [i,species] of sp.entries()){
  const p={id:'QA'+i,species,visualStage:3,coat:{body:'mid',bodyGene:'mid',leaf:[H.native(species),'grass']}};
  const [x,y,w,h]=rect(draw(p)),f=Math.min(164/w,146/h);
  for(const [j,edition] of [null,'basic',...E.keys].entries()){
   const body=H.BODY_PALETTE[i%5];
   const image=draw(edition==='basic'?{...p,coat:{body,bodyGene:body,leaf:[H.LEAVES[(i+3)%12],'grass'],tip:'cherry',vari:'speckle'}}:{...p,birthEdition:edition,blades:edition?E.expression(species,p.id+edition):undefined});
   let g=sprites[j>=10?1:0].getContext('2d'),row=j<2?0:j<10?j-1:j-9;
   if(j<2)g=sprites[j].getContext('2d');
   g.drawImage(image,x,y,w,h,175*i+(175-w*f)/2,row*159+(159-h*f)/2,w*f,h*f);
  }
  console.log(species);
 }
 sprites.forEach((im,i)=>fs.writeFileSync(out+i+'.jpg',im.toBuffer('image/jpeg',93)));
})();

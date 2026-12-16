// Bake the seasonal pigment into the original paper texture before loading the world.
const {writeFileSync}=require('node:fs');
const {join}=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const {World,BambooGrove}=require('../app/src/main/assets/web/engine');
const terrain=join(__dirname,'../app/src/main/assets/web/assets/forest/regions/bamboo-grove/terrain');
const palettes={
 spring:[0,4,-3,.98],
 summer:[-15,-7,-10,1.10],
 autumn:[6,-1,-9,1.02],
 winter:[-7,0,7,.86]
};
function ease(amount){
 const t=Math.min(1,Math.max(0,amount));
 return t*t*(3-2*t);
}
async function bake(){
 const image=await loadImage(join(terrain,'north-bamboo-floor.webp'));
 const width=Math.min(1280,image.width),height=Math.round(width*image.height/image.width);
 const canvas=createCanvas(width,height),c=canvas.getContext('2d');
 const band=World.BAMBOO_BAND,top=World.OLD_BAMBOO_TOP,soilSouth=-.10;
 for(const [season,[red,green,blue,saturation]] of Object.entries(palettes)){
  c.clearRect(0,0,width,height);
  c.drawImage(image,0,0,width,height);
  const pixels=c.getImageData(0,0,width,height),d=pixels.data;
  for(let y=0,i=0;y<height;y++){
   const wy=top+(y+.5)/height*(soilSouth-top);
   const trail=wy<World.NORTH_PATH.y0?BambooGrove.trailX(World.bambooY(wy)):World.bambooConnectorX(World.bambooY(wy));
   const fade=1-.88*ease((wy+.94)/.68);
   for(let x=0;x<width;x++,i+=4){
    if(d[i+3]===0)continue;
    const r=d[i],g=d[i+1],b=d[i+2],l=.26*r+.61*g+.13*b;
    const wx=band.x0+(x+.5)/width*(band.x1-band.x0);
    const amount=fade*(.40+.60*ease((Math.abs(wx-trail)-.15)/.40));
    d[i]=r+amount*(red+(r-l)*(saturation-1));
    d[i+1]=g+amount*(green+(g-l)*(saturation-1));
    d[i+2]=b+amount*(blue+(b-l)*(saturation-1));
   }
  }
  c.putImageData(pixels,0,0);
  writeFileSync(join(terrain,'north-bamboo-floor-'+season+'.webp'),await canvas.encode('webp',86));
 }
}
bake().catch(error=>{console.error(error);process.exitCode=1;});

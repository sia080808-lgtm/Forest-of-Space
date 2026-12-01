'use strict';
importScripts('tree-wind-willow.js','tree-wind-branches.js');

// Work on one job at a time. The scene receives one GPU-friendly sheet, never raw pixel buffers.
self.onmessage=({data:{key,type,cell,strength,direction,asset,count,fps,start}})=>{
 try{
  const rig=type==='willow'?self.ForestWillowWind:self.ForestBranchWind;
  const padX=rig.padX,padY=rig.padY,sourceW=asset.width/2,sourceH=asset.height/2;
  const width=sourceW+padX*2,height=sourceH+padY*2;
  const tileW=Math.round(width*.72),tileH=Math.round(height*.72);
  const cols=Math.min(count,Math.floor(2048/tileW));
  const sheet=new OffscreenCanvas(tileW*cols,tileH*Math.ceil(count/cols));
  const g=sheet.getContext('2d');g.imageSmoothingQuality='high';
  for(let i=0;i<count;i++){
   const frame=rig.frame(asset,cell,strength,start+i/fps,direction,type);
   g.drawImage(frame,(i%cols)*tileW,Math.floor(i/cols)*tileH,tileW,tileH);
  }
  const bitmap=sheet.transferToImageBitmap();
  self.postMessage({key,bitmap,width,height,sourceW,sourceH,padX,padY,tileW,tileH,cols},[bitmap]);
 }catch{
  self.postMessage({key,failed:true});
 }finally{
  asset.close();
 }
};

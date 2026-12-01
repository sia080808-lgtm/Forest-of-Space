'use strict';
importScripts('tree-wind-willow.js','tree-wind-branches.js');

// Small frame bitmaps avoid cropping and uploading a large texture for each tree draw.
self.onmessage=({data:{key,type,cell,strength,direction,asset,count,fps,start}})=>{
 const frames=[];
 try{
  const rig=type==='willow'?self.ForestWillowWind:self.ForestBranchWind;
  const padX=rig.padX,padY=rig.padY,sourceW=asset.width/2,sourceH=asset.height/2;
  const width=Math.round((sourceW+padX*2)*.72),height=Math.round((sourceH+padY*2)*.72);
  const tile=new OffscreenCanvas(width,height);
  const g=tile.getContext('2d');g.imageSmoothingQuality='high';
  for(let i=0;i<count;i++){
   const frame=rig.frame(asset,cell,strength,start+i/fps,direction,type);
   g.clearRect(0,0,width,height);
   g.drawImage(frame,0,0,width,height);
   frames.push(tile.transferToImageBitmap());
  }
  self.postMessage({key,frames,sourceW,sourceH,padX,padY},frames);
 }catch{
  for(const frame of frames)frame.close();
  self.postMessage({key,failed:true});
 }finally{
  asset.close();
 }
};

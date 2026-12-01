'use strict';
importScripts('tree-wind.js','tree-wind-willow.js','tree-wind-branches.js');

// Trim transparent padding before the renderer caches each texture.
function trim(frame){
 const {width,height}=frame;
 const alpha=frame.getContext('2d').getImageData(0,0,width,height).data;
 let left=width,top=height,right=-1,bottom=-1;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  if(!alpha[(y*width+x)*4+3])continue;
  left=Math.min(left,x);right=Math.max(right,x);
  top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 if(right<0)return {left:0,top:0,width:1,height:1};
 left=Math.max(0,left-1);top=Math.max(0,top-1);
 right=Math.min(width-1,right+1);bottom=Math.min(height-1,bottom+1);
 return {left,top,width:right-left+1,height:bottom-top+1};
}
self.onmessage=async({data:{key,type,cell,strength,direction,maxWidth,asset,count,fps,start}})=>{
 const frames=[];
 try{
  const rig=type==='willow'?self.ForestWillowWind:self.ForestBranchWind;
  const nativeW=asset.width/2,nativeH=asset.height/2;
  const sourceW=Math.min(maxWidth??nativeW,nativeW),sourceH=Math.round(nativeH*sourceW/nativeW);
  for(let i=0;i<count;i++){
   const frame=rig.frame(asset,cell,strength,start+i/fps,direction,type,sourceW,sourceH);
   const padX=(frame.width-sourceW)/2,padY=(frame.height-sourceH)/2;
   const {left,top,width,height}=trim(frame);
   const bitmap=await createImageBitmap(frame,left,top,width,height);
   frames.push({bitmap,left:left-padX,top:top-padY});
  }
  self.postMessage({key,frames,sourceW,sourceH},frames.map(frame=>frame.bitmap));
 }catch{
  for(const {bitmap} of frames)bitmap.close();
  self.postMessage({key,failed:true});
 }finally{
  asset.close();
 }
};

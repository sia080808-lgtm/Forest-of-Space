'use strict';
importScripts('heredity.js','editions.js','coat-art.js');
self.onmessage=({data})=>{
 const {input,name,role,paint,tile}=data;
 try{
  // Tile coordinates also identify the unfolding pose. The input is cropped
  // before transfer, so sample at the origin but retain its original pose.
  const result=ForestCoatArt.bake(input,name,role,paint,tile);
  const image=result.transferToImageBitmap();
  self.postMessage({image},[image]);
 }catch{
  // Retry through the regular main-thread path on unsupported canvas APIs.
  self.postMessage({image:null});
 }finally{input.close();}
};

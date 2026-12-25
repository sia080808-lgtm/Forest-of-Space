'use strict';
importScripts('heredity.js','editions.js','coat-art.js');
self.onmessage=event=>{
 // A dedicated worker receives messages directly from its creator. Browsers
 // may leave origin empty on this channel. Reject foreign or synthetic events.
 if(!event.isTrusted||event.target!==self)return;
 if(event.origin!==''&&event.origin!==self.location.origin)return;
 const {input,name,role,paint,tile}=event.data;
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

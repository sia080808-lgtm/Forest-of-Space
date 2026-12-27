// Preview only. The game renders living bamboo with scene.drawFallenCulm.
(function(root){
 const dry='bamboo-drying',litter='bamboo-leaf-litter';
 // Game scenes are rendered with the original camera, with no UI. A log is already
 // rendered at its real pivot. Never put a separate material icon on top.
 const scenes={
  [dry]:{image:'dryView',span:378/512.5,stem:187,age:1800},
  [litter]:{image:'litterView',span:378/512.5,stem:244,age:4320}
 };
 // Nominal widths in units of the moss garden. Candidate artwork only.
 const widths={'old-log':.26,'moss-log':.26,fungi:.26,stump:.112,'stump-shoot':.112,
  'new-shoot':.115,wood:.126,fork:.154,vine:.185,grass:.145,'bamboo-bundle':.49,
  leaf:.065,water:.18,drying:.18,earth:.18,shoot:.062,mellow:.145};
 function placement(key,w,h){
  if(Object.hasOwn(scenes,key))return {scene:scenes[key].image};
  if(!Object.hasOwn(widths,key))throw Error('Missing scale: '+key);
  // The background uses center / cover, rendered at span=1, 756 × 1200.
  return {px:widths[key]*Math.max(w,h*756/1200)};
 }
 const api={dry,litter,scenes,widths,placement};
 if(typeof module==='object')module.exports=api;else root.SignsPreview=api;
})(globalThis);

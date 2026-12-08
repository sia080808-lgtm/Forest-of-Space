'use strict';

// Use the same world rules as the page, including the Android creek flag.
if(new URLSearchParams(self.location.search).has('android'))self.RidleyNative={};
importScripts(
 'waterway.js','world.js','trees.js','leaf-state.js','neolbi-motion.js','neolbi.js','superbum.js',
 'shelter.js','spatial.js','traits.js','warm-stone.js','vitals.js','weather-care.js','social.js',
 'environment.js','visit-sites.js','recruitment.js','litter.js','creatures.js','objects.js',
 'skills.js','lily-boat.js','friendship.js','shore-swim.js','after-rain.js','sunlight.js',
 'first-life.js','hangouts.js','lake-leaves.js','lake-fish.js','shore-bird.js','meadow-butterfly.js',
 'meadow-seasons.js','south-neighbors.js','quiet-social.js','place-memories.js','creek-neighbors.js',
 'engine.js','world-tick.js'
);

let world=null,worldId=null;
self.onmessage=({data})=>{
 const {id,resume,state,savedAt,view,options}=data;
 try{
  const from=state||(resume===worldId?world:null);
  if(!from)throw Error('Missing starting world');
  from.savedAt=savedAt;
  const start=performance.now();
  const next=ForestWorldTick.step(Forest,from,view,options);
  const sameWaterway=next.world?.waterway===from.world?.waterway;
  world=next;worldId=id;
  self.postMessage({id,next,sameWaterway,ms:performance.now()-start});
 }catch(error){
  world=null;worldId=null;
  self.postMessage({id,error:String(error?.message||error)});
 }
};

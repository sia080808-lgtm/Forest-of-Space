// Install the map before world.js in both the game and the wallpaper simulation.
// Old maps use the same world modules without this layout. Keep source IDs stable.
(function(root){
 'use strict';
 const depth=1.28,north=-.43,south=3.02;
 const mapY=y=>y<north?north+(y-north)*depth/3:y>south?south+(y-south)*depth/2:y;
 const sourceY=y=>y<north?north+(y-north)*3/depth:y>south?south+(y-south)*2/depth:y;
 // Native stands, keyed by culm ID. Width and height retain the original artwork ratio.
 const groves=new Map([
 [1,[1.8055,-0.4895,0.29201230228471,0.318]],
 [15,[1.9941,-0.6367,0.5167033997655335,0.432]],
 [16,[0.0241,-0.5049,0.44924088050314465,0.386]],
 [18,[0.1555,-0.597,0.514344062753584,0.415]],
 [24,[3.0032,-0.8742,0.5030175438596493,0.56]],
 [26,[1.1189,-1.3544,0.6784754901960784,0.61]],
 [41,[2.0512,-0.8551,0.4708730563935948,0.448]],
 [43,[-0.037,-0.6001,0.6199400608756731,0.474]],
 [44,[-0.2028,-0.6675,0.5932809595202398,0.484]],
 [52,[1.8151,-0.5832,0.5686989601826021,0.532]],
 [55,[-0.1333,-0.7331,0.5525547368421053,0.542]],
 [60,[2.3879,-0.8637,0.5866403957693619,0.433]],
 [63,[3.2241,-0.9439,0.7265400714650333,0.542]],
 [64,[0.2359,-1.1134,0.6468391719745223,0.531]],
 [65,[1.1124,-1.2032,0.5583509749303622,0.464]],
 [67,[0.1876,-0.9662,0.5538204763597583,0.561]],
 [71,[0.3944,-1.0867,0.45530802603036874,0.431]],
 [82,[2.0119,-0.5696,0.656735935302391,0.499]],
 [89,[2.5878,-1.1823,0.45799228224917304,0.436]],
 [94,[2.7714,-1.3069,0.5781578472639808,0.433]],
 [103,[2.9661,-1.4045,0.43423486619901275,0.397]],
 [104,[2.0706,-0.6787,0.6139768222018909,0.545]],
 [106,[2.8378,-1.4064,0.42043472480723215,0.459]],
 [109,[0.9688,-1.4252,0.31963688212927754,0.312]],
 [115,[0.719,-1.2954,0.5471835026897788,0.563]],
 [116,[2.8812,-1.5574,0.2932183381088825,0.298]],
 [124,[2.8393,-1.4854,0.3302275148856158,0.297]],
 [129,[1.9151,-0.5883,0.37194542297196725,0.332]],
 [148,[-0.1386,-0.55,0.2467,0.2189]],
 [156,[2.2588,-0.6694,0.44934032846715327,0.417]],
 [157,[0.3164,-0.8979,0.5417366666666666,0.491]],
 [171,[3.1355,-0.8304,0.6755768194070081,0.526]],
 [189,[1.8742,-0.6607,0.4388334771354616,0.384]],
 [201,[0.1242,-0.7259,0.5671800837598884,0.522]],
 [205,[0.6657,-1.364,0.6660169082125604,0.515]],
 [206,[0.4576,-0.8944,0.6361012773722629,0.453]],
 [219,[2.3594,-0.9427,0.636252774352651,0.478]],
 [220,[1.0361,-1.2701,0.636098969072165,0.547]],
 [223,[0.9729,-1.1945,0.7520748109828889,0.564]],
 [235,[2.9963,-0.9512,0.5464338235294117,0.445]],
 [241,[2.2602,-0.8559,0.23800000000000002,0.2112]],
 [262,[0.2691,-1.0384,0.680870090634441,0.52]],
 [263,[1.4213,-1.4609,0.5632911392405063,0.534]],
 [270,[3.1058,-1.0036,0.690655290102389,0.522]],
 [276,[2.866,-1.1983,0.4998162162162162,0.467]],
 [283,[0.7908,-1.2083,0.2364,0.2098]],
 [298,[0.5437,-1.1666,0.5447400611620794,0.47]],
 [301,[1.2728,-1.5131,0.5194183232497839,0.493]],
 [302,[2.5799,-1.285,0.7649808153477219,0.597]],
 [306,[0.305,-1.2083,0.5587767230705737,0.542]],
 [321,[2.9282,-1.2995,0.5299782190903267,0.412]],
 [328,[0.8568,-1.2873,0.6208036649214661,0.548]],
 [331,[2.6958,-1.2292,0.2459,0.2182]],
 [336,[0.8158,-1.4215,0.5733018230925051,0.53]],
 [338,[0.5295,-1.3068,0.706421052631579,0.54]],
 [356,[2.5572,-1.4827,0.6421933256616801,0.562]],
 [361,[1.9456,-0.5134,0.6377547169811321,0.494]],
 [364,[0.6216,-1.2293,0.5801234567901233,0.508]],
 [370,[2.7182,-1.4519,0.6620924321201617,0.497]],
 [387,[1.4877,-1.5868,0.4778259629101284,0.412]],
 [407,[1.3626,-1.5946,0.40793112244897956,0.353]],
 [410,[1.2467,-1.6344,0.36066055045871565,0.336]],
 [1004,[2.6404,-1.3883,0.47436800000000007,0.436]],
 [1006,[1.6759,-1.5018,0.25803513480184487,0.22907948757266058]],
 [1008,[2.6476,-1.5658,0.4591360000000001,0.422]],
 [1016,[0.7066,-1.0692,0.529856,0.487]],
 [1028,[2.1716,-0.7574,0.31769600000000003,0.292]],
 [1033,[2.5094,-0.8027,0.7330560000000002,0.498]],
 [1038,[2.3933,-0.7082,0.2658533291686408,0.2360203561511371]],
 [1043,[2.1088,-0.5967,0.7801600000000002,0.53]],
 [1045,[0.2005,-0.5076,0.672704,0.457]],
 [1051,[2.0265,-0.7701,0.722752,0.491]]
]);
 const beds=[
 [.12,2.87,.18,.09,3,.133],[.80,2.91,.164,.072,5,.19],[2.28,2.89,.236,.10,6,.205],
 [.04,3.46,.26,.15,9,.282],[.57,3.49,.245,.119,8,.261],
 [1.36,3.26,.345,.126,9,.24],[1.96,3.60,.266,.141,11,.30],
 [2.945,3.417,.293,.181,12,.293],[2.66,3.49,.21,.12,6,.27],
 [.307,4.074,.339,.149,11,.322],[.61,4.144,.229,.133,5,.302],
 [1.397,4.05,.275,.112,7,.303],[2.35,4.136,.209,.112,5,.29],
 [2.945,4.119,.253,.119,7,.295]];
 const seats=[[.886,-.799],[2.19,-1.342]];
 const oldSeats=[[.8964854149276515,-.94],[2.0012596867446506,-2.67]];
 function upgrade(s){
  const w=s.world;
  if(!w||w.compactRegions)return;
  // Only world positions move. Do not rescale sprite dimensions, local offsets, or stats.
  const seen=new Set();
  function visit(q){
   if(!q||typeof q!=='object'||seen.has(q))return;
   seen.add(q);
   for(const [x,y] of [['x','y'],['tx','ty'],['fromX','fromY'],['toX','toY'],['x0','y0'],['x1','y1']]){
    if(Number.isFinite(q[x])&&Number.isFinite(q[y]))q[y]=mapY(q[y]);
   }
   for(const v of Object.values(q))visit(v);
  }
  for(const q of w.bambooBenches??[]){
   const i=oldSeats.findIndex(([x,y])=>Math.abs(q.x-x)<1e-6&&q.y===y);
   if(i>=0){[q.x,q.y]=seats[i];seen.add(q);}
  }
  // Match untouched landmarks to the designed clearings. Keep player
  // placements within the walkable margins of the shortened regions.
  function landmark(q,x,y,targetX,targetY){
   if(!q)return;
   if(q.x===x&&q.y===y){q.x=targetX;q.y=targetY;seen.add(q);}
   else{visit(q);q.y=Math.max(3.34,Math.min(4.18,q.y));}
  }
  landmark(w.fortressRuins?.['fortress-wall'],.39,3.46,.39,3.38);
  landmark(w.fortressRuins?.['fortress-steps'],2.60,4.57,2.60,4.085);
  landmark(w.meadowRuin,1.58,4.18,1.58,3.73);
  const homes=new Map();
  for(const q of [...(s.shelters?.facilities??[]),...(s.shelters?.stored??[])]){
   if(q.y>=north)continue;
   const before=q.y;
   q.y=Math.max(-1.48,mapY(before));
   homes.set(q.id,q.y-before);
   seen.add(q);
  }
  // Seats are local to their shelter. Translate the occupant and the seat
  // together instead of shortening the distance between them and the door.
  for(const pet of s.individuals??[]){
   const seat=pet.shelter,dy=homes.get(seat?.facilityId);
   if(dy===undefined)continue;
   if(seat.phase==='restingInside')pet.y+=dy;
   if(Number.isFinite(seat.y))seat.y+=dy;
   if(seat.exitPoint)seat.exitPoint.y+=dy;
   seen.add(seat);
   if(seat.phase==='restingInside'){
    for(const value of Object.values(pet))visit(value);
    seen.add(pet);
   }
  }
  for(const q of [s.patches,s.shelters,s.spring,s.objects,s.individuals,s.trailMemories,s.placeMemories,s.snowPlay])visit(q);
  // Worn paths store the ground coordinate in 1/1600 units rather than {x,y}.
  for(const row of s.wornGrass??[])if(Array.isArray(row)&&Number.isSafeInteger(row[1]))
   row[1]=Math.round(mapY(row[1]/1600)*1600);
  for(const q of [...(s.patches??[]),...(s.objects?.stored??[])])if(q.y<north)q.y=Math.max(-1.55,q.y);
  for(const q of s.objects?.springCopies??[])if(q.y<north)q.y=Math.max(-1.53,q.y);
  for(const key of ['bambooFerns','bambooShoots','bambooRegrowth','bambooSpring','bambooBenches',
    'bambooDecor','meadowDecor','bambooCycle','bambooLife','trees','neighborObservations','meadowPuddles',
    'meadowGobi','meadowRuin','fortressRuins','silvergrassPlants','silvergrassReplanted','silvergrassGobiSites',
    'groundPuddles','meadowButterfly'])visit(w[key]);
  for(const q of w.bambooFerns??[])q.y=Math.max(-1.56,q.y);
  for(const q of w.trees??[])if(q.y>south)q.y=Math.max(3.03,Math.min(4.08,q.y));
  const clampY=(p,lo,hi)=>{if(Number.isFinite(p?.y))p.y=Math.max(lo,Math.min(hi,p.y));};
  for(const q of s.individuals??[]){
   if(q.shelter?.phase!=='restingInside')clampY(q,-1.56,4.21);
   if(q.stroll?.windMeadow)q.stroll.y=3.992;
  }
  for(const q of w.meadowPuddles??[])clampY(q,3.02+1.12*q.ry+.001,4.21-1.12*q.ry-.001);
  const life=w.bambooLife,d=life?.dudeogi;
  for(const q of life?.stick??[])clampY(q,-1.65,-.49);
  for(const q of [...(life?.mouse??[]),...(life?.tracks??[]),...(life?.hides??[])]){
   for(const point of [q,q.leg,q.goal])clampY(point,-1.65,-.452);
  }
  for(const q of [d,d?.from,...(d?.route??[])])clampY(q,-1.59,-.465);
  clampY(d?.used,-1.56,4.21);
  for(const q of [...(w.silvergrassPlants??[]),...Object.values(w.silvergrassReplanted??{}),
    ...(w.silvergrassGobiSites?.sites??[])]){
   q.y=Math.max(3.11,Math.min(4.21,q.y));
   if(Math.abs(q.x-1.58)<=.54&&Math.abs(q.y-3.73)<=.1)q.y=q.y<3.73?3.62:3.84;
  }
  for(const e of s.events??[])visit(e.viewPoint);
  w.compactRegions=1;
  return true;
 }
 root.ForestRegionLayout=Object.freeze({depth,mapY,sourceY,groves,beds,seats,upgrade});
})(globalThis);

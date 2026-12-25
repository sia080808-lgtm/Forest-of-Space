(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestHeredity=api;})(globalThis,function(){
'use strict';
/* SRS v2.40 모색 유전(HD-08~11). 겉모습 기록만 다룬다 — 수분·영양·기운과 종족값은 건드리지 않는다.
   난수를 쓰지 않는다. 모든 갈림은 아이 id의 해시로 정해서 같은 저장은 늘 같은 아이를 기른다.
   보이는 값을 저장에 적어 두므로, 뒤에 확률이나 해시를 고쳐도 이미 있는 친구는 변하지 않는다. */
const BODIES=Object.freeze(['pale','mid','brown']);
const RARE_BODIES=Object.freeze(['porcelain','ebony','peach']);
const BODY_PALETTE=Object.freeze(['cream','pale','mid','brown','russet',...RARE_BODIES]);
const BODY_NAMES=Object.freeze({cream:'크림빛',pale:'연두빛',mid:'갈색',brown:'짙은 갈색',russet:'적갈색',porcelain:'백자빛',ebony:'흑단빛',peach:'복숭아빛'});
const COMMON=Object.freeze(['deep','grass','red']);
const LAND=Object.freeze(['teal','silver','bamboo']);
const LEAVES=Object.freeze([...COMMON,'olive','lime','teal','silver','bamboo','slate','plum','gold','pink']);
const LEAF_NAMES=Object.freeze({deep:'짙은 초록',grass:'풀빛',red:'적갈빛',olive:'올리브빛',lime:'연둣빛',teal:'청록빛',silver:'은빛',bamboo:'대잎빛',slate:'청회빛',plum:'자줏빛',gold:'황금빛',pink:'분홍빛'});
// Shared swatches for the notebook, sprouts and the world renderer.
const BODY_CHIP=Object.freeze({cream:'#dfc99f',pale:'#98a66e',mid:'#675746',brown:'#463330',russet:'#935341',porcelain:'#f1e5ce',ebony:'#28222e',peach:'#e6a08a'});
const LEAF_CHIP=Object.freeze({deep:'#477253',grass:'#c3b974',red:'#b26046',olive:'#838546',lime:'#96c46f',
 teal:'#44998c',silver:'#a2b3aa',bamboo:'#89a344',slate:'#637f9b',plum:'#885977',gold:'#d89a37',pink:'#d88388'});
// 종 고유색(초안): 기존 친구의 보이는 잎색은 늘 이 값이고, 그 색인 친구의 그림은 지금과 같다.
const NATIVE=Object.freeze({ridley:'grass',bonbon:'deep',neolbi:'deep',bosong:'grass',jureong:'grass',duri:'grass',superbum:'deep',maria:'deep',dico:'red',madi:'grass'});
// 땅의 빛(HD-09): 이끼숲과 남쪽 숲에는 없다.
const AREA_LIGHT=Object.freeze({lakeshore:'teal',creek:'teal',meadow:'silver',lower:'bamboo'});
const LIGHT_CHANCE=Object.freeze([.06,.12,.20]);
const TIPS=Object.freeze({cherry:'분홍 기',willow:'물빛',zelkova:'황금빛'});
const TIP_CHIP=Object.freeze({cherry:'#e3a9b4',willow:'#9fc7cf',zelkova:'#d9b65a'});
const VARI=Object.freeze(['speckle','carrier']);
// 전부 초안이다(HD-16). 출생 속도를 잰 뒤 정한다.
const BODY_SHIFT=.08,FOUNDER_NATIVE=.60,VARI_BASE=.06,VARI_PARENT=.27,VARI_CARRIER=.07;
function hash(str){let h=2166136261;for(const c of String(str))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
// xorshift 한 번으로 섞어, 꼬리표만 다른 굴림끼리 서로 닮지 않게 한다.
function roll(id,tag){let x=hash(id+'\u0001'+tag)||1;x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;}
const pick=(id,tag,list)=>list[Math.min(list.length-1,Math.floor(roll(id,tag)*list.length))];
const native=species=>NATIVE[species]??'grass';
const rank=color=>COMMON.includes(color)?0:1;
// The first Ridley has no pattern. A forest's id is independent of simulation RNG.
function starter(id){
 const [body,shown]=pick(id,'start',[['mid','grass'],['pale','deep'],['brown','red']]);
 return {body,bodyGene:body,leaf:[shown,pick(id,'leaf-hidden',COMMON)]};
}
function founder(id,species){
 const r=roll(id,'body'),body=r<.4?'mid':r<.6?'brown':r<.8?'pale':r<.92?'russet':'cream';
 const home=native(species),q=roll(id,'leaf');
 const shown=q<FOUNDER_NATIVE?home:q<.90?pick(id,'leaf-other',COMMON.filter(c=>c!==home)):pick(id,'field',['olive','lime']);
 const bodyGene=roll(id,'carrier')<.06?pick(id,'rare-body',RARE_BODIES):body;
 const coat={body,bodyGene,leaf:[shown,pick(id,'leaf-hidden',COMMON)]};
 if(roll(id,'first-speckle')<.05)coat.vari='speckle';
 return coat;
}
// 이미 살고 있던 친구(D7·D8): 겉은 그대로 두고 숨은 잎색과 몸통 기질만 정한다.
function legacy(p,parent){
 const from=valid(parent?.coat)?parent.coat:null;   // 부모 기록이 고리 지거나 깨져 있어도 던지지 않는다
 const gene=from?.bodyGene??pick(p.id,'body',BODIES);
 const hidden=from&&roll(p.id,'leaf-parent')<.5?from.leaf[1]:pick(p.id,'leaf-hidden',COMMON);
 return {body:'mid',bodyGene:gene,leaf:[native(p.species),COMMON.includes(hidden)?hidden:pick(p.id,'leaf-hidden',COMMON)]};
}
/* 숲에서 태어난 아이. 몸통은 포자낭을 맺은 부모의 기질에서, 잎색 둘은 부모와 상대에게서 하나씩.
   흔한 색이 땅의 빛을 덮고, 같은 무리끼리는 아이 id가 정한다. 땅의 빛은 숨은 쪽에만 들어온다. */
function inherit(child,parent,mate,{area,adapt=0,tree,salt=''}={}){
 // 굴림은 아이 id와 숲의 소금(기기 id)으로 정한다. 소금이 없으면 어느 숲에서나 n번째 아이가 같은 빛깔로 태어난다.
 const id=salt?child+'\u0002'+salt:child;
 const from=valid(parent?.coat)?parent.coat:legacy(parent??{id:child,species:undefined}),other=mate?valid(mate.coat)?mate.coat:legacy(mate):from;
 // A hidden rare gene can come from either parent. Keep it latent unless it expresses.
 const carriers=[from,...(mate?[other]:[])].filter(c=>RARE_BODIES.includes(c.bodyGene));
 const donor=carriers.length?pick(id,'rare-parent',carriers):null;
 const base=RARE_BODIES.includes(from.bodyGene)?(RARE_BODIES.includes(from.body)?'mid':from.body):from.bodyGene;
 let body=base;
 if(roll(id,'body-shift')<BODY_SHIFT){
  if(base==='cream')body='pale';
  else if(base==='russet')body='brown';
  else body=base==='mid'?pick(id,'body-way',['pale','brown']):'mid';
 }
 let bodyGene=body;
 if(donor){
  const rate=donor.body===donor.bodyGene ? .25 : .10;
  const chance=roll(id,'reveal-body');
  if(chance<.50)bodyGene=donor.bodyGene;
  if(chance<rate)body=bodyGene;
 }
 // 두 굴림의 꼬리표가 끝 글자만 다르면('leaf-a'·'leaf-b') 서로 닮아 네 조합이 26.7/23.3%로 기울었다(1.3.206).
 const a=from.leaf[roll(id,'leaf-a')<.5?0:1],b=other.leaf[roll(id,'mate-leaf')<.5?0:1];
 const first=rank(a)<rank(b)||rank(a)===rank(b)&&roll(id,'leaf-show')<.5;
 const leaf=first?[a,b]:[b,a];
 const light=AREA_LIGHT[area],level=Math.min(2,Math.max(0,adapt|0));
 const touched=!!light&&roll(id,'land')<LIGHT_CHANCE[level];
 if(touched)leaf[1]=light;
 const coat={body,bodyGene,leaf};
 if(Object.hasOwn(TIPS,tree))coat.tip=tree;
 const chance=VARI_BASE+(from.vari==='speckle'?VARI_PARENT:from.vari==='carrier'?VARI_CARRIER:0);
 const speckle=roll(id,'vari')<chance;
 if(speckle)coat.vari='speckle';
 else if(from.vari)coat.vari='carrier';
 return {coat,speckle,touched};
}
// A new spore can show a mutation. Keep the hidden allele and any tree marking.
// An unusual inherited colour need not wait for two recessive parents.
function express(coat,child,salt,touched){
 const id=child+'|'+salt+'|bloom';
 if(!RARE_BODIES.includes(coat.bodyGene)){
  // Older gardens with no remaining visitors can still start a rare line.
  if(roll(id,'new-body')<.003)coat.body=coat.bodyGene=pick(id,'mutation',RARE_BODIES);
  else if(roll(id,'body')<.10)coat.body=coat.bodyGene=pick(id,'wood',['cream','russet']);
 }
 const leaf=coat.leaf;
 if(!touched&&rank(leaf[1])>rank(leaf[0])&&roll(id,'recessive')<.22)leaf.reverse();
 const q=roll(id,'pigment');
 if(q<.035)leaf[0]=pick(id,'rare',['gold','pink']);
 else if(q<.15)leaf[0]=pick(id,'hills',['slate','plum']);
 else if(q<.32)leaf[0]=pick(id,'field',['olive','lime']);
 return coat;
}
function valid(coat){
 return !!coat&&typeof coat==='object'&&!Array.isArray(coat)&&BODY_PALETTE.includes(coat.body)&&BODY_PALETTE.includes(coat.bodyGene)&&
  Array.isArray(coat.leaf)&&coat.leaf.length===2&&coat.leaf.every(c=>LEAVES.includes(c))&&
  (coat.tip===undefined||Object.hasOwn(TIPS,coat.tip))&&(coat.vari===undefined||VARI.includes(coat.vari))&&
  Object.keys(coat).every(k=>['body','bodyGene','leaf','tip','vari'].includes(k));
}
// 기존 저장 이전: 부모부터 차례로 채운다. 이미 적힌 모색은 건드리지 않는다.
function migrate(individuals){
 const byId=new Map(individuals.map(p=>[p.id,p])),done=new Set();
 const fill=p=>{
  if(done.has(p.id))return;
  done.add(p.id);
  const parent=p.parentId?byId.get(p.parentId):null;
  if(parent)fill(parent);
  if(!valid(p.coat))p.coat=legacy(p,parent);
 };
 for(const p of individuals)fill(p);
}
const bodyName=k=>BODY_NAMES[k]??BODY_NAMES.mid;
const leafName=k=>LEAF_NAMES[k]??LEAF_NAMES.grass;
// 겉이 종 고유 그대로인지: 월드 그림을 물들이는 단계가 오면 이 값이 참인 친구는 손대지 않는다.
const plain=p=>!p?.birthEdition&&(!p?.coat||p.coat.body==='mid'&&p.coat.leaf[0]===native(p.species)&&!p.coat.tip&&p.coat.vari!=='speckle');
return Object.freeze({BODIES,BODY_PALETTE,RARE_BODIES,BODY_NAMES,COMMON,LAND,LEAVES,LEAF_NAMES,BODY_CHIP,LEAF_CHIP,NATIVE,AREA_LIGHT,LIGHT_CHANCE,TIPS,TIP_CHIP,VARI,
 BODY_SHIFT,FOUNDER_NATIVE,VARI_BASE,VARI_PARENT,VARI_CARRIER,
 hash,roll,native,rank,starter,founder,legacy,inherit,express,valid,migrate,bodyName,leafName,plain});
});

(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestHeredity=api;})(globalThis,function(){
'use strict';
/* SRS v2.40 모색 유전(HD-08~11). 겉모습 기록만 다룬다 — 수분·영양·기운과 종족값은 건드리지 않는다.
   난수를 쓰지 않는다. 모든 갈림은 아이 id의 해시로 정해서 같은 저장은 늘 같은 아이를 기른다.
   보이는 값을 저장에 적어 두므로, 뒤에 확률이나 해시를 고쳐도 이미 있는 친구는 변하지 않는다. */
const BODIES=Object.freeze(['pale','mid','brown']);
// First-generation and legacy friends retain their three original body genes.
const BODY_PALETTE=Object.freeze(['cream','pale','mid','brown','russet']);
const BODY_NAMES=Object.freeze({cream:'크림빛',pale:'연두빛',mid:'갈색',brown:'짙은 갈색',russet:'적갈색'});
const COMMON=Object.freeze(['deep','grass','red']);
const LAND=Object.freeze(['teal','silver','bamboo']);
const LEAVES=Object.freeze([...COMMON,'olive','lime','teal','silver','bamboo','slate','plum','gold','pink']);
const LEAF_NAMES=Object.freeze({deep:'짙은 초록',grass:'풀빛',red:'적갈빛',olive:'올리브빛',lime:'연둣빛',teal:'청록빛',silver:'은빛',bamboo:'대잎빛',slate:'청회빛',plum:'자줏빛',gold:'황금빛',pink:'분홍빛'});
// Shared swatches for the notebook, sprouts and the world renderer.
const BODY_CHIP=Object.freeze({cream:'#dfc99f',pale:'#98a66e',mid:'#675746',brown:'#463330',russet:'#935341'});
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
const BODY_SHIFT=.08,FOUNDER_NATIVE=.70,VARI_BASE=.03,VARI_PARENT=.27,VARI_CARRIER=.07,VARI_PITY=.005,VARI_PITY_MAX=.10;
function hash(str){let h=2166136261;for(const c of String(str))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
// xorshift 한 번으로 섞어, 꼬리표만 다른 굴림끼리 서로 닮지 않게 한다.
function roll(id,tag){let x=hash(id+'\u0001'+tag)||1;x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;}
const pick=(id,tag,list)=>list[Math.min(list.length-1,Math.floor(roll(id,tag)*list.length))];
const native=species=>NATIVE[species]??'grass';
const rank=color=>COMMON.includes(color)?0:1;
// 새로 영입하는 1세(HD-10): 몸통은 세 단계 가운데 하나이고 기질과 겉이 같다.
function founder(id,species){
 const body=pick(id,'body',BODIES),home=native(species);
 const shown=roll(id,'leaf')<FOUNDER_NATIVE?home:pick(id,'leaf-other',COMMON.filter(c=>c!==home));
 return {body,bodyGene:body,leaf:[shown,pick(id,'leaf-hidden',COMMON)]};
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
function inherit(child,parent,mate,{area,adapt=0,tree,miss=0,salt=''}={}){
 // 굴림은 아이 id와 숲의 소금(기기 id)으로 정한다. 소금이 없으면 어느 숲에서나 n번째 아이가 같은 빛깔로 태어난다.
 const id=salt?child+'\u0002'+salt:child;
 const from=valid(parent?.coat)?parent.coat:legacy(parent??{id:child,species:undefined}),other=mate?valid(mate.coat)?mate.coat:legacy(mate):from;
 let at=BODIES.indexOf(from.bodyGene);
 // The outermost colours shift one step inward.
 const range=at<0?BODY_PALETTE:BODIES;
 if(at<0)at=range.indexOf(from.bodyGene);
 if(roll(id,'body-shift')<BODY_SHIFT)at+=at===0?1:at===range.length-1?-1:roll(id,'body-way')<.5?-1:1;
 const body=range[at];
 const a=from.leaf[roll(id,'leaf-a')<.5?0:1],b=other.leaf[roll(id,'leaf-b')<.5?0:1];
 const first=rank(a)<rank(b)||rank(a)===rank(b)&&roll(id,'leaf-show')<.5;
 const leaf=first?[a,b]:[b,a];
 const light=AREA_LIGHT[area],level=Math.min(2,Math.max(0,adapt|0));
 const touched=!!light&&roll(id,'land')<LIGHT_CHANCE[level];
 if(touched)leaf[1]=light;
 const coat={body,bodyGene:body,leaf};
 if(Object.hasOwn(TIPS,tree))coat.tip=tree;
 const chance=VARI_BASE+(from.vari==='speckle'?VARI_PARENT:from.vari==='carrier'?VARI_CARRIER:0)+Math.min(VARI_PITY_MAX,Math.max(0,miss)*VARI_PITY);
 const speckle=roll(id,'vari')<chance;
 if(speckle)coat.vari='speckle';
 else if(from.vari)coat.vari='carrier';
 return {coat,speckle,touched};
}
// A new spore can show a mutation. Keep the hidden allele and any tree marking.
// An unusual inherited colour need not wait for two recessive parents.
function express(coat,child,salt,touched){
 const id=child+'|'+salt+'|bloom';
 if(roll(id,'body')<.10)coat.body=coat.bodyGene=pick(id,'wood',['cream','russet']);
 const leaf=coat.leaf;
 if(!touched&&rank(leaf[1])>rank(leaf[0])&&roll(id,'recessive')<.22)leaf.reverse();
 const q=roll(id,'pigment');
 if(q<.035)leaf[0]=pick(id,'rare',['gold','pink']);
 else if(q<.115)leaf[0]=pick(id,'hills',['slate','plum']);
 else if(q<.30)leaf[0]=pick(id,'field',['olive','lime']);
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
const plain=p=>!p?.edition&&(!p?.coat||p.coat.body==='mid'&&p.coat.leaf[0]===native(p.species)&&!p.coat.tip&&p.coat.vari!=='speckle');
return Object.freeze({BODIES,BODY_PALETTE,BODY_NAMES,COMMON,LAND,LEAVES,LEAF_NAMES,BODY_CHIP,LEAF_CHIP,NATIVE,AREA_LIGHT,LIGHT_CHANCE,TIPS,TIP_CHIP,VARI,
 BODY_SHIFT,FOUNDER_NATIVE,VARI_BASE,VARI_PARENT,VARI_CARRIER,VARI_PITY,VARI_PITY_MAX,
 hash,roll,native,rank,founder,legacy,inherit,express,valid,migrate,bodyName,leafName,plain});
});

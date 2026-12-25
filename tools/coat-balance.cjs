// Reproducible, conditional draws. These runs do not estimate encounter frequency.
'use strict';
const E=require('../app/src/main/assets/web/editions'),assert=require('node:assert/strict');
const rounds=100000,env=require('../app/src/main/assets/web/environment');
const results=[];
function run(target,family=[],opts={}){
 const {season='summer',tree='other',sky={},boost=false,vari,elder,green,meteor,rainbow,ink}=opts;
 const s={individuals:[],worldTick:env.SEASONS.indexOf(season)*env.SEASON_LEN+200};
 const parents=[0,1].map(i=>({xp:elder?115:45,birthEdition:family[i],coat:{vari:i?undefined:vari,leaf:[green?'deep':'grass']}}));
 const [a,b]=parents;
 const setup=()=>{
  s.editions={found:ink?E.keys.slice(0,7):[],boost};
  if(meteor)E.watchMeteor(a,'meteor:'+s.deviceId);
  if(rainbow)E.watchRainbow(b,'rainbow:'+s.deviceId);
 };
 s.deviceId='0';setup();
 const predicted=E.plan(s,tree,parents,sky).total;
 let n=0,any=0;
 for(let i=1;i<=rounds;i++){
  s.deviceId=String(1000000*(results.length+1)+i);setup();
  const child={id:'spore-'+(i%49+1),species:'ridley'};
  E.birth(s,child,a,b,tree,sky);
  if(child.birthEdition)any++;
  if(child.birthEdition===target)n++;
 }
 const nominal=predicted[target]||0;
 assert(Math.abs(n*100/rounds-nominal)<.6,target+' '+n);
 const needed=p=>Math.ceil(Math.log(1-p)/Math.log1p(-nominal/100));
 results.push({target,family,opts,nominal,n,any,rounds,median:needed(.5),p90:needed(.9)});
}
for(const [a,b,k] of E.crosses)run(k,[a,b]);
run('geum',[],{season:'autumn',tree:'zelkova'});
run('geum',[],{season:'autumn',tree:'zelkova',elder:true,boost:true});
run('geum',['geum'],{season:'autumn',tree:'zelkova'});
run('geum',['geum','geum']);
run('saekdong',[],{rainbow:true});
run('galaxy',[],{meteor:true});
run('half',[],{sky:{moon:true},vari:'carrier'});
run('ruby',[],{tree:'cherry',vari:'speckle'});
run('aurora',[],{season:'winter',sky:{moon:true,north:true}});
run('bi',[],{sky:{rain:true},vari:'speckle'});
run('frost',[],{season:'winter',sky:{snow:true}});
run('yeobaek',[],{ink:true});
run('whiteGold',['geum','seol'],{meteor:true,rainbow:true,boost:true});
console.log(JSON.stringify(results));

(function(root,factory){
 const local=typeof module==='object';
 const api=factory(local?require('./spatial.js'):root.ForestSpace,
  local?require('./friend-voices.js'):root.ForestFriendVoices);
 if(typeof module==='object')module.exports=api;else root.ForestFriendDialogue=api;
})(globalThis,function(Space,Voices){
'use strict';
const CROWNS={
 ridley:[-.13,-.79],bonbon:[0,-.78],neolbi:[.02,-1.04],bosong:[-.02,-.85],
 jureong:[.03,-.73],duri:[-.07,-.82],superbum:[.02,-1.2],maria:[-.04,-.95],
 dico:[0,-.71],madi:[0,-.88]
};
function thoughtKind(kind,leaf){
 if(leaf)return 'leaf';
 if(['walk','slow'].includes(kind))return 'walk';
 if(kind==='sniff')return 'idle';
 if(kind==='bask')return 'photo';
 return Voices.isThought(kind)?kind:null;
}
const clamp=value=>Math.max(0,Math.min(1,value));
const nearby=(a,b,kind)=>Space.distance(a.pos,b.pos)<=(kind==='walk'||kind==='passing'?.46:.30);
const pairKey=(a,b)=>JSON.stringify([a,b].sort());
const STATIONARY={dx:0,dy:0};
const canGreet=view=>view.pass||view.attentive;
// Warmth makes a friend speak first and caution holds them back, so the careful one more often listens.
const talkLead=pet=>(pet?.personality?.e??0)-(pet?.personality?.c??0)*.6;
const greetingLead=view=>(view.pass?.busy?-4:view.pass?4:0)+talkLead(view.pet);
// Two friends keep talking when they are looking at the same kind of thing. The longer they have known each other,
// the further apart they can stand and still follow.
const REACH=[2,5,12];
function agreeable(a,b,bond){
 const gap=['a','c','e'].reduce((sum,k)=>sum+((a.personality?.[k]??0)-(b.personality?.[k]??0))**2,0);
 return gap<=REACH[bond>=16?2:bond>=6?1:0];
}
const resting=view=>view.attentive==='rest'||view.attentive==='bask';
const SHELF_DISTANCE=.36,SHELF_AFTER_REST=30,NOD_SECONDS=.58,CLOSE_SECONDS=1.5;
function shelfRecall(s,shelves,a,b,expected){
 const walkingTogether=a.together?.kind==='walk'&&a.together.key===b.together?.key&&(a.walking||b.walking);
 const passing=(a.pass?.leisure||b.pass?.leisure)&&(!a.pass||a.pass.leisure)&&(!b.pass||b.pass.leisure);
 if(!shelves.length||!expected&&!walkingTogether&&!passing)return null;
 const rests=s.objects?.friendships?.[pairKey(a.pet.id,b.pet.id)]?.shelfRests;
 if(!rests)return null;
 const range=expected?SHELF_DISTANCE+.04:SHELF_DISTANCE;
 for(const shelf of shelves){
  if(expected&&shelf.id!==expected)continue;
  const rest=rests[shelf.id];
  if(rest?.count>0&&s.worldTick-rest.last>=SHELF_AFTER_REST&&
     Space.distance(a.pos,shelf)<=range&&Space.distance(b.pos,shelf)<=range){
   return {id:shelf.id,last:rest.last};
  }
 }
 return null;
}
function greetingIntent(target,company,listener){
 if(company==='sideBySide')return ['walkTogether','walkBack'];
 if(company==='shore')return ['shore','shoreBack'];
 if(target==='spring')return ['askWay','springBack'];
 if(target==='rest')return ['askRest','restBack'];
 if(company==='still')return ['greet','greetBack'];
 return ['greet',listener.attentive?'waitBack':'passBack'];
}
const EXCHANGE_INTENT={
 walk:['walkTogether','walkBack'],shade:['shade','shadeBack'],
 lake:['lake','lakeBack'],rain:['rain','rainBack']
};
function walkingTogether(a,b,distance){
 if(distance>.29||!a.pass.leisure||!b.pass.leisure)return false;
 const ax=a.pass.dx,ay=a.pass.dy*Space.ASPECT,bx=b.pass.dx,by=b.pass.dy*Space.ASPECT;
 const av=Math.hypot(ax,ay),bv=Math.hypot(bx,by);
 if(av<.01||bv<.01||ax*bx+ay*by<.82*av*bv||Math.hypot(ax-bx,ay-by)>.044)return false;
 const hx=ax/av+bx/bv,hy=ay/av+by/bv,h=Math.hypot(hx,hy);
 const x=b.pos.x-a.pos.x,y=(b.pos.y-a.pos.y)*Space.ASPECT;
 const along=Math.abs(x*hx+y*hy)/h,across=Math.abs(x*hy-y*hx)/h;
 const clearance=.29*(Space.diameter(a.pet)+Space.diameter(b.pet));
 return along<=.15&&across>=Math.max(clearance,along*.38)&&across<=.23;
}
function keepingCompany(a,b,distance){
 if(a.pass&&b.pass)return walkingTogether(a,b,distance)?'sideBySide':null;
 if(a.pass||b.pass){
  const [moving,waiting]=a.pass?[a,b]:[b,a],pace=moving.pass;
  const next={x:moving.pos.x+1.2*pace.dx,y:moving.pos.y+1.2*pace.dy};
  return pace.leisure&&distance<=.28&&Space.distance(next,waiting.pos)<=.31?'nearRest':null;
 }
 const shared=a.place&&a.place===b.place;
 if(distance<=(shared?.32:.27))return shared&&a.place==='shore'?'shore':'still';
 return null;
}
function meeting(a,b){
 if(!a.pass&&!b.pass||a.pass?.busy&&b.pass?.busy)return false;
 const {dx:ax,dy:ay}=a.pass??STATIONARY,{dx:bx,dy:by}=b.pass??STATIONARY;
 const ayScaled=ay*Space.ASPECT,byScaled=by*Space.ASPECT;
 if(ax*bx+ayScaled*byScaled>.65*Math.hypot(ax,ayScaled)*Math.hypot(bx,byScaled))return false;
 const x=b.pos.x-a.pos.x,y=(b.pos.y-a.pos.y)*Space.ASPECT;
 const bothWalking=a.pass&&b.pass;
 if(x*x+y*y>(bothWalking?.26:.31)**2)return false;
 const vx=bx-ax,vy=byScaled-ayScaled,closing=-(x*vx+y*vy),speed=vx*vx+vy*vy;
 if(closing<.0015||closing>(bothWalking?1.75:2.5)*speed)return false;
 const t=closing/speed;
 return (x+vx*t)**2+(y+vy*t)**2<=(bothWalking?.15:.23)**2;
}
function create(){
 const talks=[];
 const history=new Map(),contacts=new Map(),voices=new Map(),listeningTurns=new Map();
 let active=null,pending=null,quietUntil=0,passingQuietUntil=0,scanAt=0;
 let thought=null,thoughtDue=null,thoughtCount=0,lastThought=null;
 function choose(p,intent,detail,familiar=false){
  const lines=Voices.candidates(p,intent,detail,familiar),recent=voices.get(p?.id)??[];
  return lines.find(line=>!recent.includes(line.text))??
   lines.reduce((oldest,line)=>recent.indexOf(line.text)<recent.indexOf(oldest.text)?line:oldest,lines[0]);
 }
 function lineFor(p,intent,detail,familiar=false){
  return choose(p,intent,detail,familiar)?.text;
 }
 function heard(id,text){
  const recent=voices.get(id)??[];
  if(recent.at(-1)===text)return;
  voices.delete(id);
  voices.set(id,[...recent.filter(line=>line!==text).slice(-7),text]);
  if(voices.size>24)voices.delete(voices.keys().next().value);
 }
 function words(a,b,intents,detail,affinity){
  const familiar=affinity(a,b)>=8;
  const lead=choose(a,intents[0],detail,familiar);
  return [lead.text,lineFor(b,lead.reply??intents[1],detail,familiar)];
 }
 function remember(key,pair){
  history.delete(key);history.set(key,pair);
  if(history.size>24)history.delete(history.keys().next().value);
 }
 function end(now,interrupted){
  const passing=active.kind==='passing';
  if(passing?active.shownLead:active.said){
   const pair=history.get(active.pair)??{};
   if(passing){
    pair.passingUntil=now+(active.company?55:65);
    if(active.company)pair.togetherUntil=now+180;
   }
   else{
    pair.until=now+(interrupted?55:27);
    if(active.shownLead)pair.passingUntil=Math.max(pair.passingUntil??0,now+34);
   }
   if(active.shownLead&&active.recall){
    const recalled=pair.recalled??={};
    recalled[active.recall.id]=active.recall.last;
   }
   remember(active.pair,pair);
   if(active.closedAt!=null&&!interrupted)talks.push([...active.ids]);
   if(passing)passingQuietUntil=now+4;
   else quietUntil=now+(interrupted?11:16);
  }else if(passing)passingQuietUntil=now+1.25;
  active=pending=null;
 }
 function ready(now,a,b,kind){
  return nearby(a,b,kind)&&now>=(history.get(pairKey(a.pet.id,b.pet.id))?.until??0);
 }
 function unusedRecall(pair,a,b,recallAt){
  const memory=recallAt?.(a,b);
  return memory&&history.get(pair)?.recalled?.[memory.id]!==memory.last?memory:null;
 }
 function start(now,kind,a,b,target,detail,affinity,recallAt){
  const pair=pairKey(a.pet.id,b.pet.id);
  const recall=kind==='walk'?unusedRecall(pair,a,b,recallAt):null;
  const intents=recall?['shelfRecall','shelfRecallBack']:EXCHANGE_INTENT[kind]??EXCHANGE_INTENT.lake;
  active={since:now,kind,ids:[a.pet.id,b.pet.id],pair,target,
   lines:words(a.pet,b.pet,intents,detail,affinity),
   pos:[a.pos,b.pos],recall};
 }
 function greeting(now,views,affinity,recallAt){
  const available=views.filter(canGreet);
  let choice=null;
  for(const [index,a] of available.entries())for(let i=index+1;i<available.length;i++){
   const b=available[i],distance=Space.distance(a.pos,b.pos);
   const pair=pairKey(a.pet.id,b.pet.id),memory=history.get(pair);
   if(distance>.34){
    if(memory)memory.togetherUntil=0;
    contacts.delete(pair);
    continue;
   }
   if(now<Math.max(memory?.passingUntil??0,memory?.togetherUntil??0))continue;
   const company=keepingCompany(a,b,distance);
   if(meeting(a,b)){
    if(!choice||choice.company)choice={a,b,pair,company:null};
   }else if(company){
    const previous=contacts.get(pair),continuous=previous?.company===company&&now-previous.last<=.46;
    const since=continuous?previous.since:now;
    contacts.set(pair,{company,since,last:now});
    if(!choice&&now-since>=(company==='sideBySide'?.60:.75))choice={a,b,pair,company};
   }
  }
  for(const [pair,contact] of contacts)if(now-contact.last>.46)contacts.delete(pair);
  if(!choice||now<passingQuietUntil)return null;
  const {a,b,pair,company}=choice;
  const [lead,listener]=greetingLead(b)>greetingLead(a)?[b,a]:[a,b];
  const target=resting(listener)?'rest':listener.pass?.busy?null:listener.pass?.destination;
  const neighbor=!!(company||lead.attentive||listener.attentive);
  const recall=unusedRecall(pair,lead,listener,recallAt);
  const intents=recall?['shelfRecall','shelfRecallBack']:greetingIntent(target,company,listener);
  const lines=words(lead.pet,listener.pet,intents,null,affinity);
  active={since:now,kind:'passing',ids:[lead.pet.id,listener.pet.id],pair,target,
   lines,pos:[lead.pos,listener.pos],company,neighbor,recall};
  return {id:lead.pet.id,text:lines[0],alpha:.01};
 }
 function silentTurn(p,reduced){
  if(reduced||active.lines[0].endsWith('?')||active.replyText!==active.lines[1])return false;
  const turns=(listeningTurns.get(p.id)??0)+1;
  listeningTurns.delete(p.id);listeningTurns.set(p.id,turns);
  if(listeningTurns.size>24)listeningTurns.delete(listeningTurns.keys().next().value);
  return turns%((p.personality?.e??0)>0?4:3)===0;
 }
 function exchange(now,views,rain,allowed,affinity,reduced,recallAt){
  if(!allowed){
   if(active)end(now,true);
   pending=null;contacts.clear();
   return null;
  }
  const rainLead=rain?.lead&&!rain.reply?rain.ids.map(id=>views.find(v=>v.pet.id===id)):null;
  const rainReady=rainLead?.every(Boolean)&&ready(now,...rainLead);
  if(rainReady&&active?.kind==='passing')end(now,true);
  if(active){
   const {kind,ids,target,since}=active,age=now-since;
   const a=views.find(v=>v.pet.id===ids[0]),b=views.find(v=>v.pet.id===ids[1]);
   const passing=kind==='passing',field=kind==='lake'?'look':'together';
   const valid=a&&b&&nearby(a,b,kind)&&(kind==='rain'?rain?.key===target:passing||
    a[field]?.key===target&&b[field]?.key===target);
   if(!valid){end(now,kind!=='rain'||now-(active.repliedAt??now)<.65);return null;}
   if(passing){
    // A render frame at the end of a tick may briefly lack a movement sample.
    if(!canGreet(a)||!canGreet(b)){
     if(now-(active.lastContact??since)>.14)end(now,true);
     return null;
    }
    active.lastContact=now;
   }
   if(active.recall&&!active.shownLead&&!recallAt?.(a,b,active.recall.id)){
    end(now,true);return null;
   }
   active.pos=[a.pos,b.pos];
   if(kind==='rain'){
    if(rain.reply){
     if(!active.shownLead){end(now,true);return null;}
     active.repliedAt??=now;
     return {id:ids[1],text:active.lines[1],alpha:1};
    }
    return {id:ids[0],text:active.lines[0],alpha:1};
   }
   const firstEnd=passing?(active.neighbor?1.42:1.13):1.65;
   if(age<firstEnd)return {id:ids[0],text:active.lines[0],alpha:clamp(Math.min(age/.13,(firstEnd-age)/.17))};
   if(!active.shownLead){end(now,true);return null;}
   if(passing&&active.repliedAt==null&&b.pass?.busy){end(now,false);return null;}
   const acknowledged=reduced||active.ackAt!=null&&now-active.ackAt>=.24;
   if(!acknowledged||age<(passing?firstEnd+.13:1.95)){
    if(age>(passing?firstEnd+.49:3.3))end(now,true);
    return null;
   }
   if(active.repliedAt==null){
    active.repliedAt=now;
    active.replyText=active.lines[1];
    if(active.company==='sideBySide'){
     if(!a.pass||!b.pass||!walkingTogether(a,b,Space.distance(a.pos,b.pos)))active.replyText=lineFor(b.pet,'bye');
    }else if(active.company==='shore'){
     if(b.place!=='shore')active.replyText=lineFor(b.pet,'leaveShore');
    }else if(passing&&!active.recall&&target==='spring'&&b.pass?.destination!==target)active.replyText=lineFor(b.pet,'bye');
    else if(passing&&!active.recall&&target==='rest'&&!resting(b))active.replyText=lineFor(b.pet,'gotUp');
    if(silentTurn(b.pet,reduced))active.nodding=true;
    else if(active.replyText===active.lines[1]&&agreeable(a.pet,b.pet,affinity(a.pet,b.pet)))
     active.closing=lineFor(a.pet,'agree');
   }
   const u=now-active.repliedAt;
   if(active.nodding&&!reduced){
    if(u>=NOD_SECONDS)end(now,false);
    return null;
   }
   const replyEnd=passing&&!active.neighbor?1.35:1.9;
   if(u>=replyEnd){
    if(!active.closing){end(now,false);return null;}
    active.closedAt??=now;
    const w=now-active.closedAt;
    if(w>=CLOSE_SECONDS){end(now,false);return null;}
    return {id:ids[0],text:active.closing,alpha:clamp(Math.min(w/.13,(CLOSE_SECONDS-w)/.17))};
   }
   return {id:ids[1],text:active.replyText,alpha:clamp(Math.min(u/.13,(replyEnd-u)/.17))};
  }
  if(views.length<2){pending=null;contacts.clear();return null;}
  if(now<quietUntil)return null;
  if(rainReady){
   const [a,b]=rainLead;
   start(now,'rain',a,b,rain.key,null,affinity);
   active.said=true;
   return {id:a.pet.id,text:active.lines[0],alpha:1};
  }
  if(now<scanAt)return null;
  scanAt=now+.14;
  const groups=new Map();
  for(const field of ['look','together'])for(const v of views){
   const cue=v[field];
   if(!cue)continue;
   const group=groups.get(cue.key);
   if(group)group.views.push(v);else groups.set(cue.key,{cue,views:[v]});
  }
  for(const [key,{cue,views:group}] of groups){
   for(const [index,a] of group.entries())for(let i=index+1;i<group.length;i++){
    const b=group[i];
    if(!ready(now,a,b,cue.kind))continue;
    const opportunity=JSON.stringify([key,pairKey(a.pet.id,b.pet.id)]);
    if(pending?.key!==opportunity){pending={key:opportunity,since:now};return null;}
    if(now-pending.since<.35)return null;
    const [lead,listener]=talkLead(b.pet)>talkLead(a.pet)?[b,a]:[a,b];
    start(now,cue.kind??'lake',lead,listener,key,cue.type,affinity,recallAt);
    active.said=true;
    return {id:lead.pet.id,text:active.lines[0],alpha:.01};
   }
  }
  pending=null;
  return greeting(now,views,affinity,recallAt);
 }
 function advance(now,views,rain,allowed,affinity=()=>0,reduced=false,recallAt=null){
  const line=exchange(now,views,rain,allowed,affinity,reduced,recallAt);
  if(!allowed||active||pending||line||rain?.lead||now<quietUntil||now<passingQuietUntil){
   thought=null;
   return line;
  }
  if(thought){
   const view=views.find(v=>v.pet.id===thought.id&&v.think),age=now-thought.since;
   if(view&&age<2.5&&(view.think===thought.kind||age<.6)){
    return {id:thought.id,text:thought.text,thought:true,alpha:clamp(Math.min(age/.16,(2.5-age)/.24))};
   }
   if(!thought.drawn)thoughtDue=now+1.2;
   thought=null;
  }
  const candidate=views.find(v=>v.think&&v.pet.id!==lastThought?.id)??views.find(v=>v.think);
  if(!candidate){
   if(!lastThought)thoughtDue=null;
   return null;
  }
  thoughtDue??=now+3.4;
  if(now<thoughtDue)return null;
  const text=lineFor(candidate.pet,candidate.think);
  thought={id:candidate.pet.id,text,kind:candidate.think,since:now};
  thoughtDue=now+1.2;
  return {id:thought.id,text,thought:true,alpha:.01};
 }
 function gaze(now,id,look,moving,reduced,together,pass,attentive){
  if(!active||active.kind==='rain'||reduced)return null;
  const passing=active.kind==='passing';
  if(passing?!pass&&!attentive:(active.kind==='lake'?look:together)?.key!==active.target)return null;
  const i=active.ids.indexOf(id);
  if(i<0)return null;
  const dx=active.pos[1-i].x-active.pos[i].x;
  if(i===1&&active.nodding){
   const age=now-active.repliedAt;
   if(age>=0&&age<NOD_SECONDS){
    const nod=Math.sin(Math.PI*age/NOD_SECONDS)**2;
    const turn=clamp(Math.min(age/.12,(NOD_SECONDS-age)/.14));
    return {kind:'reply-nod',side:Math.sign(dx),amount:(.24+.30*nod)*turn,nod};
   }
   return null;
  }
  const t=now-active.since-(i===0?.08:passing?.4:1.5);
  const length=passing?(attentive||active.company==='sideBySide'?1.5:.57):2.3;
  const amount=clamp(Math.min(t/.25,(length-t)/(passing?.28:.36)))*(moving?.20:.57);
  if(amount<=0)return null;
  if(i===1&&amount>.08)active.ackAt??=now;
  return {side:Math.sign(dx),amount};
 }
 return {
  advance,gaze,
  // Talks that reached their third line, for the app to turn into friendship.
  finished(){return talks.length?talks.splice(0,talks.length):null;},
  inActivity:()=>!!active&&active.kind!=='passing'||!!pending,
  watchedTogether(now,a,b){
   const key=pairKey(a,b),pair=history.get(key)??{};
   pair.passingUntil=Math.max(now+40,pair.passingUntil??0);
   remember(key,pair);
  },
  watchWord:p=>lineFor(p,'watch'),
  shown(line){
   if(line.alpha<.3)return;
   heard(line.id,line.text);
   if(active?.ids[0]===line.id)active.shownLead=true;
   if(line.thought&&thought&&!thought.drawn&&line.id===thought.id){
    thought.drawn=true;lastThought={id:line.id};
    thoughtDue=thought.since+11.5+(thoughtCount%3)*2.5;
    thoughtCount++;
   }
  },
  watching:id=>active?.kind==='lake'&&active.ids.includes(id)?active.target:null,
 };
}
function crown(species){return CROWNS[species]??CROWNS.ridley;}
const BUBBLE_HEIGHT=23,BUBBLE_PAD=7;
const BUBBLE_INK={
 day:{speech:'#efe8d6',thought:'#ebe7d8',stroke:'#8c8876',text:'#45493c'},
 night:{speech:'#3e4540',thought:'#414741',stroke:'#999783',text:'#eee8d8'}
};
function layout(view,anchor,width,others){
 const height=BUBBLE_HEIGHT,gap=7;
 const free=(x,y)=>x>=12&&x+width<=view.width-12&&y>=30&&y+height<=view.height-8&&
  !others.some(p=>x<p.foot.x+p.radius&&x+width>p.foot.x-p.radius&&y<p.foot.y+4&&y+height>p.y);
 for(const offset of [0,-width*.37,width*.37]){
  const left=Math.max(12,Math.min(view.width-width-12,anchor.x-width/2+offset));
  const top=anchor.y-gap-height,join=Math.max(left+15,Math.min(left+width-15,anchor.x));
  if(Math.abs(join-anchor.x)<=16&&free(left,top))return {left,top,join,side:0};
 }
 for(const side of [-1,1]){
  const edge=side<0?Math.min(anchor.x-15,anchor.foot.x-anchor.radius-4):
   Math.max(anchor.x+15,anchor.foot.x+anchor.radius+4);
  if(Math.abs(edge-anchor.x)>44)continue;
  const left=side<0?edge-width:edge;
  for(const top of [anchor.y-height/2,anchor.y+1,anchor.y-height-1]){
   if(free(left,top))return {left,top,join:top+height/2,side};
  }
 }
 return null;
}
function draw(c,view,anchors,line,reduced,night=false){
 const anchor=anchors.get(line.id);
 if(!anchor||anchor.x<10||anchor.x>view.width-10||anchor.y<45||anchor.y>view.height-10)return;
 const height=BUBBLE_HEIGHT,pad=BUBBLE_PAD,ink=night?BUBBLE_INK.night:BUBBLE_INK.day;
 c.save();
 c.font='500 12px Pretendard, sans-serif';
 const textWidth=c.measureText(line.text).width;
 const width=Math.min(textWidth+pad*2,view.width-24);
 const position=layout(view,anchor,width,[...anchors.values()].filter(other=>other&&other!==anchor));
 if(!position){c.restore();return;}
 const {left,top,join,side}=position,right=left+width,bottom=top+height,r=side?8:9;
 c.globalAlpha*=reduced?1:line.alpha;
 const alpha=c.globalAlpha;
 c.fillStyle=line.thought?ink.thought:ink.speech;c.strokeStyle=ink.stroke;c.lineWidth=.7;
 c.beginPath();
 c.moveTo(left+r,top);c.lineTo(right-r,top);c.quadraticCurveTo(right,top,right,top+r);
 if(side<0){
  c.lineTo(right,join-3);c.quadraticCurveTo(right+4,join-1,anchor.x,anchor.y);
  c.quadraticCurveTo(right+4,join+1,right,join+3);
 }
 c.lineTo(right,bottom-r);c.quadraticCurveTo(right,bottom,right-r,bottom);
 if(!side){
  c.lineTo(join+3.5,bottom);c.quadraticCurveTo(join+1,bottom+2,anchor.x,anchor.y);
  c.quadraticCurveTo(join-1,bottom+2,join-3.5,bottom);
 }
 c.lineTo(left+r,bottom);c.quadraticCurveTo(left,bottom,left,bottom-r);
 if(side>0){
  c.lineTo(left,join+3);c.quadraticCurveTo(left-4,join+1,anchor.x,anchor.y);
  c.quadraticCurveTo(left-4,join-1,left,join-3);
 }
 c.lineTo(left,top+r);c.quadraticCurveTo(left,top,left+r,top);
 c.closePath();
 c.globalAlpha=alpha*(night?.86:line.thought?.72:.80);c.fill();
 c.globalAlpha=alpha*.27;c.stroke();
 c.globalAlpha=alpha*.95;c.fillStyle=ink.text;c.textBaseline='middle';
 c.fillText(line.text,left+pad,top+height/2+.5,width-pad*2);
 c.restore();
 return true;
}
return {create,crown,draw,layout,thoughtKind,shelfRecall};
});

// The app changes tab and focus synchronously. Only the finished layout moves.
// An interrupted animation must never reopen a page or commit an editor action.
(function(root,factory){
 if(typeof module==='object')module.exports=factory;
 else root.ForestMenuMotion=factory;
})(globalThis,function createMenuMotion(doc,reduced){
 if(typeof doc.documentElement?.animate!=='function')return null;
 const system=doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
 const skip=()=>reduced()||system?.matches||doc.hidden;
 const byId=id=>doc.getElementById(id);
 const routes=new Set(),dialogs=new Set();
 let pending,detail;
 function clear(group){for(const stop of group)stop();}
 function play(group,node,frames,duration,delay=0,clean){
  const effect=node.animate(frames,{duration,delay,fill:'backwards',easing:'cubic-bezier(.2,.73,.2,1)'});
  function done(){if(group.delete(stop))clean?.();}
  function stop(){effect.cancel();done();}
  group.add(stop);
  // Web Animations rejects finished with AbortError when a new tab cancels it.
  if(effect.finished)effect.finished.then(done,done);
  else effect.onfinish=effect.oncancel=done;
 }
 function underline(button,from,to){
  if(from<0||to<0||from===to)return;
  if(!button||!button.offsetWidth)return;
  const delta=button.offsetWidth*(from-to);
  const trace=doc.createElement('i');
  trace.setAttribute('aria-hidden','true');
  trace.className='menu-ink';
  button.append(trace);button.classList.add('menu-tracing');
  play(routes,trace,[
   {transform:'translateX('+delta+'px)'},
   {transform:'translateX('+delta*.46+'px) scaleX(1.6)',offset:.36},
   {transform:'none'}
  ],210+20*Math.abs(from-to),0,()=>{trace.remove();button.classList.remove('menu-tracing');});
 }
 function cards(panel){
  // Stop at the first rows, even when a save has a very long waiting list.
  let n=0;
  for(const item of panel.querySelectorAll('.friend-card,.dex-card,.dex-focus,.ed-product,[data-menu-card]')){
   if(item.hidden)continue;
   play(routes,item,[{transform:'translateY(8px)',opacity:.35},{transform:'none',opacity:1}],158,18+n*17);
   if(++n===6)break;
  }
 }
 function move(from,to){
  // Opening the editor first restores the world. Coalesce that pair and any
  // nested navigation into one motion after synchronous updates finish.
  if(pending){pending.to=to;return;}
  pending={from,to};
  queueMicrotask(()=>{
   const {from,to}=pending;pending=null;
   clear(routes);clear(dialogs);
   if(from===to||skip())return;
   // The navigation is populated after initialization. Read its live order for each move.
   const buttons=[...byId('nav').querySelectorAll('button[data-tab]')];
   const i=buttons.findIndex(b=>b.dataset.tab===from),j=buttons.findIndex(b=>b.dataset.tab===to),panel=byId('editor');
   underline(buttons[j],i,j);
   if(to==='decorate'){
    play(routes,panel,[{transform:'translateY(6%)',opacity:.18},{transform:'none',opacity:1}],253);
    cards(panel);
   }else if(to==='world'&&from==='decorate'){
    // Reuse the real sheet. It has already been dismissed by the app.
    if(!panel.hidden||!['shop','storage','owned'].includes(panel.dataset.mode))return;
    panel.setAttribute('inert','');panel.classList.add('menu-leaving');
    play(routes,panel,[{transform:'none',opacity:1},{transform:'translateY(6%)',opacity:0}],188,0,()=>{
     panel.classList.remove('menu-leaving');panel.removeAttribute('inert');
    });
   }else if(to==='world'){
    play(routes,byId('world'),[{opacity:.64},{opacity:1}],173);
   }else{
    const page=byId('page');
    if(page.hidden)return;
    const delta=i>=0&&j>=0?Math.sign(j-i)*(12+Math.abs(j-i)*5):to==='detail'?16:-12;
    play(routes,page,[{transform:'translateX('+delta+'px)',opacity:.43},{transform:'none',opacity:1}],231);
    cards(page);
   }
  });
 }
 function openDetail(button){
  clear(dialogs);detail=null;
  if(skip())return;
  const box=byId('dialog-root').querySelector('.dialog');
  if(!box||!button.isConnected)return;
  const a=button.getBoundingClientRect(),b=box.getBoundingClientRect();
  const origin=(a.left+a.width/2-b.left)+'px '+(a.top+a.height/2-b.top)+'px';
  detail={box,button,origin};
  play(dialogs,box.parentElement,[{opacity:.15},{opacity:1}],155);
  play(dialogs,box,[{transformOrigin:origin,transform:'scale(.90)'},{transformOrigin:origin,transform:'none'}],254);
 }
 function closeDetail(){
  if(!detail)return;
  const {box,origin,button}=detail;detail=null;clear(dialogs);
  if(!byId('dialog-root').contains(box))return;
  // The backdrop leaves the modal stack immediately, including on Android back.
  if(!skip()){
   const veil=box.parentElement;
   veil.setAttribute('inert','');veil.setAttribute('aria-hidden','true');
   veil.classList.add('menu-dismiss');
   for(const item of veil.querySelectorAll('[id]'))item.removeAttribute('id');
   doc.body.append(veil);
   play(dialogs,box,[{transformOrigin:origin,transform:'none'},{transformOrigin:origin,transform:'scale(.94)'}],151);
   play(dialogs,veil,[{opacity:1},{opacity:0}],155,0,()=>veil.remove());
  }
  if(button.isConnected)button.focus({preventScroll:true});
 }
 return {move,openDetail,closeDetail};
});

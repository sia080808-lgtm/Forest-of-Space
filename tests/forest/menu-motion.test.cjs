const {test}=require('node:test');
const assert=require('node:assert/strict');
const createMenuMotion=require('../../app/src/main/assets/web/menu-motion.js');

async function fixture(t){
 const {Window}=await import('happy-dom');
 const win=new Window(),doc=win.document;
 t.after(()=>win.close());
 const motion={reduce:false,system:false};
 win.matchMedia=()=>({get matches(){return motion.system;}});
 doc.body.innerHTML='<main id="world"><div id="editor" data-mode="shop"></div></main>'+
  '<main id="page">'+('<button class="dex-card">잎</button>'.repeat(12))+'</main>'+
  '<nav id="nav">'+['world','friends','dex','decorate'].map(tab=>'<button data-tab="'+tab+'"></button>').join('')+'</nav>'+
  '<div id="dialog-root"><div class="dialog-backdrop"><section class="dialog" id="detail"></section></div></div>';
 for(const el of doc.querySelectorAll('nav button'))Object.defineProperty(el,'offsetWidth',{value:92});
 const effects=[];
 win.Element.prototype.animate=function(frames,options){
  const fx={target:this,frames,options,cancel(){this.cancelled=true;this.oncancel();}};
  effects.push(fx);
  return fx;
 };
 const api=createMenuMotion(doc,()=>motion.reduce);
 return {motion,effects,api,doc};
}

test('tab movement follows direction, coalesces editor navigation and limits staggered cards',async t=>{
 const {api,effects,doc}=await fixture(t);
 api.move('world','dex');
 await Promise.resolve();
 assert.equal(effects.filter(f=>f.target.classList.contains('dex-card')).length,6);
 assert.ok(effects[3].options.delay>effects[2].options.delay);
 assert.match(effects.find(f=>f.target.id==='page').frames[0].transform,/translateX\(22px\)/);
 api.move('dex','friends');
 await Promise.resolve();
 assert(effects[0].cancelled);
 assert.equal(doc.querySelectorAll('.menu-ink').length,1);
 assert.match(effects.filter(f=>f.target.id==='page').at(-1).frames[0].transform,/translateX\(-17px\)/);
 effects.length=0;
 api.move('friends','world');
 api.move('world','decorate');
 await Promise.resolve();
 assert.deepEqual(effects.map(f=>f.target.id),['','editor']);
 assert.match(effects[0].frames[0].transform,/translateX\(-184px\)/);
 const editor=doc.getElementById('editor');
 editor.hidden=true;
 api.move('decorate','world');
 await Promise.resolve();
 assert(editor.hasAttribute('inert'));
 editor.hidden=false;
 api.move('world','decorate');
 await Promise.resolve();
 assert(!editor.hasAttribute('inert'));
 assert(!editor.classList.contains('menu-leaving'));
 for(const effect of effects)effect.onfinish();
 assert(!doc.querySelector('.menu-ink'));
});

test('the bag adds a third step between friends and decorate and one step from the guide',async t=>{
 const {api,effects,doc}=await fixture(t);
 const bag=doc.createElement('button');
 bag.dataset.tab='bag';
 Object.defineProperty(bag,'offsetWidth',{value:92});
 doc.querySelector('[data-tab="decorate"]').before(bag);
 api.move('dex','bag');
 await Promise.resolve();
 assert.equal(effects[0].target.parentElement,bag);
 assert.equal(effects[0].frames[0].transform,'translateX(-92px)');
 effects.length=0;
 api.move('friends','world');
 api.move('world','decorate');
 await Promise.resolve();
 assert.equal(effects[0].frames[0].transform,'translateX(-276px)');
});

test('species details leave the modal stack on back and return focus to the chosen card',async t=>{
 const {api,effects,doc}=await fixture(t);
 const button=doc.querySelector('.dex-card'),modal=doc.getElementById('detail');
 button.getBoundingClientRect=()=>({left:210,top:400,width:120,height:100});
 modal.getBoundingClientRect=()=>({left:20,top:90});
 api.openDetail(button);
 assert.equal(effects[1].frames[0].transformOrigin,'250px 360px');
 api.closeDetail();
 assert.equal(doc.activeElement,button);
 assert.equal(doc.getElementById('dialog-root').childElementCount,0);
 assert.equal(doc.getElementById('detail'),null);
 assert(doc.querySelector('.menu-dismiss[inert]'));
 effects.at(-1).onfinish();
 assert(!doc.querySelector('.menu-dismiss'));
});

test('either motion preference skips movements without delaying navigation or leaving a marker',async t=>{
 const {api,motion,doc,effects}=await fixture(t);
 for(const kind of ['reduce','system']){
  motion[kind]=true;
  api.move('world','dex');
  await Promise.resolve();
  api.openDetail(doc.querySelector('.dex-card'));
  assert.equal(effects.length,0);
  assert(!doc.querySelector('.menu-ink'));
  motion[kind]=false;
 }
});

test('interrupting real animations handles rejected finished promises',async t=>{
 const {Window}=await import('happy-dom');
 const win=new Window(),doc=win.document;
 t.after(()=>win.close());
 doc.body.innerHTML='<div id="page"></div><nav id="nav"></nav><div id="world"></div>';
 const api=createMenuMotion(doc,()=>false);
 api.move('world','friends');
 await Promise.resolve();
 api.move('friends','world');
 await Promise.resolve();
 api.move('world','world');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(doc.getElementById('page').getAnimations().filter(a=>a.playState==='running').length,0);
});

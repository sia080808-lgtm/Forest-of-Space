(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestFirstMorning=api;
})(globalThis,function(){
'use strict';
function smooth(n){
 const t=Math.max(0,Math.min(1,n));
 return t*t*(3-2*t);
}
const mix=(a,b,t)=>a+(b-a)*t;
function begin(s,camera){
 const p=s.individuals.find(q=>q.active&&q.species==='ridley');
 if(!p||s.started||s.worldTick!==0||s.firstDay?.starter?.species!==null||
    s.settings.reducedMotion||camera.overview)return null;
 return {id:p.id,start:{x:p.x,y:p.y},spring:{x:s.spring.x,y:s.spring.y}};
}
// Frame the path first, then ease back from the spring. Never write to the save.
function frame(sc,s,fraction){
 const intro=sc.firstMorning,cam=sc.camera,t=s.worldTick+fraction;
 if(!intro)return;
 if(sc.editing||sc.inspector||sc.followFrame||sc.carry||cam.overview||s.settings.reducedMotion||
    s.firstDay?.starter?.species!==null||t>=19){
  sc.firstMorning=null;return;
 }
 const pan=smooth((t-.65)/7.8),open=smooth((t-11)/7.8);
 const z=Math.min(1.8,cam.vw/(cam.fit*cam.width*.5));
 cam.z=mix(Math.max(1.3,z),1.15,open);
 cam.cx=mix(mix(intro.start.x-.036,intro.spring.x+.06,pan),.5,open);
 cam.cy=mix(mix(intro.start.y+.112,intro.spring.y-.03,pan),.5,open);
 cam.clamp();
 intro.time=t;
}
function foreground(sc,c,s){
 const f=sc.firstMorning,t=f?.time;
 if(!f||!(t<11))return;
 const fade=1-smooth((t-6)/5),w=sc.vw,h=sc.vh;
 c.save();
 // Existing fern washes drift a little faster than the ground behind them.
 const tree=sc.assets.cherrySeasons;
 if(tree?.width&&s.settings.showFrame){
  const size=w*.93,pan=smooth((t-.3)/7.7);
  c.globalAlpha=.47*fade;
  c.drawImage(tree,0,0,tree.width/2,tree.height/2,w*(.64+.25*pan),-size*(.19+.22*pan),size,size*.7);
 }
 const fern=sc.sa('fern2');
 if(fern?.width&&s.settings.showFrame){
  const width=w*.43,height=width*fern.height/fern.width;
  c.globalAlpha=.68*fade;
  c.drawImage(fern,w*.65+t*2,h-height*.88+t*1.3,width,height);
 }
 const pos=sc.display[f.id];
 if(pos&&t<3.6&&!s.settings.showName&&!s.settings.showLevel){
  const p=sc.camera.screen(pos);
  c.globalAlpha=smooth(t/.35)*(1-smooth((t-2.35)/1.25));
  c.fillStyle='#453e2f';c.strokeStyle='rgba(255,251,235,.8)';c.lineWidth=3;
  c.font='600 13px serif';c.textAlign='center';
  c.strokeText('리들리',p.x,p.y+19);c.fillText('리들리',p.x,p.y+19);
 }
 c.restore();
}
return {begin,frame,foreground};
});

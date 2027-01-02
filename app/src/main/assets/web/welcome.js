(function(root){'use strict';
// 설정에서 처음 화면으로 돌아온 경우에만 걷기를 재생한다. 좌표는 960px 시작 그림 기준.
const FRIENDS=[{sp:'ridley',to:716,y:323,r:293,lag:0},{sp:'bonbon',to:488,y:352,r:277,lag:.18},{sp:'superbum',to:251,y:319,r:194,lag:.36}];
const WALK=2,DONE=WALK+.4;
const ease=x=>x<=0?0:x>=1?1:1-Math.pow(1-x,2.2);
let cv=null,assets=null,reduced=false,raf=0,t0=0;
function frame(t){const c=cv.getContext&&cv.getContext('2d');if(!c||!c.setTransform)return;const dpr=Math.min(2,root.devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return;
 if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
 c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
 const k=Math.min(W,H*.5)/960,tt=reduced?DONE:t;
 for(const f of FRIENDS){
  const u=ease((tt-f.lag)/WALK),walking=u<.998&&!reduced;
  const x=W/2+(f.to-480-180*(1-u))*k,gy=.68*H+(f.y-336)*k,r=f.r*k;
  c.save();c.globalAlpha=.22;c.fillStyle='rgb(74,60,40)';c.beginPath();c.ellipse(x,gy+1,r*.27,r*.05,0,0,Math.PI*2);c.fill();c.restore();
  c.save();c.translate(x,gy);c.scale(r/1254,r/1254);c.translate(-627,-1065.9);try{root.ForestRig.draw(c,assets,{species:f.sp,kind:walking?'walk':'idle',phase:tt,expression:'neutral',reduced});}catch(e){}c.restore();}
}
function loop(){raf=root.requestAnimationFrame(loop);const t=root.performance.now()/1000-t0;frame(t);if(reduced&&t>.2){root.cancelAnimationFrame(raf);raf=0;}}
function start(opt){cv=root.document.getElementById('welcome-art');if(!cv||!opt?.assets||!root.ForestRig)return;assets=opt.assets;reduced=!!opt.reduced;stop();t0=root.performance.now()/1000;loop();}
// a tap on the screen skips the walk to its end (the button never waits for it)
function skip(){t0=root.performance.now()/1000-DONE*2;}
function stop(){if(raf)root.cancelAnimationFrame(raf);raf=0;}
root.ForestWelcome=Object.freeze({start,skip,stop,FRIENDS,WALK});
})(globalThis);

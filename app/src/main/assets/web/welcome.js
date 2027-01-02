(function(root){'use strict';
// 설정에서 다시 연 화면의 리들리도 시작 그림과 같은 언덕에 선다.
const FRIENDS=[{sp:'ridley'}];
const WALK=1.5,DONE=WALK+.4;
const ease=x=>x<=0?0:x>=1?1:1-Math.pow(1-x,2.2);
let cv=null,assets=null,reduced=false,raf=0,t0=0;
function frame(t){const c=cv.getContext&&cv.getContext('2d');if(!c||!c.setTransform)return;const dpr=Math.min(2,root.devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return;
 if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}
 c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
 const tt=reduced?DONE:t,u=ease(tt/WALK),walking=u<.998&&!reduced;
 const x=W*(.57+.14*u),gy=H*(.721-.0045*u),r=Math.min(W*.17,H*.08)*313/320;
  c.save();c.globalAlpha=.22;c.fillStyle='rgb(74,60,40)';c.beginPath();c.ellipse(x,gy+1,r*.27,r*.05,0,0,Math.PI*2);c.fill();c.restore();
  c.save();c.translate(x,gy);c.scale(r/1254,r/1254);c.translate(-627,-1065.9);try{root.ForestRig.draw(c,assets,{species:FRIENDS[0].sp,kind:walking?'walk':'idle',phase:tt,expression:'neutral',reduced});}catch(e){}c.restore();
}
function loop(){raf=root.requestAnimationFrame(loop);const t=root.performance.now()/1000-t0;frame(t);if(reduced&&t>.2){root.cancelAnimationFrame(raf);raf=0;}}
function start(opt){cv=root.document.getElementById('welcome-art');if(!cv||!opt?.assets||!root.ForestRig)return;assets=opt.assets;reduced=!!opt.reduced;stop();t0=root.performance.now()/1000;loop();}
// a tap on the screen skips the walk to its end (the button never waits for it)
function skip(){t0=root.performance.now()/1000-DONE*2;}
function stop(){if(raf)root.cancelAnimationFrame(raf);raf=0;}
root.ForestWelcome=Object.freeze({start,skip,stop,FRIENDS,WALK});
})(globalThis);

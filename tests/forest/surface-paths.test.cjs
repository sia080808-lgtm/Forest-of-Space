'use strict';
// 1.3.221: 번짐·샘터 윤곽을 한 번 만들어 두고 다시 쓴다. 그림은 같고 그리기 호출만 준다.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const web=__dirname+'/../../app/src/main/assets/web/';
const S=require(web+'surfaces.js');
function paint(){
 const cv=createCanvas(240,160),c=cv.getContext('2d');let curves=0;
 const q=c.quadraticCurveTo.bind(c);c.quadraticCurveTo=(...a)=>{curves++;return q(...a);};
 c.fillStyle='#f7f4ec';c.fillRect(0,0,240,160);
 for(let i=0;i<3;i++){
  S.wash(c,60,50,40,14,'94,84,66',.5,1.1);S.wash(c,150,60,30,20,'72,83,49',.4,4.2);
  S.ground(c,{id:'shade'},120,110,120,.5);
  c.save();S.basinClip(c,120,80,1);S.basinClip(c,120,80,.6);c.fillStyle='rgba(60,91,77,.6)';c.fillRect(0,0,240,160);c.restore();
 }
 assert.equal(c.globalAlpha,1);
 return {curves,data:Buffer.from(c.getImageData(0,0,240,160).data.buffer)};
}
test('cached outlines paint the same pixels with no per-frame curve calls; without Path2D the old tracing still runs',()=>{
 assert.equal(S.pathType(),null);
 const plain=paint();assert(plain.curves>300,'traced every time: '+plain.curves);
 globalThis.Path2D=Path2D;
 try{
  assert.equal(S.pathType(),Path2D);
  const reused=paint(),again=paint();
  assert.equal(reused.curves,0);assert.equal(again.curves,0);
  assert(reused.data.equals(plain.data),'same picture');assert(again.data.equals(plain.data));
  S.pathReuse(false);assert.equal(paint().curves,plain.curves);S.pathReuse(true);
  // outline and basin still build the current path for callers that clip or stroke it themselves
  const c=createCanvas(40,40).getContext('2d');S.outline(c,20,20,10,6,2);assert(c.isPointInPath(20,20));S.basin(c,20,20,1);assert(c.isPointInPath(20,22));
 }finally{delete globalThis.Path2D;S.pathReuse(true);}
});

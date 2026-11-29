const {test}=require('node:test'),a=require('node:assert/strict'),Camera=require('../../app/src/main/assets/web/camera.js');
const near=(x,y)=>a.ok(Math.abs(x-y)<1e-9,`${x} != ${y}`);
test('camera uniformly fills narrow, short and reference viewports without white strips',()=>{for(const [w,h]of [[320,600],[360,420],[412,800],[473,740]]){const c=new Camera();c.resize(w,h);a.equal(c.width/c.height,5/8);a.ok(c.width*c.scale>=w-1e-9);a.ok(c.height*c.scale>=h-1e-9);near(c.screen({x:.5,y:.5}).x,w/2);near(c.screen({x:.5,y:.5}).y,h/2);}});
test('screen/world transforms round trip across zoom and pan',()=>{for(const z of [1,2,3]){const c=new Camera();c.resize(412,600);c.zoom(z);c.pan(17,-43);for(const p of [{x:0,y:0},{x:.6,y:.7},{x:1,y:1}]){const s=c.screen(p),q=c.world(s.x,s.y);near(p.x,q.x);near(p.y,q.y);}}});
test('pinch preserves the world point beneath its moving midpoint away from bounds',()=>{const c=new Camera();c.resize(360,576);c.zoom(2);const anchor=c.world(160,260);c.zoom(2.5,175,280,anchor);const p=c.world(175,280);near(p.x,anchor.x);near(p.y,anchor.y);});
// 0.7.0: the world is the forest (-0.25..1.25 garden units); edges are the forest's edges
test('pan clamps all edges and centers a smaller axis',()=>{const c=new Camera(),b=c.bounds;c.resize(360,576);for(const z of [3,1]){c.zoom(z);for(const direction of [-1,1]){c.pan(direction*1e6,direction*1e6);const lt=c.screen({x:b.x0,y:b.y0}),rb=c.screen({x:b.x1,y:b.y1});a.ok(lt.x<=1e-9);a.ok(lt.y<=1e-9);a.ok(rb.x>=c.vw-1e-9);a.ok(rb.y>=c.vh-1e-9);}}c.reset();near(c.cx,.5);near(c.cy,.5);a.equal(c.z,1);
 c.zoom(0);near(c.z,c.zMin);near(c.cx,.5);near(c.cy,.5);const lt=c.screen({x:b.x0,y:b.y0}),rb=c.screen({x:b.x1,y:b.y1});a.ok(lt.x>=-1e-9&&rb.x<=c.vw+1e-9&&lt.y>=-1e-9&&rb.y<=c.vh+1e-9,'the whole forest fits at the smallest zoom');});
test('resize preserves apparent scale when valid and snapshot survives reload',()=>{const c=new Camera();c.resize(360,576);c.zoom(2);const old=c.scale;c.resize(360,480);near(c.scale,old);const n=new Camera(c.snapshot());n.resize(360,480);near(n.z,c.z);near(n.cx,c.cx);near(n.cy,c.cy);});
test('stored cameras are bounded and invalid values fall back safely',()=>{for(const saved of [{z:99,cx:-10,cy:30},{z:NaN,cx:.5,cy:.5},{z:0,cx:.5,cy:.5}]){const c=new Camera(saved);a.ok(c.z>=c.zMin-1e-9&&c.z<=3);a.ok(Number.isFinite(c.tx)&&Number.isFinite(c.ty));}});

test('editor panel opening and folding never resize the map or its objects',()=>{const c=new Camera();c.resize(473,740);c.zoom(1.7);const scale=c.scale,top=c.ty,left=c.tx;for(const height of [280,100,240,0]){c.setBottomOcclusion(height);near(c.scale,scale);near(c.ty,top);near(c.tx,left);}});
test('at minimum zoom lower world edge can be dragged above the editor panel',()=>{const c=new Camera();c.resize(360,576);c.setBottomOcclusion(260);c.pan(0,-1e5);near(c.screen({x:.5,y:c.bounds.y1}).y,316);c.pan(0,1e5);near(c.screen({x:.5,y:c.bounds.y0}).y,0);near(c.scale,1);c.setBottomOcclusion(0);near(c.screen({x:.5,y:c.bounds.y0}).y,0);});
test('transform remains reversible when editing while pinching and moving',()=>{const c=new Camera();c.resize(412,640);c.setBottomOcclusion(250);c.zoom(2.3);c.pan(30,-60);const p={x:.38,y:.72},q=c.screen(p),back=c.world(q.x,q.y);near(back.x,p.x);near(back.y,p.y);const n=new Camera(c.snapshot());a.equal(n.bottom,0);});

test('leaving overview twice never jumps back to a stale camera',()=>{const c=new Camera();c.resize(360,576);c.zoom(2);c.pan(20,30);c.setOverview(true);c.setOverview(false);c.pan(30,40);const before=c.snapshot();c.setOverview(false);a.deepEqual(c.snapshot(),before);});
test('saving overview preserves the normal view for the next launch',()=>{const c=new Camera();c.resize(360,576);c.zoom(2);c.pan(20,30);const before=c.snapshot();c.setOverview(true);a.deepEqual(c.snapshot(),before);});

test('following stays still inside the center and eases toward the nearest edge of that area',()=>{
 const c=new Camera();
 c.resize(393,700);c.zoom(1.4);c.setBottomOcclusion(260);
 const center=c.world(c.vw*.6,c.visibleHeight*.5),initial=c.snapshot();
 c.follow(center,.05);
 a.deepEqual(c.snapshot(),initial);
 const friend=c.world(c.vw*.9,c.visibleHeight*.9);
 const before=c.screen(friend);
 c.follow(friend,.05);
 const first=c.screen(friend);
 a.ok(first.x<before.x&&first.x>c.vw*.76);
 a.ok(first.y<before.y&&first.y>c.visibleHeight*.72);
 for(let i=0;i<90;i++)c.follow(friend,.05);
 const settled=c.screen(friend);
 a.ok(Math.abs(settled.x-c.vw*.76)<.5);
 a.ok(Math.abs(settled.y-c.visibleHeight*.72)<.5);
 a.equal(c.z,initial.z);
 for(let i=0;i<8;i++)c.follow({x:10,y:10},.1);
 const corner=c.screen({x:c.bounds.x1,y:c.bounds.y1});
 near(corner.x,c.vw);near(corner.y,c.visibleHeight);
});

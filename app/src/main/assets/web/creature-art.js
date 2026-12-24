(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.ForestCreatureArt=api;})(globalThis,function(){
'use strict';
const RIG=typeof module==='object'?require('./creature-rig.js'):(globalThis.ForestCreatureRig||{});
// v2.24 small creatures (draft art, render only): carrier ants and springtails. Drawn in local units where 1 = body
// length; callers scale to world size. Motion uses the render phase only — never RNG or state.
const INK='rgba(52,40,30,',ANT='#55402f',ANT_HI='#8a6c52';
function shadow(c,rx,ry,a=.16){c.save();c.fillStyle=`rgba(60,48,30,${a})`;c.beginPath();c.ellipse(0,0,rx,ry,0,0,Math.PI*2);c.fill();c.restore();}
// Carrier ant: gaster, petiole, thorax, head; six legs from the thorax in a tripod gait; elbowed antennae.
// Heading 0 = facing +x. Soft warm browns with a light back highlight to sit in the watercolor scene.
function leafPiece(c,len){c.save();c.fillStyle='#c39a5f';c.strokeStyle='rgba(120,88,50,.8)';c.lineWidth=len*.06;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(len*.5,-len*.42,len,0);c.quadraticCurveTo(len*.5,len*.36,0,0);c.fill();c.beginPath();c.moveTo(len*.05,0);c.lineTo(len*.92,0);c.stroke();c.restore();}
function ant(c,{x=0,y=0,size=10,heading=0,phase=0,carry=false,still=false}={}){
 const t=still?0:phase,g=Math.sin(t*16);c.save();c.translate(x,y);
 c.save();c.scale(1,.45);shadow(c,size*.5,size*.26);c.restore();
 c.rotate(heading);c.scale(size,size);c.lineCap='round';c.lineJoin='round';
 // legs from the thorax (x≈0.02): front reaches forward, middle sideways, hind backward. Tripod sets alternate.
 c.strokeStyle=ANT;c.lineWidth=.035;
 for(const [ax,kx,fx,side,set] of [[.06,.16,.24,1,0],[.02,.04,.02,1,1],[-.02,-.1,-.24,1,0],[.06,.16,.24,-1,1],[.02,.04,.02,-1,0],[-.02,-.1,-.24,-1,1]]){
  const sw=(set?g:-g)*.07;c.beginPath();c.moveTo(ax,side*.03);c.lineTo(kx+sw*.5,side*.15);c.lineTo(fx+sw,side*.27);c.stroke();}
 const seg=(cx,rx,ry)=>{const gr=c.createRadialGradient(cx-rx*.25,-ry*.35,ry*.1,cx,0,rx);gr.addColorStop(0,ANT_HI);gr.addColorStop(1,ANT);c.fillStyle=gr;c.beginPath();c.ellipse(cx,0,rx,ry,0,0,Math.PI*2);c.fill();};
 seg(-.28,.19,.13);c.fillStyle=ANT;c.beginPath();c.ellipse(-.08,0,.035,.03,0,0,Math.PI*2);c.fill();seg(.03,.12,.065);seg(.24,.095,.085);
 c.fillStyle='rgba(20,14,10,.8)';for(const s2 of [1,-1]){c.beginPath();c.arc(.27,s2*.05,.018,0,Math.PI*2);c.fill();}
 // antennae: up from the head, elbow, then forward
 const w=still?0:Math.sin(t*8)*.04;c.strokeStyle=ANT;c.lineWidth=.025;
 for(const s2 of [1,-1]){c.beginPath();c.moveTo(.3,s2*.03);c.quadraticCurveTo(.36,s2*.13,.38,s2*(.15+w));c.quadraticCurveTo(.47,s2*(.12+w),.55,s2*(.07-w*.5));c.stroke();}
 if(carry){c.save();c.translate(.36,0);c.rotate(-.35+(still?0:Math.sin(t*16)*.05));leafPiece(c,.55);c.restore();}
 c.restore();
}
// Springtail (Collembola): soft rounded body, short antennae, furcula folded under. Hops in short arcs.
function springtail(c,{x=0,y=0,size=6,phase=0,seed=0,still=false}={}){
 const cycle=1.6+(seed%5)*.17,t=still?0:((phase+seed*.37)%cycle)/cycle,hop=t<.22?Math.sin(t/.22*Math.PI):0,heading=seed*1.7+(still?0:Math.floor((phase+seed*.37)/cycle)*1.1);
 const dx=Math.cos(heading)*hop*size*.25,lift=hop*size*.9;c.save();c.translate(x+dx,y);
 c.save();c.scale(1,.5);shadow(c,size*.42*(1-hop*.4),size*.28*(1-hop*.4),.14);c.restore();
 c.translate(0,-lift);c.rotate(Math.cos(heading)>0?-.15:.15);c.scale(Math.cos(heading)>=0?size:-size,size);
 const body='#9c9aa6',hi='#c9c6cf';c.lineCap='round';
 if(hop>.05){c.strokeStyle=body;c.lineWidth=.07;c.beginPath();c.moveTo(-.3,.08);c.lineTo(-.55,.25);c.stroke();}
 c.fillStyle=body;c.beginPath();c.ellipse(-.06,0,.32,.15,0,0,Math.PI*2);c.fill();
 c.beginPath();c.ellipse(.29,-.03,.13,.11,0,0,Math.PI*2);c.fill();
 c.fillStyle=hi;c.beginPath();c.ellipse(-.1,-.06,.18,.05,0,0,Math.PI*2);c.fill();
 c.fillStyle=INK+'.75)';c.beginPath();c.arc(.34,-.06,.03,0,Math.PI*2);c.fill();
 c.strokeStyle=body;c.lineWidth=.035;for(const s of [1,-1]){c.beginPath();c.moveTo(.36,-.08);c.quadraticCurveTo(.46,-.16-s*.04,.55,-.1-s*.08);c.stroke();}
 c.lineWidth=.03;for(const lx of [.15,0,-.12]){c.beginPath();c.moveTo(lx,.1);c.lineTo(lx+.03,.2);c.stroke();}
 c.restore();
}
// Ant nest entrance: a small crumb mound with a dark hole.
function nest(c,{x=0,y=0,size=14}={}){c.save();c.translate(x,y);c.scale(size,size*.55);
 const crumbs=[[-.42,.05,.13],[-.25,-.12,.1],[.02,-.2,.12],[.28,-.1,.11],[.42,.06,.12],[.2,.18,.1],[-.15,.2,.11],[-.05,-.02,.09]];
 c.fillStyle='rgba(140,112,78,.55)';c.beginPath();c.ellipse(0,0,.55,.35,0,0,Math.PI*2);c.fill();
 for(const [cx,cy,r] of crumbs){c.fillStyle='rgba(122,96,66,.75)';c.beginPath();c.ellipse(cx,cy,r,r*.8,0,0,Math.PI*2);c.fill();}
 c.fillStyle='rgba(48,36,26,.85)';c.beginPath();c.ellipse(0,0,.13,.09,0,0,Math.PI*2);c.fill();c.restore();}
// SRS v2.22 D04.20 NB-02 carrier ant, cut from the approved 'small neighbours' sheet (faces left, 305x203 px).
// Whole-sprite motion: step bob and slight rocking; the carried leaf sways on its stalk. Flipped to face +x.
const ANT_FILES={antBody:'assets/forest/creatures/ant-body.png',antLeaf:'assets/forest/creatures/ant-leaf.png',springtailRest:'assets/forest/creatures/springtail-rest.png',pillbugBody:'assets/forest/creatures/pillbug-body.png',antNest:'assets/forest/creatures/ant-nest.png',spiderMite:'assets/forest/creatures/spidermite.png',predatoryMite:'assets/forest/creatures/predatory-mite.png',ladybird:'assets/forest/creatures/ladybird.png',soilMite:'assets/forest/creatures/soil-mite.png',rootGnat:'assets/forest/creatures/root-gnat.png',rootGnatLarva:'assets/forest/creatures/root-gnat-larva.png',mealybug:'assets/forest/creatures/mealybug.png',mealybugSac:'assets/forest/creatures/mealybug-eggsac.png',pillbug:'assets/forest/creatures/pillbug.png',pillbugBall:'assets/forest/creatures/pillbug-ball.png',roveBeetle:'assets/forest/creatures/rove-beetle.png'};
// 0.6.38 young stages (tools/draw-immature.cjs, SRS sheet style)
Object.assign(ANT_FILES,{spiderMiteEggs:'assets/forest/creatures/spidermite-eggs.png',spiderMiteNymph:'assets/forest/creatures/spidermite-nymph.png',rootGnatEggs:'assets/forest/creatures/root-gnat-eggs.png',mealybugCrawler:'assets/forest/creatures/mealybug-crawler.png',ladybirdLarva:'assets/forest/creatures/ladybird-larva.png'});
// rigged sprites: body layer + moving parts (tools/rig-neighbours.py). Key -> sprite name.
const RIGNAME={spiderMite:'spidermite',predatoryMite:'predatory-mite',ladybird:'ladybird',rootGnat:'root-gnat',mealybug:'mealybug'};
for(const [k,n] of Object.entries(RIGNAME)){ANT_FILES[k+'Body']='assets/forest/creatures/'+n+'-body.png';ANT_FILES[k+'Parts']='assets/forest/creatures/'+n+'-parts.png';}
// Draw a rigged sprite in its own pixel space: legs under the body (two alternating groups, a stepping swing), then the
// body, then antennae (slow sway) and wings (fast beat around the root). mode 'fly' = legs hang and swing gently.
// Render phase only (no state, no RNG). Returns false when the rig images are missing (caller draws the whole sprite).
const GAIT={spiderMite:{amp:.2,speed:9},predatoryMite:{amp:.22,speed:10},ladybird:{amp:.28,speed:9},soilMite:{amp:.18,speed:6},rootGnat:{amp:.08,speed:3},mealybug:{amp:.22,speed:3},pillbug:{amp:.24,speed:7},roveBeetle:{amp:.26,speed:11}};
function drawRig(c,assets,key,t,still,mode){const R=RIG[RIGNAME[key]],body=assets[key+'Body'],parts=assets[key+'Parts'];if(!R||!body||!parts)return false;
 const g=GAIT[key]||{amp:.2,speed:8},piece=(p,a)=>{c.save();c.translate(p.px,p.py);c.rotate(a);c.translate(-p.px,-p.py);c.drawImage(parts,p.sx,p.sy,p.w,p.h,p.x,p.y,p.w,p.h);c.restore();};
 R.parts.forEach((p,i)=>{if(p.type!=='leg')return;const a=still?0:mode==='fly'?Math.sin(t*g.speed+i*.9)*g.amp:Math.sin(t*g.speed+(p.group?Math.PI:0)+i*.35)*g.amp;piece(p,a);});
 c.drawImage(body,0,0);
 R.parts.forEach((p,i)=>{if(p.type==='antenna')piece(p,still?0:Math.sin(t*3+i*1.3)*.12);else if(p.type==='wing')piece(p,still?0:Math.sin(t*38+i*.6)*.38);});
 return true;}
// root-fly larva wriggle: the sprite drawn in thin vertical strips with a travelling wave (head end on the left steadier)
function wriggle(c,im,t,still){if(still){c.drawImage(im,0,0);return;}const sw=4;for(let x=0;x<im.width;x+=sw){const k=Math.min(1,x/im.width*1.6),dy=Math.sin(t*5-x/18)*3.2*k;c.drawImage(im,x,0,Math.min(sw,im.width-x),im.height,x,dy,Math.min(sw,im.width-x)+.5,im.height);}}
// Springtail sprite in the SRS sheet style (tools/draw-springtail.cjs, 420x260, faces +x). Rests, then hops in a short
// arc with the furcula flicked out; lands and turns. Render phase only.
// Six square poses, facing left. The painted feet lie above the bottom gutter.
function walkFrame(c,im,phase,foot,width){
 const h=im.height,j=(Math.floor(phase)%6+6)%6;
 c.drawImage(im,j*h,0,h,h,-width/2,-width*foot,width,width);
}
function springtailSprite(c,assets,{x=0,y=0,size=6,phase=0,seed=0,still=false}={}){
 const rest=assets.springtailRest;if(!rest)return springtail(c,{x,y,size,phase,seed,still});
 const cycle=1.6+(seed%5)*.17,local=(phase+seed*.37)%cycle,t=still?0:local/cycle,hop=t<.22?Math.sin(t/.22*Math.PI):0,turn=still?0:Math.floor((phase+seed*.37)/cycle),dir=((seed+turn)%2)?1:-1;
 c.save();c.translate(x+dir*hop*size*.3,y);c.save();c.scale(1,.42);shadow(c,size*.4*(1-hop*.35),size*.2*(1-hop*.35),.14);c.restore();
 c.translate(0,-hop*size*.8);c.rotate(dir*(hop>.05?-.18:0));c.scale(-dir,1);walkFrame(c,rest,still?0:phase*9+seed,.71,size*1.28);c.restore();}
function antSprite(c,assets,{x=0,y=0,size=10,dir=1,phase=0,carry=false,still=false}={}){
 const body=assets.antBody,leaf=assets.antLeaf;if(!body)return ant(c,{x,y,size,heading:dir>0?0:Math.PI,phase,carry,still});
 const t=still?0:phase,step=Math.abs(Math.sin(t*14));c.save();c.translate(x,y);
 c.save();c.scale(1,.42);shadow(c,size*.42,size*.2);c.restore();
 c.translate(0,-step*size*.035);c.rotate((still?0:Math.sin(t*14))*.025*dir);c.scale(-dir,1);
 walkFrame(c,carry&&leaf?leaf:body,t*14,.81,size*1.33);
 c.restore();
}
// Nest entrance in the SRS sheet style (tools/draw-antnest.cjs, 360x200, base centre at 180,150, entrance on the peak); size = mound width.
function nestSprite(c,assets,{x=0,y=0,size=14}={}){const im=assets.antNest;if(!im)return nest(c,{x,y,size});const k=size/200;c.save();c.translate(x,y);c.scale(k,k);c.translate(-180,-150);c.drawImage(im,0,0);c.restore();}
// Leaf mites (SRS D04.22 NB-06 잎지기 cut from the sheet; D04.23 NB-08 잎응애 recoloured from the same template, see
// tools/recolor-spidermite.py). 237x161 sprites facing left; size = body length in world px. They crawl in short steps.
function leafMite(c,assets,{x=0,y=0,size=4,kind='spider',dir=1,phase=0,still=false}={}){const im=kind==='spider'?assets.spiderMite:assets.predatoryMite;
 if(!im){c.save();c.fillStyle=kind==='spider'?'rgba(214,206,150,.95)':'rgba(222,128,88,.95)';c.beginPath();c.ellipse(x,y,size*.5,size*.36,0,0,Math.PI*2);c.fill();c.restore();return;}
 const k=size/150,bob=still?0:Math.sin(phase*9)*size*.04;c.save();c.translate(x,y+bob);c.scale(-dir*k,k);c.translate(-125,-80);if(!drawRig(c,assets,kind==='spider'?'spiderMite':'predatoryMite',phase,still))c.drawImage(im,0,0);c.restore();}
// Fine silk threads where many spider mites live (only drawn at higher density; SRS NB-08 '얇은 실').
function silk(c,pts,alpha=.35){if(pts.length<2)return;c.save();c.strokeStyle=`rgba(255,255,250,${alpha})`;c.lineWidth=.35;c.beginPath();c.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i];c.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2-.4,b.x,b.y);}c.stroke();c.restore();}
// Other SRS sheet neighbours (D04.20~24: 03 점박이, 04 흙지기, 07 뿌리날파리 성충·유충, 09 솜깍지·알주머니), cut with
// tools/cut-srs-neighbour.py. All face left in the sheet. size = body length in world px; anchor = feet / lowest point.
const SHEET={ladybird:{w:253,foot:.92},soilMite:{w:122,foot:.77,frames:6},rootGnat:{w:249,foot:.97},rootGnatLarva:{w:174,foot:.9},mealybug:{w:236,foot:.95},mealybugSac:{w:105,foot:.9},pillbug:{w:130,foot:.76,frames:6},pillbugBall:{w:109,foot:.97},roveBeetle:{w:122,foot:.81,frames:6},spiderMiteEggs:{w:122,foot:.9},spiderMiteNymph:{w:192,foot:.95},rootGnatEggs:{w:78,foot:.9},mealybugCrawler:{w:163,foot:.95},ladybirdLarva:{w:247,foot:.95}};
function neighbour(c,assets,key,{x=0,y=0,size=6,dir=1,phase=0,still=false,lift=0,alpha=1}={}){
 if(key==='ladybird'||key==='ladybirdLarva'){
  c.save();c.globalAlpha*=alpha;
  puff(c,key==='ladybird'?'lady':'young',{x,y:y-lift-.25*size,size,phase,still,dir});
  c.restore();return;
 }
 const im=assets[key],m=SHEET[key];if(!im||!m)return;const k=size/m.w,bob=still?0:Math.sin(phase*9)*size*.03;
 c.save();if(alpha<1)c.globalAlpha*=alpha;c.translate(x,y+bob-lift);
 if(m.frames===6){
  c.scale(-dir,1);walkFrame(c,im,still?0:phase*GAIT[key].speed,m.foot,k*im.height);c.restore();return;
 }
 c.scale(-dir*k,k);c.translate(-im.width/2,-im.height*m.foot);
 if(key==='rootGnatLarva')wriggle(c,im,phase,still);else if(!drawRig(c,assets,key,phase,still,key==='rootGnat'?'fly':'walk'))c.drawImage(im,0,0);c.restore();}
// 0.6.38 돌돌이 curling (render only): r 0 = walking, 1 = a closed ball. The walking sprite is bent in thin vertical strips
// along an arc that tightens with r (back up, head and tail tuck under), shrinking a little; from r .7 the sheet's ball
// fades in over it, so it rolls up instead of switching pictures.
function pillbugCurl(c,assets,{x=0,y=0,size=10,ball=5,dir=1,r=0}={}){const full=assets.pillbug,bodyIm=assets.pillbugBody||full,bl=assets.pillbugBall;if(!full)return;const e=r*r*(3-2*r);
 // legs fold in first (the full sprite with legs fades out by r .3, leaving the plated back), then the back curls
 const fade=Math.max(0,Math.min(1,(r-.7)/.3)),body=1-fade*fade,legs=Math.max(0,1-r/.3);
 const strips=(im,alpha)=>{const m=SHEET.pillbug,k=size*(1-.15*e)/m.w,W=im.height,H=im.height,bend=e*Math.PI*.85,R=bend>1e-3?W/bend:1e9,sw=3;
  c.save();c.globalAlpha*=alpha;c.translate(x,y);c.scale(-dir*k,k);c.translate(0,-H*m.foot);
  for(let sx=0;sx<W;sx+=sw){const u=(sx+sw/2-W/2),a=u/R,px=bend>1e-3?R*Math.sin(a):u,py=bend>1e-3?R*(1-Math.cos(a)):0;
   c.save();c.translate(px,py-e*H*.18);c.rotate(a);c.drawImage(im,sx,0,Math.min(sw,W-sx),H,-sw/2,0,Math.min(sw,W-sx)+.6,H);c.restore();}
  c.restore();};
 if(body>.01){strips(bodyIm,body);if(legs>.01&&bodyIm!==full)strips(full,legs*body);}
 if(fade>.01&&bl)neighbour(c,assets,'pillbugBall',{x,y,size:ball*(1.12-.12*fade),still:true,alpha:fade});}
// honeydew: a few glossy drops where many mealybugs feed (only drawn when honeydew is real)
function honeydew(c,x,y,size,amount){const n=Math.min(4,Math.ceil(amount/25));c.save();for(let i=0;i<n;i++){const dx=(i-1.5)*size*.5,dy=(i%2)*size*.25;const g=c.createRadialGradient(x+dx-size*.06,y+dy-size*.06,0,x+dx,y+dy,size*.18);g.addColorStop(0,'rgba(255,248,214,.85)');g.addColorStop(1,'rgba(196,140,52,.3)');c.fillStyle=g;c.beginPath();c.arc(x+dx,y+dy,size*.16,0,Math.PI*2);c.fill();}c.restore();}
// A single small neighbour per colony. Work in 100 units, with the same
// three-quarter pose, paper grain and tiny rice-grain eyes as the field guide.
const inks={
 mite:['#f8eab5','#d1b673','#7f6038'],
 keeper:['#f8d3a1','#dc966b','#964f38'],
 mealy:['#fffdf5','#f5e9d7','#ae927a'],
 young:['#f0ece1','#c4bcb2','#85796b'],
 bud:['#fff4dc','#dcc39e','#916d52'],
 lady:['#998173','#6d5747','#412e24'],
 gnat:['#b49a81','#836b59','#4e3b32']
};
function dab(c,x,y,w,h,color,a=0){
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fill();
}
function bloom(c,x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,color);g.addColorStop(.56,color+'ba');g.addColorStop(1,color+'00');
 dab(c,x,y,r,r,g);
}
function seedBody(c,kind){
 const fly=kind==='gnat',cotton=kind==='mealy',young=kind==='young';
 const lady=kind==='lady',rest=kind==='bud';
 const [light,mid,dark]=inks[kind];
 const d=c.createRadialGradient(4,-28,3,10,-18,54);
 d.addColorStop(0,light);d.addColorStop(.53,mid);d.addColorStop(1,dark);
 c.lineJoin='round';c.lineCap='round';
 if(lady){
  // The guide's high chestnut dome and apricot collar, with a much
  // smaller head than the gnat. The soft underside follows the leaf.
  c.beginPath();c.moveTo(-34,12);
  c.bezierCurveTo(-33,-14,-18,-34,12,-34);
  c.bezierCurveTo(34,-34,50,-12,49,12);
  c.quadraticCurveTo(17,25,-34,12);c.fillStyle=d;c.fill();
  c.beginPath();c.moveTo(-34,11);c.quadraticCurveTo(11,21,49,12);
  c.quadraticCurveTo(32,28,-32,17);c.fillStyle='#483831';c.fill();
  dab(c,-25,0,15,19,'#db975c',-.6);
  dab(c,-33,11,16,15,'#5a473b',.16);
  dab(c,-3,19,5,5,'#544034');dab(c,26,20,5,4,'#5a463b');
  dab(c,19,-23,9,2.7,'#fce4c98a',.4);
 }else if(fly){
  c.beginPath();c.moveTo(-27,17);
  c.bezierCurveTo(-29,-30,10,-41,32,-19);
  c.bezierCurveTo(40,-12,53,5,43,13);
  c.bezierCurveTo(33,22,7,26,-8,17);
  c.quadraticCurveTo(-20,10,-27,17);
  c.fillStyle=d;c.fill();
  dab(c,21,3,2.2,12,'#49332732',-.4);
  dab(c,32,4,1.5,10,'#49332722',-.49);
  const h=c.createRadialGradient(-35,-8,2,-26,3,27);
  h.addColorStop(0,'#a28165');h.addColorStop(.8,'#624c40');h.addColorStop(1,'#45342e');
  dab(c,-9,-7,12,17,'#b58b55',-.4);
  dab(c,-25,3,24,23,h,.15);
  dab(c,-6,20,4.4,5.2,'#5d4439',.38);
  dab(c,13,19,4,4,'#60493d',-.15);
 }else if(young){
  // A young ladybird wears a smoky saddle with a single ochre crest.
  c.beginPath();c.moveTo(-47,9);
  c.bezierCurveTo(-45,-9,-28,-11,-22,-16);
  c.bezierCurveTo(-13,-37,17,-39,27,-20);
  c.quadraticCurveTo(36,-15,39,7);
  c.quadraticCurveTo(38,22,13,20);
  c.bezierCurveTo(-7,23,-43,35,-47,9);
  c.fillStyle=d;c.fill();
  dab(c,3,-19,11,6,'#c99664d9',-.16);
  dab(c,17,-6,4,7,'#6e574953',-.32);
  dab(c,-10,21,4,5,dark);dab(c,10,19,4,4,dark);
 }else if(cotton){
  // One soft mass. The three folds only break the outside contour.
  c.beginPath();c.moveTo(-48,10);
  c.bezierCurveTo(-49,-2,-41,-11,-32,-12);
  c.bezierCurveTo(-31,-23,-21,-28,-12,-26);
  c.bezierCurveTo(-5,-36,15,-34,22,-26);
  c.bezierCurveTo(36,-28,45,-16,42,-7);
  c.bezierCurveTo(55,1,47,14,39,15);
  c.quadraticCurveTo(32,25,19,22);
  c.quadraticCurveTo(10,30,-3,24);
  c.quadraticCurveTo(-13,30,-26,24);
  c.quadraticCurveTo(-45,28,-48,10);
  c.fillStyle=d;c.fill();
  c.lineWidth=1.55;c.strokeStyle='#86664b73';c.stroke();
  bloom(c,-19,-8,15,light);bloom(c,27,-11,13,light);
  for(const [x,y,r] of [[-18,-21,-.44],[-8,-26,-.22],[7,-28,.31],[20,-23,.5],[32,-19,.89]]){
   dab(c,x,y,3.3,6.4,'#fff9efc2',r);
  }
  dab(c,43,-9,7,3,mid,-.45);dab(c,44,7,8,3,mid,.25);
  dab(c,9,19,4,6,mid,-.2);
 }else{
  c.beginPath();c.moveTo(-48,13);
  if(kind==='keeper'){
   c.bezierCurveTo(-41,-15,8,-33,33,-23);
   c.bezierCurveTo(52,-15,52,0,41,7);
  }else{
   c.bezierCurveTo(-48,-3,-24,-27,-1,-31);
   c.bezierCurveTo(27,-38,50,-19,47,1);
  }
  c.bezierCurveTo(42,20,-3,23,-25,27);
  c.quadraticCurveTo(-47,30,-48,13);
  c.fillStyle=d;c.fill();
  if(kind==='mite'){
   // The paired ochre marks follow the curve of the shell, never the face.
   dab(c,-1,-11,8,6,'#785331aa',-.48);dab(c,23,-4,9,6.8,'#805934b8',.46);
   dab(c,-2,-13,5,2,'#c4985a99',-.4);dab(c,23,-6,5,2,'#c59a6099',.35);
  }
  if(!rest){
   dab(c,-12,23,5,5,dark,.61);dab(c,9,20,4.6,4.5,dark,.36);
   dab(c,26,15,4.4,4,dark,-.17);
  }
 }
 if(!fly&&!lady){
  bloom(c,-25,6,19,light);
  if(cotton)bloom(c,-27,10,13,light);
 }
 // Dry glints and a broken wash on the lit side. No perimeter stroke.
 dab(c,10,-22,7.3,2.6,'#fff5d974',.17);
 dab(c,3,-21,3.9,1.9,'#fff9eb6a',-.4);
 c.beginPath();c.moveTo(-24,-13);c.quadraticCurveTo(-18,-20,-9,-22);
 c.lineWidth=1.05;c.strokeStyle='#fff9e590';c.stroke();
 const lightEyes=fly||lady,eye=lightEyes?'#ffefd6':'#47392f';
 for(const x of [-38,-23]){
  const y=(fly?6:11)+(x===-23?1.6:0);
  if(rest){
   c.beginPath();c.moveTo(x-3,y);c.quadraticCurveTo(x,y+3,x+3,y);
   c.strokeStyle=eye;c.lineWidth=2.4;c.stroke();
  }else dab(c,lady?x-3:x,y,x===-23?3.1:2.6,lady?4.3:5.95,eye,.13);
 }
}
const seedTiles=new Map();
function dryBrush(c,kind){
 if(typeof document==='undefined'){seedBody(c,kind);return;}
 let tile=seedTiles.get(kind);
 if(!tile){
  tile=document.createElement('canvas');tile.width=216;tile.height=152;
  const g=tile.getContext('2d');g.translate(108,76);g.scale(2,2);
  seedBody(g,kind);
  // Speckle each body once, with a fixed seed. Neither animation time nor
  // ecological randomness is sampled while laying down the pigment.
  g.globalCompositeOperation='source-atop';
  let n=2177;
  const rand=()=>((n=Math.imul(n,1664525)+1013904223>>>0)>>>8)/16777216;
  for(let i=0;i<1800;i++){
   const r=i<1700?.17+rand()*.77:1+rand()*2.1;
   dab(g,rand()*100-50,rand()*68-34,r,r*.77,i%3?'#fff8e51e':'#69411c1c',rand()*3);
  }
  seedTiles.set(kind,tile);
 }
 c.drawImage(tile,-54,-38,108,76);
}
function wing(c,angle,scale){
 c.save();c.translate(-2,-15);c.rotate(angle);c.scale(scale,scale);
 c.beginPath();c.moveTo(0,0);
 c.bezierCurveTo(1,-22,21,-49,43,-45);
 c.bezierCurveTo(63,-38,46,-9,0,0);
 const w=c.createLinearGradient(0,0,32,-42);
 w.addColorStop(0,'#b8ae8de8');w.addColorStop(.57,'#e8e9d5dc');w.addColorStop(1,'#fffdf4dc');
 c.fillStyle=w;c.fill();c.strokeStyle='#807556b8';c.lineWidth=1.8;c.stroke();
 c.beginPath();c.moveTo(1,-1);c.quadraticCurveTo(14,-21,36,-32);
 c.strokeStyle='#958e6d70';c.lineWidth=1;c.stroke();
 c.beginPath();c.moveTo(20,-18);c.quadraticCurveTo(35,-17,45,-26);
 c.strokeStyle='#fffdf4c4';c.lineWidth=1.8;c.stroke();c.restore();
}
function puff(c,kind,{x=0,y=0,size=10,phase=0,still=false,honey=0,dir=-1}={}){
 const fly=kind==='gnat',t=still?0:phase;
 const step=kind==='mite'||kind==='keeper'||kind==='lady';
 const pace=t*(kind==='keeper'?2.48:1.42);
 // A pause at either end of a short feeding step. Wax stays on the leaf.
 const travel=step?Math.tanh(2*Math.sin(pace)):0;
 const lift=step?Math.abs(Math.sin(5*pace))*(1-travel*travel):0;
 c.save();c.translate(x,y);c.scale(-dir*size/100,size/100);
 if(!fly){
  dab(c,0,25,45,9,'#48331e25',-.065);
  dab(c,0,24,32,6,'#46351e35',-.08);
 }
 c.translate(0,23);
 c.rotate(fly?.115+.085*Math.sin(2.9*t):step?.08+.075*travel:.042*Math.sin(1.83*t));
 c.scale(1,1+(fly?0:.043*Math.sin((step?3.1:1.73)*t)));
 c.translate(-8*travel,-23-lift*3);
 if(kind==='mealy'){
  // Rock the cloud of wax at the tip without sliding the feet.
  c.translate(-31,15);c.rotate(.032*Math.sin(t*2.38));c.translate(31,-15);
 }
 if(fly){
  const beat=Math.sin(19*t+1.67*Math.sin(t*3));
  wing(c,-.94+.23*beat,.88);
  for(let j=0;j<2;j++){
   const x=-39+15*j;
   c.beginPath();c.moveTo(x,-13);c.quadraticCurveTo(x-2,-21,x-11+j*5,-24-j*4);
   c.lineWidth=2.4;c.strokeStyle='#6b5546';c.stroke();
  }
  wing(c,.1+.31*beat,1.14);
 }
 dryBrush(c,kind);
 if(kind==='mealy'&&honey>=10){
  const r=7+Math.min(3,honey/25);
  dab(c,36,19,r,r,'#b87e3caa');dab(c,35,18,r*.76,r*.8,'#ecc167');
  dab(c,33,15,2.7,2.3,'#fffadc');
 }
 c.restore();
}
const portraits=new Map();
const sixPoses=new Set(['pillbug','ant-body','springtail-rest','soil-mite','rove-beetle','mending-spider']);
function portraitFrames(id){return sixPoses.has(id)?6:1;}
function portrait(id){
 if(id==='ant-body')return ANT_FILES.antLeaf;
 const kind=id==='spidermite'?'mite':id==='mealybug'?'mealy':id==='root-gnat'?'gnat':
  id==='ladybird'?'lady':id==='predatory-mite'?'keeper':null;
 if(!kind)return 'assets/forest/creatures/'+id+'.png';
 if(!portraits.has(id)){
  const tile=document.createElement('canvas');tile.width=tile.height=160;
  puff(tile.getContext('2d'),kind,{x:80,y:kind==='gnat'?102:83,size:kind==='gnat'?122:135,still:true});
  portraits.set(id,tile.toDataURL());
 }
 return portraits.get(id);
}
return {puff,portrait,portraitFrames,pillbugCurl,ant,antSprite,springtail,springtailSprite,nest,nestSprite,leafMite,silk,neighbour,honeydew,drawRig,wriggle,SHEET,ANT_FILES,RIG};
});

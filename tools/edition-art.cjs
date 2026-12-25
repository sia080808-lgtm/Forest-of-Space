// Build leaf textures in the original Ridley rig coordinates. Run once, never per frame.
// Each wash is defined in the original 1254-unit coordinate system of Ridley.
'use strict';
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const fs=require('node:fs'),path=require('node:path');
const base=path.join(__dirname,'../app/src/main/assets/web/assets/forest');
const keys=require('../app/src/main/assets/web/editions.js').keys;
const lerp=(a,b,t)=>a+(b-a)*t, mix=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
function smooth(t){t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);}
function rnd(x,y){
 let a=Math.imul(x,198491317)^Math.imul(y,6542989);
 a=Math.imul(a^a>>>15,0x2c1b3c6d);a=Math.imul(a^a>>>12,0x297a2d39);
 return ((a^a>>>15)>>>0)/4294967296;
}
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j);
 return lerp(lerp(rnd(i,j),rnd(i+1,j),a),lerp(rnd(i,j+1),rnd(i+1,j+1),a),b)-.5;
}
function wash(x,y){
 return noise(x/75,y/61)*.48+noise(x/32,y/28)*.32+noise(x/15,y/14)*.24+noise(x/7,y/7)*.16+noise(x/3,y/3)*.13;
}
const soot=[33,31,30];
function leaf(k,x,y,l){
 const grain=wash(x,y),d=l-187;
 const rear=smooth(.5+(475-.35*(x-503)+.00017*(x-503)**2-y+grain*43)/73);
 const curve=638-.46*(x-470)+.00055*(x-490)**2;
 const u=y-curve,shade=d*.96+grain*44;
 let col;
 switch(k){
 case 'dam': {
  const ridge=24*Math.sin(x/61)+14*Math.cos(x/39)+grain*41;
  const v=lerp(.08+.32*smooth((u-ridge+56)/23)+.29*smooth((u-ridge*.8+3)/29),.52+grain,rear);
  col=mix([244,228,204],[161,139,119],v);break;
 }
 case 'cheong': {
  const flow=lerp(smooth((u+102)/177+grain*.97+.12*Math.sin(x/52)),.15+grain*.6,rear);
  col=mix([20,42,81],[163,194,222],flow);
  if(x>873)col=mix(col,[118,156,196],smooth((x-870)/110));
  break;
 }
 case 'nong': {
  const t=u-54-.00042*(x-512)**2+14*Math.sin(x/97);
  const bristle=noise(x/67,t/3)*52+noise(x/109,t/7)*48+grain*45;
  col=mix([34,31,28],[222,209,187],(1-rear)*smooth((t+bristle+grain*23+26)/44));
  break;
 }
 case 'bi':col=[249,237,216];break;
 case 'seol': {
  const edge=Math.min(...[[302,265,87],[467,184,84],[679,244,84],[984,489,97],[299,802,144],[781,304,60]].map(([a,b,r])=>Math.hypot(x-a,y-b)-r));
  const v=smooth(.55-edge/76+grain*1.56);
  col=mix([255,253,243],soot,v);break;
 }
 case 'geum':col=[34,33,32];break;
 case 'blossom':col=mix([251,114,133],[255,221,182],smooth(.5+grain*1.7+.24*Math.sin(y/52)));break;
 case 'ripple':col=mix([18,98,103],[158,218,181],smooth(.7+u/230+grain*1.3));break;
 case 'maple':col=mix([160,41,20],[255,189,55],smooth(1-(x-370)/518+grain));break;
 case 'frost':col=mix([80,106,172],[209,230,250],smooth(.5+grain+.22*Math.sin(x/79)));break;
 case 'half':col=mix([37,82,50],[253,234,190],smooth(.5+(x-787+(y-370)*1.18+25*Math.sin(y/30)+grain*48)/13));break;
 case 'ruby': {
  const m=.46+.29*Math.sin(u/29+grain*4)+grain+.21*Math.sin(x/82);
  col=mix(mix([73,23,54],[199,33,84],smooth(m*1.68)),[255,184,183],smooth((m-.44)*2.4));break;
 }
 case 'galaxy':col=mix([26,34,73],[134,119,183],smooth(1-Math.abs(u+grain*128)/97));break;
 case 'aurora': {
  const q=(u*.012+Math.sin(x*.014)+grain*.7)*1.2;
  col=mix(mix([133,111,179],[137,227,208],.5+.5*Math.sin(q)),[255,203,191],smooth(.36+.53*Math.cos(q*1.45)));break;
 }
 case 'hong': {
  const red=lerp(1-Math.hypot((x-742)/290,(y-477)/236),(421-x+.3*(327-y))/125,rear);
  const dark=lerp((443-x+.16*(y-620))/111,(x-363)/156,rear);
  col=mix([255,241,219],soot,smooth(dark+grain));
  const v=smooth(red*1.84+grain*1.27);
  col=mix(col,mix([234,79,48],[159,24,24],smooth(red*1.25+grain*1.48)),v);break;
 }
 case 'yeobaek':col=[255,252,240];break;
 }
 const factor=k==='geum'?.49:k==='yeobaek'?.67:1;
 return col.map(v=>v+shade*factor);
}
function embellish(c,k){
 c.save();c.globalCompositeOperation='source-atop';c.lineCap='round';c.lineJoin='round';
 let n=0;const rand=()=>rnd(++n,321);
 function dot(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
 function stroke(d,w,color){c.strokeStyle=color;c.lineWidth=w;c.stroke(new Path2D(d));}
 if(k==='bi'){
  for(const [x,y,r] of [[386,674,34],[486,336,29],[645,516,23],[942,444,13],[537,609,12],[318,753,11],[296,315,10],[666,271,9]]){
   dot(x,y,r,'#282421');
   for(let j=0;j<47;j++){
    const a=rand()*6.283,b=j<16?r*(.8+rand()*.25):17+rand()*138;
    const u=x+Math.cos(a)*b,v=y+Math.sin(a)*b-.32*Math.cos(a)*b;
    dot(u,v,j<16?r*rand()*.28:1.2+Math.pow(rand(),4)*10,'#2b2723');
    if(j<8)stroke('M'+x+' '+y+' L'+(2*u-x)+' '+(2*v-y),.9+rand()*2,'#2b2723');
   }
  }
 }
 if(['geum','maple','half'].includes(k)){
  const main='M278 818 Q336 672 498 607 C690 540 666 484 783 384 Q886 301 978 479 M494 493 Q518 347 466 222 M492 422 Q448 347 297 302 M506 382 Q601 340 685 255';
  const branch='M345 715 Q387 634 385 574 M355 703 Q404 687 477 678 M441 633 Q468 592 462 525 M510 604 Q599 603 673 565 M562 579 Q610 516 613 451 M653 517 Q724 492 755 437 M719 447 Q734 388 735 356 M821 361 Q871 360 917 396 M884 353 Q954 396 997 450 M396 338 Q357 293 366 278 M443 364 Q393 367 334 346 M497 327 Q467 292 425 284 M493 302 Q483 278 516 234 M576 343 Q626 328 666 329 M625 309 Q630 259 648 237';
  const fine='M414 681 L432 662 M382 630 L364 614 M462 574 L491 530 M563 599 L601 578 M605 597 L647 601 M600 517 L580 478 M600 512 L646 476 M716 483 L762 472 M446 362 L409 313 M569 346 L596 284 M502 425 L555 407';
  for(const [d,w] of [[main,8],[branch,4.5],[fine,2.6]]){
   if(k!=='geum'){stroke(d,w*.6,k==='half'?'#dfcc815f':'#981c18ab');continue;}stroke(d,w+2,'#a36a2d');stroke(d,w,'#efb952');stroke(d,w*.43,'#ffe48d');
  }
  if(k==='geum')for(const [x,y] of [[292,278],[477,195],[688,257],[981,472],[703,598],[323,663]]){
   for(let j=0;j<118;j++){
    const a=rand()*6.28,r=rand()**2*77;
    c.fillStyle=['#ffe19b','#db9c37','#ffce62','#ffe7a5'][Math.floor(rand()*4)];
    c.save();c.translate(x+r*Math.sin(a),y+r*Math.cos(a));c.rotate(a);
    c.fillRect(0,0,2+rand()*10,2+rand()*7);c.restore();
   }
  }
 }
 if(k==='blossom'){
  for(const [x,y] of [[374,682],[483,555],[610,572],[739,459],[455,236],[920,393],[317,353],[315,735],[672,312],[838,702]]){
   c.save();c.translate(x,y);c.rotate(rand()*2.4);c.fillStyle='#fff0dcda';
   c.fill(new Path2D('M0 26 Q-28 -5 -8 -25 L0 -19 L7 -27 Q25 -4 0 26'));c.restore();
  }
 }
 if(k==='ripple'){
  for(let i=0;i<8;i++){
   c.beginPath();c.moveTo(206,310+i*99);
   for(let x=206;x<1058;x+=9)c.lineTo(x,330+i*99-(x-200)*.42+17*Math.sin(x*.029+i)+14*Math.cos(x*.052+i*.4));
   c.strokeStyle='#fffbd999';c.lineWidth=3+rand()*6;c.stroke();
  }
  for(const [x,y,r] of [[470,626,40],[604,516,22],[393,308,19],[815,363,12],[792,720,37]]){
   const g=c.createRadialGradient(x-r*.32,y-r*.42,0,x,y,r);
   g.addColorStop(0,'#f7fff8');g.addColorStop(.25,'#418e8a');g.addColorStop(.88,'#a5edce');g.addColorStop(1,'#efffdc');dot(x,y,r,g);
   dot(x-r*.3,y-r*.45,r*.17,'#fff');
  }
 }
 if(k==='frost'){
  for(const [x,y,r] of [[428,624,85],[639,551,60],[314,301,40],[918,409,48],[804,788,99],[522,285,66]]){
   c.save();c.translate(x,y);c.scale(r/80,r/80);
   for(let j=0;j<6;j++){c.rotate(Math.PI/3);stroke('M0 0V78 M-18 61L0 44L18 61 M-16 77L0 60L16 77',6,'#fcfff7e6');}
   c.restore();
  }
 }
 if(k==='galaxy'||k==='frost'){
  for(let i=0;i<1330;i++){
   const x=225+rand()*820, y=k==='galaxy'&&i%2?638-.46*(x-470)+.00055*(x-490)**2+(rand()-.5)*113:165+rand()*793;
   dot(x,y,1+rand()**5*5,rand()>.6?'#fff0bd':'#fffff7d9');
  }
  if(k==='galaxy')for(const [x,y] of [[371,627],[574,568],[685,451],[317,310],[863,354],[504,239],[823,719]]){
   c.save();c.translate(x,y);c.fillStyle='#fff4bb';c.fill(new Path2D('M0 -31 Q2 -3 23 0 Q2 3 0 31 Q-2 3 -23 0 Q-2 -3 0 -31'));c.restore();
  }
 }
 c.restore();
}
const n=384,sheet=createCanvas(4*n,4*n);
for(const [index,key] of keys.entries()){
 const tile=createCanvas(n,n),c=tile.getContext('2d'),a=c.createImageData(n,n);
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const rgb=leaf(key,238+i*792/n,170+j*775/n,187);
  a.data.set([...rgb,255],(j*n+i)*4);
 }
 c.putImageData(a,0,0);c.scale(n/792,n/775);c.translate(-238,-170);
 embellish(c,key);sheet.getContext('2d').drawImage(tile,index%4*n,Math.floor(index/4)*n);
}
fs.writeFileSync(base+'/edition-leaves.webp',sheet.toBuffer('image/webp',95));

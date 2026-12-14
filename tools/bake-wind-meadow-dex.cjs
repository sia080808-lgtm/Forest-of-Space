// 바람들판 도감 썸네일. 원본 픽셀은 그대로 두고, 게임이 그리는 것과 같은 배치로 한 장에 담는다.
// 더피는 몸통(256) + 잎(288)으로 칸 폭이 달라 fitArt의 균등 분할이 안 맞고,
// 멧새는 2x2 아틀라스라 가로 스트립만 다루는 fitArt로 쓸 수 없다.
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const fs=require('fs'),path=require('path');
const web=path.join(__dirname,'..','app/src/main/assets/web');
const asset=p=>path.join(web,'assets/forest',p);
const out=name=>path.join(web,'assets/forest/dex',name);

// 투명한 여백을 잘라 낸다.
function trim(canvas){
 const c=canvas.getContext('2d'),{width:w,height:h}=canvas,d=c.getImageData(0,0,w,h).data;
 let x0=w,y0=h,x1=-1,y1=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>2){
  if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
 }
 if(x1<0)throw Error('그려진 픽셀이 없어요.');
 const pad=4,W=x1-x0+1+pad*2,H=y1-y0+1+pad*2;
 const cut=createCanvas(W,H);cut.getContext('2d').drawImage(canvas,x0-pad,y0-pad,W,H,0,0,W,H);
 return cut;
}
const write=(canvas,name)=>{
 const file=out(name);fs.writeFileSync(file,canvas.toBuffer('image/png'));
 console.log(name,canvas.width+'x'+canvas.height,fs.statSync(file).size+' bytes');
};

(async()=>{
 // 더피: scene.js paintMeadowGobi가 쉬는 자세(depth 0, hop 0, fold 0, sway 0)로 그리는 그대로,
 // 축소만 하지 않고 원본 해상도에서 겹친다.
 const gobi=await loadImage(asset('gobi-watercolor.png'));
 const g=createCanvas(520,560),gc=g.getContext('2d');
 gc.translate(190,470);
 gc.drawImage(gobi,0,0,256,256,-124,-243,256,256);
 gc.save();gc.translate(14.5,-222);
 gc.drawImage(gobi,256,0,288,256,-28.5,-227,288,256);
 gc.restore();
 write(trim(g),'wind-gobi.png');

 // 멧새: 2x2 아틀라스의 0번 칸이 앉은 모습(wind-meadow-life.js drawCell).
 const bird=await loadImage(asset('wind-meadow-bunting.webp'));
 const b=createCanvas(176,156);
 b.getContext('2d').drawImage(bird,0,0,176,156,0,0,176,156);
 write(trim(b),'wind-bunting.png');
})();

// 지역 풍경 도감 썸네일: 게임이 쓰는 그림에서 한 칸씩 잘라 낸다(다시 그리지 않는다).
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','app/src/main/assets/web/assets/forest');
const OUT=path.join(ROOT,'dex');
const trim=(cv,pad=4)=>{
 const c=cv.getContext('2d'),{width:w,height:h}=cv,d=c.getImageData(0,0,w,h).data;
 let x0=w,y0=h,x1=-1,y1=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>8){
  if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
 if(x1<0)return cv;
 x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);x1=Math.min(w-1,x1+pad);y1=Math.min(h-1,y1+pad);
 const out=createCanvas(x1-x0+1,y1-y0+1);
 out.getContext('2d').drawImage(cv,x0,y0,out.width,out.height,0,0,out.width,out.height);
 return out;
};
const JOBS=[
 ['scene-duckweed','lake/duckweed.png',(im)=>[0,0,im.width/6,im.height]],      // 6칸 가로 시트의 첫 칸
 ['scene-rock-shelter','seasons/rock-shelter-seasons.webp',(im)=>[0,0,im.width/2,im.height/2]]
];
(async()=>{
 fs.mkdirSync(OUT,{recursive:true});
 for(const [name,file,box] of JOBS){
  const im=await loadImage(path.join(ROOT,file));
  const [sx,sy,sw,sh]=box(im).map(Math.round);
  const cv=createCanvas(sw,sh);
  cv.getContext('2d').drawImage(im,sx,sy,sw,sh,0,0,sw,sh);
  const out=trim(cv);
  fs.writeFileSync(path.join(OUT,name+'.png'),out.toBuffer('image/png'));
  console.log(name,out.width+'x'+out.height);
 }
})();

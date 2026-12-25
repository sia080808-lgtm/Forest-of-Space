// Paint the approved seedling silhouettes in individual 256-unit local frames.
// Each strip starts with an intact seed, foot and palm; the following tiles
// are the actual fronds in Editions.parts order. No baked eyes or scenery.
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../app/src/main/assets/web/assets/forest/species');
const N=192;
let sheet,ctx,seed;
function layer(i,shape,a,b,strokes=[]){
 const c=ctx;
 c.save();c.translate(i*N,0);c.scale(N/256,N/256);
 const p=new Path2D(shape),g=c.createLinearGradient(50,10,168,i?197:252);
 g.addColorStop(0,a);g.addColorStop(1,b);c.fillStyle=g;c.fill(p);
 c.clip(p);
 for(const [d,stroke,w] of strokes){
  c.lineCap='round';c.strokeStyle=stroke;c.lineWidth=w;c.stroke(new Path2D(d));
 }
 c.restore();
}
function start(n,d,a,b){
 sheet=createCanvas(N*(n+1),N);ctx=sheet.getContext('2d');seed=3841;
 layer(0,d,a,b);
 // Separate, deeply overlapping limbs stored above the seed.
 const c=ctx;c.save();c.scale(N/256,N/256);
 for(const x of [32,96]){
  c.fillStyle=b;c.beginPath();c.ellipse(x,32,24,29,0,0,Math.PI*2);c.fill();
 }c.restore();
}
function save(sp){
 const im=ctx.getImageData(0,0,sheet.width,N),d=im.data;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5);
 // Pigment grain at three scales, independent of gameplay randomness.
 for(const [size,strength] of [[13,9],[4,7],[1,8]]){
  const stride=Math.ceil(sheet.width/size)+2,f=Float32Array.from({length:stride*(N/size+2)},rand);
  for(let y=0;y<N;y++)for(let x=0;x<sheet.width;x++){
   const j=(y*sheet.width+x)*4;if(!d[j+3])continue;
   const i=Math.floor(y/size)*stride+Math.floor(x/size),u=x%size/size,v=y%size/size;
   const wash=((f[i]*(1-u)+f[i+1]*u)*(1-v)+(f[i+stride]*(1-u)+f[i+stride+1]*u)*v)*strength;
   for(let k=0;k<3;k++)d[j+k]+=wash;
  }
 }
 ctx.putImageData(im,0,0);fs.writeFileSync(path.join(root,sp+'-young.webp'),sheet.toBuffer('image/webp',93));
}
const vein='#fff9c935',shade='#66512425';
start(3,'M50 172 C50 102 101 84 143 84 C195 84 215 147 207 192 Q204 239 152 239 L101 239 Q47 237 50 172Z','#937454','#6f5743');
layer(1,'M101 110 Q101 76 74 70 C21 58 53 4 93 5 C131 6 136 33 119 62 Q112 76 123 100Z','#cbbd69','#888846');
layer(2,'M48 190 C16 191 22 114 111 90 C149 80 156 64 171 62 L186 70 C155 150 50 132 48 190Z','#ffea95','#c8ab5d');
layer(3,'M154 71 C206 33 221 96 199 93 Q195 74 177 84 L163 88Z','#f2d985','#ba9c4b');
save('ridley');
start(3,'M54 171 Q52 85 142 78 C204 78 224 151 193 200 Q177 246 126 245 L92 244 Q27 239 54 171Z','#a1856c','#785e4d');
layer(1,'M133 89 L123 90 Q118 56 103 57 C45 57 57 4 115 6 C159 8 151 49 128 55Z','#c8c16d','#96934c');
layer(2,'M145 87 Q155 59 166 49 C158 20 207 14 202 44 Q199 68 173 58 L155 92Z','#c4bf67','#928e47');
layer(3,'M54 161 C10 90 121 28 187 87 C112 69 113 127 66 141 Q59 144 54 161Z','#e8dd8a','#a5a460');
save('bonbon');
start(2,'M32 155 C33 91 78 75 137 78 Q222 80 224 155 C230 265 24 275 32 155Z','#b78a60','#936644');
layer(1,'M86 77 C83 9 155 -15 203 27 Q235 56 206 96Z','#c3bc58','#8c893d');
// The folded brim and unfurled tip share the same blade pigment.
layer(2,'M9 118 C48 58 63 0 170 48 Q212 68 240 107 C276 174 196 179 166 114 C104 132 2 194 9 118Z','#fff6b2','#ddd379',[['M160 112 Q235 78 246 147 L222 186 L169 168Z','#aba34d',24],['M176 123 C192 95 247 96 247 132 C247 167 201 163 202 137 C204 122 225 123 222 135','#b5ad53',18]]);
save('neolbi');
start(3,'M58 171 Q54 121 147 83 Q209 116 194 187 C182 252 62 257 58 171Z','#90765c','#69513b');
layer(1,'M113 98 Q115 68 90 52 C59 30 98 -2 112 30 Q126 49 127 97Z','#ada976','#515c39');
layer(2,'M124 91 C113 26 163 -18 169 15 C174 36 133 43 138 82Z','#aca975','#495738');
layer(3,'M62 170 C27 110 161 100 136 66 C173 61 196 92 159 111 C111 134 63 130 62 170Z','#ffe690','#c4ae58');
save('bosong');
start(3,'M22 161 Q22 87 131 78 C236 76 252 192 195 221 Q162 249 74 231 Q23 216 22 161Z','#8e715a','#6d503d');
layer(2,'M32 147 C3 72 89 -21 156 63 L142 92 Q92 29 56 146Z','#b9ad50','#87873b');
layer(1,'M178 88 C52 54 -15 121 7 157 C27 193 83 152 59 124 Q98 97 171 108Z','#eed979','#ada143',[['M-6 154 C16 182 73 153 54 128 C42 111 19 123 30 138',shade,13]]);
layer(3,'M38 72 C89 -14 175 -4 211 74 C276 76 261 169 210 156 Q190 153 184 122 C145 48 124 8 38 72Z','#f2df86','#b8ad4e',[['M205 84 C267 80 248 170 208 145 C180 127 214 94 222 120',shade,13]]);
save('jureong');
start(3,'M36 137 C35 86 86 67 127 67 Q224 71 220 161 Q208 241 134 240 C55 242 30 199 36 137Z','#b17958','#8d5a46');
layer(1,'M101 52 Q43 20 37 93 C33 113 -10 111 10 156 Q19 194 37 171 Q68 173 58 139 Q46 115 103 105Z','#939143','#f3d881',[['M99 52 Q51 53 51 96 T22 159',vein,8]]);
layer(3,'M133 40 Q201 12 211 75 Q245 92 241 134 Q269 174 236 181 L228 165 Q194 190 196 158 Q226 123 182 108Z','#92934a','#ebce79',[['M166 49 Q179 84 221 115 T216 183',vein,7]]);
layer(2,'M40 118 C57 91 55 12 111 9 Q155 2 174 32 Q192 101 134 106 C92 111 69 78 40 118Z','#ada74c','#f5d97f',[['M50 97 C82 21 134 72 167 20',vein,7],['M65 85 Q107 33 170 37',shade,5]]);
save('duri');
start(3,'M32 171 C46 62 204 54 222 155 Q232 235 157 239 L85 239 Q36 238 32 171Z','#916b50','#78543c');
layer(1,'M47 127 C-36 92 20 25 51 50 Q45 13 83 7 Q113 2 127 31 C155 -11 207 6 203 51 C244 30 282 94 205 134Z','#c4bb57','#97954c');
layer(2,'M130 77 Q58 76 38 143 L8 182 C-11 214 57 238 61 192 L64 143 Q89 123 134 123Z','#fff2aa','#d2c061');
layer(3,'M126 77 Q201 71 217 142 L247 184 C263 227 196 225 195 191 L188 144 Q167 125 126 123Z','#f9ea98','#d0c061');
save('superbum');
start(4,'M40 175 Q39 109 127 95 C218 93 240 202 172 235 Q144 246 80 237 Q41 227 40 175Z','#a07653','#785640');
layer(1,'M134 102 C76 113 13 90 52 40 Q50 22 78 20 Q121 -10 144 28 Q158 69 134 102Z','#e6cb78','#bda256',[['M137 99 L66 32 M137 99 L104 10 M137 99 L42 67',shade,2]]);
layer(2,'M132 100 Q134 5 185 15 Q210 12 214 37 Q269 81 132 100Z','#efd380','#bca358',[['M134 102 L210 32 M135 99 L182 13 M135 98 L233 59',shade,2]]);
layer(3,'M136 93 C107 96 43 92 7 169 Q-5 225 40 199 Q77 149 110 140 Q141 127 136 93Z','#9d9a48','#cac064',[['M130 108 Q55 120 24 180',vein,3]]);
layer(4,'M131 93 C159 97 213 102 245 169 Q263 219 222 202 C177 146 127 146 131 93Z','#979444','#cac164',[['M135 107 Q203 135 234 190',vein,3]]);
save('maria');
start(2,'M58 210 Q58 148 119 150 Q186 145 186 211 Q189 239 156 240 Q43 248 58 210Z','#815e44','#654932');
layer(1,'M41 154 Q90 78 167 102 Q162 55 193 61 Q207 70 175 101 Q205 68 215 87 Q219 99 183 109 Q220 120 231 156Z','#b6a755','#938e48');
layer(2,'M8 177 C51 90 193 85 247 181 Q265 256 193 222 C148 172 102 162 65 213 Q8 252 8 177Z','#bab059','#e0c97c',[['M22 190 Q37 155 74 162 M179 157 Q226 148 238 192 M83 136 Q136 131 147 159',shade,32],['M23 209 Q45 170 78 173 M178 189 Q187 154 233 190 M160 174 Q169 145 145 116',vein,7]]);
save('madi');

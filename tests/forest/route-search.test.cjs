const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path');
const web=path.join(__dirname,'../../app/src/main/assets/web/');
const Space=require(web+'spatial.js');

// 1.3.193 이전의 탐색을 그대로 옮긴 것. 한 점을 펼칠 때 남은 모든 점으로 가는 선을 그 자리에서 다 잰다.
function eager(nodes,end,canLink){
 const distance=Space.distance;
 const cost=nodes.map(()=>Infinity),prev=[],done=new Set(),h=nodes.map(q=>distance(q,end));cost[0]=0;
 while(done.size<nodes.length){let i=-1;for(let j=0;j<nodes.length;j++)if(!done.has(j)&&Number.isFinite(cost[j])&&(i<0||cost[j]+h[j]<cost[i]+h[i]))i=j;if(i<0||!Number.isFinite(cost[i]))break;if(i===1){const way=[];for(let k=1;k!==0;k=prev[k])way.unshift(nodes[k]);return way;}done.add(i);
  for(let j=1;j<nodes.length;j++)if(!done.has(j)){const c=cost[i]+distance(nodes[i],nodes[j]);if(c<cost[j]&&c+h[j]<=cost[1]+1e-9&&canLink(i,j)){cost[j]=c;prev[j]=i;}}
 }return null;
}
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
// 판정은 순서와 무관해야 한다(실제 canLink가 그렇다). 방향마다 답이 다를 수 있다.
function world(seed,{grid=false,walls=3,n=40,open=.5}={}){
 const r=rng(seed),pt=()=>grid?{x:Math.round(r()*8)/8,y:Math.round(r()*8)/8/1.6}:{x:r()*4,y:r()*3};
 const nodes=[];for(let i=0;i<n;i++)nodes.push(pt());
 const bars=[];for(let i=0;i<walls;i++)bars.push({x:.3+r()*3.4,y0:r()*1.5,y1:1.5+r()*1.5});
 const salt=Math.floor(r()*1e9);
 const pair=(i,j)=>{const t=Math.imul(i*7919+j*104729+salt|0,2654435761)>>>0;return t/4294967296;};
 const blocked=(a,b)=>bars.some(w=>(a.x-w.x)*(b.x-w.x)<0&&(()=>{const u=(w.x-a.x)/(b.x-a.x),y=a.y+(b.y-a.y)*u;return y>w.y0&&y<w.y1;})());
 const link=(i,j)=>grid?pair(i,j)<open:!blocked(nodes[i],nodes[j])&&pair(i,j)<.97;
 return {nodes,link};
}
const run=(search,w)=>{const asked=[];const way=search(w.nodes,w.nodes[1],(i,j)=>{asked.push(i+'>'+j);return w.link(i,j);});return {way,asked};};

test('1.3.193 필요할 때만 선을 재도 나오는 길은 예전 탐색과 같다',()=>{
 let fewer=0,same=0,total=0,eagerAsks=0,lazyAsks=0,none=0;
 for(let seed=1;seed<=600;seed++){
  const w=world(seed,{walls:1+seed%6,n:12+seed%60});
  const a=run(eager,w),b=run(Space.shortestWay,w);
  assert.deepEqual(b.way,a.way,`시드 ${seed}의 길이 다르다`);
  // 새 탐색이 묻는 선은 예전 탐색이 묻던 선 가운데 일부다. 같은 선을 두 번 묻지 않는다.
  const was=new Set(a.asked);
  assert.equal(new Set(b.asked).size,b.asked.length,`시드 ${seed}: 같은 선을 두 번 물었다`);
  for(const k of b.asked)assert.ok(was.has(k),`시드 ${seed}: 예전에 묻지 않던 선 ${k}`);
  total++;eagerAsks+=a.asked.length;lazyAsks+=b.asked.length;
  if(b.asked.length<a.asked.length)fewer++;else same++;
  if(!a.way)none++;
 }
 assert.ok(none>5&&none<total-50,`길이 없는 판과 있는 판이 모두 있어야 한다 (${none}/${total})`);
 if(process.env.ROUTE_STATS)console.log({total,none,fewer,same,eagerAsks,lazyAsks});
 assert.ok(lazyAsks<eagerAsks*.5,`묻는 횟수가 절반 아래여야 한다 (${lazyAsks}/${eagerAsks})`);
 assert.ok(fewer>total*.3,`덜 물은 판 ${fewer}/${total}`);assert.equal(fewer+same,total);
});

test('1.3.193 값이 같은 길이 여럿일 때 고르는 길도 예전과 같다',()=>{
 // 격자에 맞춘 점은 길이가 똑같은 길과 겹친 점을 많이 만든다. 차례가 하나라도 다르면 다른 길이 나온다.
 let ties=0,ways=0;
 for(let seed=1;seed<=1500;seed++){
  const w=world(seed,{grid:true,n:10+seed%40,open:.25+(seed%5)*.12});
  const a=run(eager,w),b=run(Space.shortestWay,w);
  assert.deepEqual(b.way,a.way,`시드 ${seed}의 길이 다르다`);
  if(a.way){ways++;
   // 같은 값의 다른 길이 실제로 있는 판을 센다: 길 위의 한 점을 같은 자리의 다른 점으로 바꿀 수 있는가.
   const at=q=>w.nodes.findIndex(p=>p===q),ids=[0,...a.way.map(at)];
   for(let k=1;k<ids.length-1;k++){
    const twin=w.nodes.findIndex((p,m)=>m!==ids[k]&&m>1&&p.x===w.nodes[ids[k]].x&&p.y===w.nodes[ids[k]].y&&w.link(ids[k-1],m)&&w.link(m,ids[k+1]));
    if(twin>=0){ties++;break;}
   }
  }
 }
 assert.ok(ways>300,`길이 있는 판 ${ways}`);
 assert.ok(ties>20,`값이 같은 다른 길이 있는 판 ${ties}`);
});

test('1.3.193 점이 둘뿐이거나 아무 데도 닿지 않아도 예전과 같다',()=>{
 const two=[{x:0,y:0},{x:1,y:0}];
 assert.deepEqual(Space.shortestWay(two,two[1],()=>true),[two[1]]);
 assert.equal(Space.shortestWay(two,two[1],()=>false),null);
 const far=[{x:0,y:0},{x:3,y:0},{x:1,y:1},{x:2,y:1}];
 assert.equal(Space.shortestWay(far,far[1],(i,j)=>i!==0&&j!==1),null);
 assert.deepEqual(Space.shortestWay(far,far[1],(i,j)=>!(i===0&&j===1)),eager(far,far[1],(i,j)=>!(i===0&&j===1)));
});

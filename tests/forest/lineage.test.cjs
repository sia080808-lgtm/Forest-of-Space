'use strict';
const test=require('node:test'),assert=require('node:assert');
const fs=require('node:fs'),path=require('node:path');
const F=require('../../app/src/main/assets/web/engine.js');
const T=require('../../app/src/main/assets/web/traits.js');
const R=F.Recruitment;
const web=path.join(__dirname,'../../app/src/main/assets/web');

const AXES=['a','c','e'];
const start=(seed=7)=>{const s=F.create(0,seed);s.started=true;s.environment.tutorialDone=true;
 s.recruitment.nextAttempt=1e9;return s;};
// 한 부모가 포자를 거듭 맺어 자식을 여럿 본다. 저장이 세는 포자 번호가 올라가 자식 id가 달라진다.
const sprout=(s,parent,times)=>{const kids=[];
 for(let i=0;i<times;i++){parent.visualStage=3;parent.sporeStored=true;
  kids.push(R.germinate(s,parent.id,F.personality,F.event));}
 return kids;};
const moved=(parent,child)=>AXES.filter(k=>parent[k]!==child[k]);

test('LN-01 2세는 부모의 세 축을 받고 한 축만 한 칸 달라진다',()=>{
 const s=start(),parent=s.individuals[0];
 const kids=sprout(s,parent,12);
 assert.equal(kids.length,12);
 const seen=new Set();
 for(const child of kids){
  const keys=moved(parent.personality,child.personality);
  assert.equal(keys.length,1,child.id+' 는 '+keys.length+'개 축이 달라졌다');
  const k=keys[0];
  assert.equal(Math.abs(child.personality[k]-parent.personality[k]),1);
  for(const axis of AXES)assert.ok(child.personality[axis]>=-1&&child.personality[axis]<=1);
  assert.equal(child.personality.version,1);
  seen.add(k);
 }
 // 열두 자식이 한 축만 쓰지는 않는다. 어느 축이 움직일지는 자식 id가 정한다.
 assert.ok(seen.size>=2,'움직인 축이 '+[...seen].join(',')+' 뿐이다');
});

test('LN-02 끝에 닿은 축은 반대쪽으로 움직여 범위를 벗어나지 않는다',()=>{
 for(const edge of [1,-1]){
  const s=start(3),parent=s.individuals[0];
  parent.personality={version:1,a:edge,c:edge,e:edge};
  for(const child of sprout(s,parent,8)){
   const keys=moved(parent.personality,child.personality);
   assert.equal(keys.length,1);
   assert.equal(child.personality[keys[0]],0,'끝에서는 0으로만 움직인다');
   for(const axis of AXES)assert.ok(Math.abs(child.personality[axis])<=1);
  }
 }
});

test('LN-03 같은 정원은 같은 자식을 기른다',()=>{
 const run=()=>{const s=start(21),parent=s.individuals[0];
  return sprout(s,parent,4).map(c=>c.id+':'+AXES.map(k=>c.personality[k]).join(','));};
 assert.deepEqual(run(),run());
});

test('LN-04 부모가 없으면 예전처럼 id 해시로 정한다',()=>{
 for(const id of ['spore-1','spore-2','ridley-7']){
  const alone=F.personality(id),same=F.personality(id,undefined);
  assert.deepEqual(alone,same);
  for(const axis of AXES)assert.ok(alone[axis]>=-1&&alone[axis]<=1);
 }
 // 1세 친구의 성격은 이번 변경 전과 같다.
 assert.deepEqual(F.personality('spore-1'),{version:1,a:0,c:-1,e:-1});
});

test('LN-05 3세는 2세에게서 물려받고, 저장을 다시 열어도 그대로다',()=>{
 const s=start(5),parent=s.individuals[0];
 const [child]=sprout(s,parent,1);
 assert.equal(moved(parent.personality,child.personality).length,1);
 F.roster(s,child.id,true);
 Object.assign(child,{xp:150,visualStage:3});
 const [grand]=sprout(s,child,1);
 assert.equal(grand.parentId,child.id);
 assert.equal(grand.generation,3);
 assert.equal(moved(child.personality,grand.personality).length,1,'3세는 2세를 따른다');
 const back=F.migrate(F.clone(s));
 F.valid(back);
 for(const p of s.individuals)
  assert.deepEqual(back.individuals.find(q=>q.id===p.id).personality,p.personality);
});

test('LN-06 핏줄 화면이 성격 세 축을 읽을 수 있다',()=>{
 const rows=T.personaAxes({personality:{version:1,a:1,c:0,e:-1}});
 assert.deepEqual(rows.map(r=>r.key),AXES);
 assert.deepEqual(rows.map(r=>r.level),['높음','보통','낮음']);
 for(const row of rows)assert.ok(row.name&&row.name.length);
 // 성격 기록이 없는 예전 저장도 보통으로 읽힌다.
 assert.deepEqual(T.personaAxes({}).map(r=>r.level),['보통','보통','보통']);
});

test('LN-07 친구 탭에 핏줄 보기가 배선돼 있다',()=>{
 const src=fs.readFileSync(path.join(web,'forest-app.js'),'utf8');
 assert.match(src,/data-kin="/);
 assert.match(src,/if\(b\.dataset\.kin\)\{kin=b\.dataset\.kin;renderPage\(\);return;\}/);
 assert.match(src,/if\(kin==='kin'\)\{page\.innerHTML='<h2>핏줄<\/h2>/);
 assert.match(src,/function kinBranch\(p,byParent,depth,seen\)/);
 // 세대가 깊어지면 들여쓴다.
 assert.match(src,/padding-left:'\+Math\.min\(depth,6\)\*16\+'px/);
 // 자세히 보기의 '착생과 세대' 칸이 부모와 나란히 보여 준다.
 assert.match(src,/부모 · '\+escape\(parent\.name\)\+'<\/p><p class="sub">'\+personaLine\(p,parent\)/);
 assert.match(fs.readFileSync(path.join(web,'forest.css'),'utf8'),/\.kin-row\{/);
});

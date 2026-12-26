'use strict';
const test=require('node:test'),a=require('node:assert/strict'),path=require('node:path');
const web=path.resolve(__dirname,'../../app/src/main/assets/web')+'/';
const F=require(web+'engine');
// 사용자: "관리자모드에서 마디 개체생성할 때 … 생성 안댐" — 기다리던 종도 관리자는 바로 만들 수 있고, 그 기다림은 끝난다.
test('admin can create the species the forest is waiting for, and the wait ends',()=>{
 const s=F.create(0,51);s.started=true;
 s.recruitment.waiting={species:'madi',seconds:3};
 const id=F.createSpecimen(s,{species:'madi',coat:{body:'pale',bodyGene:'pale',leaf:['deep','deep']},patternSeed:'x'});
 a.equal(s.recruitment.waiting,null);
 a.equal(s.individuals.find(p=>p.id===id).species,'madi');
 const t=F.migrate(s);for(let i=0;i<10;i++)F.step(t,{visible:true});F.migrate(t);
});
test('another species keeps waiting when the admin creates a friend',()=>{
 const s=F.create(0,51);s.started=true;
 s.recruitment.waiting={species:'dico',seconds:3};
 F.createSpecimen(s,{species:'madi',coat:{body:'pale',bodyGene:'pale',leaf:['deep','deep']},patternSeed:'x'});
 a.deepEqual(s.recruitment.waiting,{species:'dico',seconds:3});
});
// 사용자: "친구가 머물자레를 비워달라던데" — 관리자 생성만 20명에서 막히지 않는다. 숲의 쉰 명 규칙을 그대로 따른다.
test('admin creation is not capped at twenty resident friends',()=>{
 const s=F.create(0,51);s.started=true;
 const coat={body:'pale',bodyGene:'pale',leaf:['deep','deep']};
 let made=0;
 for(let i=0;i<24;i++){try{F.createSpecimen(s,{species:'ridley',coat,patternSeed:'p'+i});made++;}catch(e){a.match(e.message,/머물 자리를 비워주세요/);break;}}
 a.ok(s.individuals.filter(p=>p.active).length>20,'active '+s.individuals.filter(p=>p.active).length);
 a.ok(made>=20);
 const t=F.migrate(s);for(let i=0;i<5;i++)F.step(t,{visible:true});F.migrate(t);
});

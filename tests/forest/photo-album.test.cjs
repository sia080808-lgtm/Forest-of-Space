const {test}=require('node:test'),a=require('node:assert/strict');
const Album=require('../../app/src/main/assets/web/photo-album');
const seasons=['spring','summer','autumn','winter'];

test('seasonal framing round trips independently of the garden and never uses an overview previous view',()=>{
 const stored=new Map(),storage={getItem:key=>stored.get(key),setItem:(key,value)=>stored.set(key,value)};
 const camera={cx:1.63,cy:.74,z:.42,overview:true,previous:{cx:.5,cy:.5,z:2}};
 a.equal(Album.readFrame(storage),null);
 const frame=Album.writeFrame(storage,camera);
 a.deepEqual(Album.readFrame(storage),frame);
 a.deepEqual([frame.cx,frame.cy,frame.z],[1.63,.74,.42]);
 const other=Album.writeFrame(storage,camera);
 a.notEqual(frame.group,other.group);
 stored.set('forest-season-photo-frame','broken JSON');
 a.equal(Album.readFrame(storage),null);
});

test('a composition keeps one picture per season alongside the newest 24 pictures',()=>{
 const evaluate=(rows,group)=>{const keep=Album.retention(group);return rows.map(row=>[row,keep(row)]);};
 const recent=Array.from({length:Album.LIMIT},(_,i)=>({id:100-i}));
 const picks=seasons.map((season,i)=>({id:i,season,group:'several-seasons'}));
 const entries=evaluate([...recent,...picks],picks[0].group);
 a.equal(entries.filter(([,kept])=>kept.recent).length,Album.LIMIT);
 a.deepEqual(entries.filter(([,kept])=>kept.pinned).map(([row])=>row.id),[0,1,2,3]);
 const newer={id:101,season:'spring',group:'several-seasons'};
 const next=evaluate([newer,...recent,...picks],picks[0].group);
 a.deepEqual(next.filter(([,kept])=>kept.pinned).map(([row])=>row.id),[101,1,2,3]);
 a.equal(evaluate([...recent,...picks],'a-new-view').filter(([,kept])=>kept.pinned).length,0);
});

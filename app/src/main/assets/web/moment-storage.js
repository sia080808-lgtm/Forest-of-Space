(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.ForestMomentStorage=api;
})(globalThis,function(){
'use strict';
function create(indexedDB,legacy){
 let database;
 function open(){
  if(!database)database=new Promise((resolve,reject)=>{
   const request=indexedDB.open('forest-moment-scenes',1);
   request.onupgradeneeded=()=>{
    const db=request.result;
    db.createObjectStore('worlds',{keyPath:'world'});
    db.createObjectStore('clips',{keyPath:['world','id']}).createIndex('world','world');
   };
   request.onsuccess=()=>{
    const db=request.result;
    db.onversionchange=()=>{db.close();database=null;};
    resolve(db);
   };
   request.onerror=()=>reject(request.error);
  }).catch(error=>{database=null;throw error;});
  return database;
 }
 function transaction(work){
  return open().then(db=>new Promise((resolve,reject)=>{
   const tx=db.transaction(['worlds','clips'],'readwrite');
   let result;
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>reject(tx.error??Error('The scene storage transaction was aborted.'));
   try{work(tx,value=>{result=value;});}catch(error){tx.abort();reject(error);}
  }));
 }
 function putClip(clips,world,{starred,unread,...clip}){
  clips.put({world,id:clip.id,clip});
 }
 function putWorld(worlds,world,clips,deleted){
  worlds.put({world,legacyMerged:true,ids:clips.map(c=>c.id),deleted,
   flags:clips.map(c=>[c.starred??null,c.unread??null])});
 }
 function load(world,decode){
  return transaction((tx,result)=>{
   const worlds=tx.objectStore('worlds'),clips=tx.objectStore('clips');
   const metadata=worlds.get(world);
   metadata.onsuccess=()=>{
    const row=metadata.result;
    // Older releases could have written to IndexedDB before a rollback sent
    // new scenes to local storage. Reconcile the two once, in this transaction.
    let previous;
    if(!row?.legacyMerged){
     try{previous=decode(legacy.getItem(world));}catch{tx.abort();return;}
    }
    if(!row){
     for(const clip of previous.clips)putClip(clips,world,clip);
     putWorld(worlds,world,previous.clips,previous.deleted);
     result(previous);
     return;
    }
    const all=clips.index('world').getAll(world);
    all.onsuccess=()=>{
     const byId=new Map(all.result.map(row=>[row.id,row.clip]));
     const ordered=row.ids.flatMap((id,index)=>{
      const clip=byId.get(id);
      if(!clip)return [];
      const [starred,unread]=row.flags?.[index]??[null,null];
      if(starred!==null)clip.starred=starred;
      if(unread!==null)clip.unread=unread;
      return [clip];
     });
     if(!previous){result({clips:ordered,deleted:row.deleted});return;}
     const removed=new Map([...row.deleted,...previous.deleted].map(clip=>[clip.id,clip]));
     const merged=ordered.filter(clip=>!removed.has(clip.id));
     for(const id of removed.keys())if(byId.has(id))clips.delete([world,id]);
     for(const clip of previous.clips){
      if(byId.has(clip.id)||removed.has(clip.id))continue;
      putClip(clips,world,clip);
      merged.push(clip);
     }
     merged.sort((a,b)=>b.tick-a.tick);
     const deleted=[...removed.values()];
     putWorld(worlds,world,merged,deleted);
     result({clips:merged,deleted});
    };
   };
  });
 }
 function write(world,{put,remove,metadata}){
  return transaction(tx=>{
   const clips=tx.objectStore('clips');
   for(const clip of put)putClip(clips,world,clip);
   for(const id of remove)clips.delete([world,id]);
   if(metadata)tx.objectStore('worlds').put({world,...metadata,legacyMerged:true});
  });
 }
 return {load,write};
}
return {create};
});

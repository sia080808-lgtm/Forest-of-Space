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
 function load(world,decode){
  return transaction((tx,result)=>{
   const worlds=tx.objectStore('worlds'),clips=tx.objectStore('clips');
   const metadata=worlds.get(world);
   metadata.onsuccess=()=>{
    const row=metadata.result;
    if(!row){
     // The metadata and every legacy scene are committed together. Keep the
     // previous save intact if the transaction fails or the app is closed.
     let previous;
     try{previous=decode(legacy.getItem(world));}catch{tx.abort();return;}
     for(const {starred,unread,...clip} of previous.clips)clips.put({world,id:clip.id,clip});
     worlds.put({world,ids:previous.clips.map(c=>c.id),deleted:previous.deleted,
      flags:previous.clips.map(c=>[c.starred??null,c.unread??null])});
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
     result({clips:ordered,deleted:row.deleted});
    };
   };
  });
 }
 function write(world,{put,remove,metadata}){
  return transaction(tx=>{
   const clips=tx.objectStore('clips');
   for(const {starred,unread,...clip} of put)clips.put({world,id:clip.id,clip});
   for(const id of remove)clips.delete([world,id]);
   if(metadata)tx.objectStore('worlds').put({world,...metadata});
  });
 }
 return {load,write};
}
return {create};
});

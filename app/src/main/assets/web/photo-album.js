(function(root,factory){
 const api=typeof module==='object'?factory(require('./world'),require('./environment')):factory(root.ForestWorld,root.ForestEnvironment);
 if(typeof module==='object')module.exports=api;else root.ForestPhotoAlbum=api;
})(globalThis,function(World,Environment){
'use strict';
const LIMIT=24;
function caption(s,point,overview){
 const {name,day}=Environment.calendar(s);
 const place=overview?'숲 전체':World.REGION_NAMES[World.regionAt(s,point)];
 return name+' '+day+'일째'+(place?' · '+place:'');
}

let database,saving=Promise.resolve();
function open(){
 if(!database)database=new Promise((resolve,reject)=>{
  const request=indexedDB.open('forest-photo-album',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('photos',{keyPath:'id',autoIncrement:true});
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
 return database;
}
function withPhotos(mode,work){
 return open().then(db=>new Promise((resolve,reject)=>{
  const transaction=db.transaction('photos',mode);
  const result=work(transaction.objectStore('photos'));
  transaction.oncomplete=()=>resolve(result);
  transaction.onabort=()=>reject(transaction.error);
 }));
}
function save(url,caption,created){
 const work=saving.catch(()=>{}).then(()=>{
  const prefix='data:image/png;base64,';
  if(!url.startsWith(prefix))throw Error('Invalid photo');
  const data=atob(url.slice(prefix.length)),bytes=new Uint8Array(data.length);
  for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i);
  const photo=new Blob([bytes],{type:'image/png'});
  return withPhotos('readwrite',photos=>{
   photos.add({photo,caption,created});
   const cursor=photos.openCursor(null,'prev');
   let count=0;
   cursor.onsuccess=()=>{
    const row=cursor.result;
    if(!row)return;
    if(++count>LIMIT)row.delete();
    row.continue();
   };
  });
 });
 saving=work;
 return work;
}
async function recent(){
 await saving.catch(()=>{});
 return withPhotos('readonly',photos=>{
  const items=[],cursor=photos.openCursor(null,'prev');
  cursor.onsuccess=()=>{
   const row=cursor.result;
   if(!row)return;
   items.push(row.value);
   if(items.length<LIMIT)row.continue();
  };
  return items;
 });
}
return {LIMIT,caption,save,recent};
});

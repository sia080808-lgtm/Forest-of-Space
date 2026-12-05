(function(root,factory){
 const api=typeof module==='object'?factory(require('./world'),require('./environment')):factory(root.ForestWorld,root.ForestEnvironment);
 if(typeof module==='object')module.exports=api;else root.ForestPhotoAlbum=api;
})(globalThis,function(World,Environment){
'use strict';
const LIMIT=24;
const FRAME_KEY='forest-season-photo-frame';
const validGroup=value=>typeof value==='string'&&/^[a-z0-9-]{1,48}$/.test(value);
const photoTag=tag=>Environment.SEASONS.includes(tag?.season)&&validGroup(tag.group);
function readFrame(storage){
 try{
  const view=JSON.parse(storage.getItem(FRAME_KEY));
  return validGroup(view?.group)&&[view.cx,view.cy,view.z].every(Number.isFinite)&&
   view.z>0&&view.z<=3&&Math.abs(view.cx)<10&&Math.abs(view.cy)<10?view:null;
 }catch{return null;}
}
function writeFrame(storage,camera){
 const {cx,cy,z}=camera;
 const group=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
 const frame={cx,cy,z,group,overview:!!camera.overview};
 storage.setItem(FRAME_KEY,JSON.stringify(frame));
 return frame;
}
// Visit newest first. Recent photos and the current framing's four picks can coexist.
function retention(group){
 const seasons=new Set();
 let count=0;
 return row=>{
  const recent=++count<=LIMIT, pinned=photoTag(row)&&row.group===group&&!seasons.has(row.season);
  if(pinned)seasons.add(row.season);
  return {recent,pinned};
 };
}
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
function save(url,caption,created,tag){
 const work=saving.catch(()=>{}).then(()=>{
  const prefix='data:image/png;base64,';
  if(!url.startsWith(prefix))throw Error('Invalid photo');
  const data=atob(url.slice(prefix.length)),bytes=new Uint8Array(data.length);
  for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i);
  const photo=new Blob([bytes],{type:'image/png'});
  return withPhotos('readwrite',photos=>{
   photos.add({photo,caption,created,...(photoTag(tag)?tag:{})});
   const keep=retention(readFrame(localStorage)?.group),cursor=photos.openCursor(null,'prev');
   cursor.onsuccess=()=>{
    const row=cursor.result;
    if(!row)return;
    const {recent,pinned}=keep(row.value);
    if(!recent&&!pinned)row.delete();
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
  const items=[],keep=retention(readFrame(localStorage)?.group),cursor=photos.openCursor(null,'prev');
  cursor.onsuccess=()=>{
   const row=cursor.result;
   if(!row)return;
   const {recent,pinned}=keep(row.value);
   if(recent||pinned)items.push({...row.value,recent});
   row.continue();
  };
  return items;
 });
}
return {LIMIT,caption,save,recent,readFrame,writeFrame,retention};
});

const {test}=require('node:test');const a=require('node:assert/strict');const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),web=path.join(root,'app/src/main/assets/web');
test('all local startup assets exist, with no remote runtime dependency',()=>{const html=fs.readFileSync(path.join(web,'index.html'),'utf8');for(const [,src]of html.matchAll(/(?:src|href)="([^"]+)"/g)){a.ok(!/^https?:/.test(src));if(src.startsWith("#"))a.ok(html.includes('id="'+src.slice(1)+'"'),src);else a.ok(fs.existsSync(path.join(web,src)),src);}for(const name of ['garden','terrain','ridley'])a.ok(fs.statSync(path.join(web,'assets/forest/'+name+'.png')).size>1000);for(const file of ['forest-app.js','engine.js','scene.js'])a.ok(!/https?:\/\//.test(fs.readFileSync(path.join(web,file),'utf8')));});
test('Android shell remains offline, preserves package identity, and increments version',()=>{const manifest=fs.readFileSync(path.join(root,'app/src/main/AndroidManifest.xml'),'utf8');a.match(manifest,/package="com.ridleydesk.mobile"/);a.match(manifest,/versionCode="480"/);a.match(manifest,/versionName="1\.3\.294"/);a.match(manifest,/android:label="여백의 숲"/);a.ok(!manifest.includes('uses-permission'));const gradle=fs.readFileSync(path.join(root,'app/build.gradle'),'utf8');a.match(gradle,/versionCode 480/);a.match(gradle,/versionName '1\.3\.294'/);});
test('every bundled font has its distribution license',()=>{for(const name of ['Pretendard-LICENSE.txt','GowunDodum-OFL.txt'])a.match(fs.readFileSync(path.join(web,'fonts',name),'utf8'),/SIL OPEN FONT LICENSE Version 1.1/);});

test('the in-game settings show the Android release version',()=>{
 const manifest=fs.readFileSync(path.join(root,'app/src/main/AndroidManifest.xml'),'utf8');
 a.equal(require(path.join(web,'engine.js')).VERSION,manifest.match(/versionName="([^"]+)"/)[1]);
});

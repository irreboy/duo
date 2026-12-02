const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const text=p=>fs.readFileSync(path.join(root,p),'utf8');

test('Android usa Capacitor con la identidad personal de irreboy',()=>{
  const cap=JSON.parse(text('capacitor.config.json')),pkg=JSON.parse(text('package.json'));
  assert.equal(cap.appId,'com.irreboy.duo');assert.equal(cap.appName,'Dúo');assert.equal(cap.webDir,'android-web');
  assert.equal(pkg.dependencies['@capacitor/android'],'9.0.0');assert.match(pkg.scripts['android:apk'],/tools\/android-apk\.sh/);assert.match(text('tools/android-apk.sh'),/assembleDebug/);
});

test('el paquete Android contiene la app y no el backend ni el service worker',()=>{
  assert.ok(fs.existsSync(path.join(root,'android-web/index.html')));assert.ok(fs.existsSync(path.join(root,'android-web/cine.js')));assert.ok(fs.existsSync(path.join(root,'android-web/native-config.js')));
  assert.ok(!fs.existsSync(path.join(root,'android-web/server')));assert.ok(!fs.existsSync(path.join(root,'android-web/sw.js')));
  assert.match(text('android-web/index.html'),/native-config\.js/);assert.match(text('app.js'),/!NATIVE&&'serviceWorker'/);
});

test('Android permite red para sincronización y pruebas LAN',()=>{
  assert.match(text('android/app/src/main/AndroidManifest.xml'),/android\.permission\.INTERNET/);
  assert.match(text('android/app/src/main/res/xml/network_security_config.xml'),/cleartextTrafficPermitted="true"/);
});

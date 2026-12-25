// ---- rules engine: files in, findings out. Runs in the browser; nothing is uploaded. ----
const SRC={target:['Google: target API level','https://developer.android.com/google/play/requirements/target-sdk'],page:['Google: 16 KB pages','https://developer.android.com/guide/practices/page-sizes'],bill:['Google: Billing Library','https://developer.android.com/google/play/billing/deprecation-faq'],reg:['Google: app registration','https://developer.android.com/developer-verification/guides/google-play-console'],trader:['Report on Google\u2019s rule','https://www.online-tech-tips.com/google-play-developer-address-disclosure-worldwide/'],apple:['Apple: requirements','https://developer.apple.com/news/upcoming-requirements/']};
const major=v=>{const m=String(v??'').match(/(\d+)(?:\.(\d+))?/);return m?[+m[1],+(m[2]||0)]:null};
const strip=t=>t.replace(/\/\*[\s\S]*?\*\//g,'').replace(/(^|[^:])\/\/.*$/gm,'$1');
function facts(files){
  const f={deps:{},seen:[],bad:[],builds:[]};
  for(const {name,text,build} of files){
    const n=name.split('/').pop();f.seen.push(n);
    if(build){f.builds.push({name:n,...build});f.android=true;continue}
    if(/\.json$/.test(n)){let j;try{j=JSON.parse(text)}catch{f.bad.push(n);continue}
      if(j.dependencies||j.devDependencies){Object.assign(f.deps,j.dependencies)}
      const x=j.expo||(j.slug&&(j.ios||j.android)?j:null);
      if(x){f.expo=true;if(x.android)f.android=true;if(x.ios)f.ios=true;if(x.ios?.privacyManifests)f.privacy=true;
        for(const p of x.plugins||[])if(Array.isArray(p)&&p[0]==='expo-build-properties'){f.target??=p[1]?.android?.targetSdkVersion;f.iosMin??=p[1]?.ios?.deploymentTarget}}
      if(j.build?.production||j.build?.base){const im=j.build.production?.ios?.image||j.build.base?.ios?.image,m=im&&im.match(/xcode-(\d+)/);if(m)f.xcode=+m[1]}
    }else if(/\.(gradle|kts|toml|properties)$/.test(n)){const t=strip(text);f.android=true;let m;
      if(m=t.match(/targetSdk(?:Version)?\s*(?:=|\s|\()\s*["']?(\d{2})\b/))f.target=+m[1];
      if(m=t.match(/com\.android\.billingclient:billing(?:-ktx)?:(\d+)/))f.billing=+m[1];
      if(m=t.match(/ndkVersion\s*=?\s*["'](\d+)/))f.ndk=+m[1];
    }else if(/^Podfile$|\.pbxproj$/.test(n)){f.ios=true;const all=[...text.matchAll(/IPHONEOS_DEPLOYMENT_TARGET = ([\d.]+)|(?:platform :ios,\s*|ios\.deploymentTarget'\]\s*\|\|\s*)['"]([\d.]+)/g)].map(m=>m[1]||m[2]);if(all.length)f.iosMin=all.sort((a,b)=>major(a)[0]-major(b)[0])[0]}
    else if(/\.xcprivacy$/.test(n)){f.ios=true;f.privacy=true}
  }
  const d=f.deps;f.sdk=major(d.expo)?.[0];f.rn=major(d['react-native']);
  if(d.expo||d['react-native']){f.expo??=!!d.expo;f.android=f.ios=true}
  f.pays=['react-native-purchases','react-native-iap','expo-iap','react-native-adapty','expo-in-app-purchases'].find(k=>d[k]);
  // RevenueCat: SDK 9 moved to Billing 8, SDK 11 to Billing 9 (their migration guides)
  const rc=major(d['react-native-purchases'])?.[0];if(rc&&!f.billing){f.billing=rc>=11?9:rc>=9?8:7;f.billBy=`react-native-purchases ${rc}`}
  return f}
function check(files){
  const f=facts(files),out=[],add=(id,store,date,title,state,why,fix,src)=>out.push({id,store,date,title,state,why,fix,src:SRC[src]});
  if(f.android){
    let t=f.target,by='your build settings';
    if(!t&&f.sdk){by=`Expo ${f.sdk}`;t=f.sdk>=54?36:35.5}else if(!t&&f.rn){by=`React Native ${f.rn.join('.')}`;t=f.rn[0]>0||f.rn[1]>=81?36:35.5}
    const low=t&&t<36;
    add('target','Google Play','2026-08-31','Target Android 16 (API 36)',!t?'ask':low?'bad':'ok',!t?'No target version was found in these files.':low?(t===35.5?`${by} aims below API 36 by default, so Play will refuse new updates.`:`This app targets API ${t}, so Play will refuse new updates.`):`API 36 or higher, from ${by}.`,!t?'Add package.json or android/app/build.gradle.':low?(f.expo?'Upgrade to Expo 54 or later, then rebuild.':'Set targetSdkVersion to 36, test, then rebuild.'):'',`target`);
    const libs=f.builds.flatMap(b=>b.libs.map(l=>({...l,b:b.name}))),off=libs.filter(l=>l.align<16384);
    add('page','Google Play','2027-02-01','Support 16 KB memory pages',f.builds.length?(off.length?'bad':'ok'):'ask',f.builds.length?(off.length?`${off.length} of ${libs.length} libraries fail: ${[...new Set(off.map(l=>l.path.split('/').pop()))].join(', ')}.`:libs.length?`All ${libs.length} 64-bit libraries passed in ${f.builds.map(b=>b.name).join(', ')}.`:'This build has no 64-bit native libraries.'):'Settings can\u2019t prove this. The finished build has to be opened.',f.builds.length?(off.length?'Update the package that ships each library, then rebuild and check again.':''):'Add your latest .aab or .apk file.','page');
    if(f.billing||f.pays)add('bill','Google Play',f.billing>=8?`${2019+f.billing}-08-31`:'2026-08-31','Use a current Billing Library',!f.billing?'ask':f.billing<8?'bad':'ok',!f.billing?`Your version depends on ${f.pays}.`:`This app uses version ${f.billing}${f.billBy?`, through ${f.billBy}`:''}.`,!f.billing?`Check that your ${f.pays} release includes Billing Library 8 or later.`:f.billing<8?'Move to Billing Library 8 or later.':'','bill');
    add('reg','Google Play','2026-09-30','Register the app\u2019s package name','ask','Unregistered apps can be removed from Play. Most were registered automatically.','Look for a notice on your Play Console home page.','reg');
    add('trader','Google Play','2027-02-01','Declare trader status','ask','Every existing developer account must answer, wherever its apps are sold.','Answer it in Play Console.','trader')}
  if(f.ios){
    const x=f.xcode,v=x?(x>=26?'ok':'bad'):f.sdk>=54?'ok':'ask';
    add('xcode','App Store','2026-04-28','Build with Xcode 26 or later',v,x?`Your build is set to Xcode ${x}.`:v==='ok'?`Expo ${f.sdk} cloud builds use Xcode 26 by default.`:'No Xcode version was found in these files.',v==='ok'?'':v==='bad'?'Change your build image to one with Xcode 26 or later.':'Check the Xcode version on the machine that builds your app.','apple');
    const m=major(f.iosMin)||(f.sdk>=55?[15,1]:null);
    add('iosmin','App Store','2026-09-09','Require iOS 13 or later',m?(m[0]>=13?'ok':'bad'):'ask',m?`The minimum is iOS ${m.join('.')}.`:'No minimum iOS version was found in these files.',m?(m[0]>=13?'':'Raise the deployment target to at least 13.'):'Add your Podfile or project.pbxproj.','apple');
    add('privacy','App Store','2024-05-01','Give reasons for sensitive APIs',f.privacy?'ok':'ask',f.privacy?'A privacy manifest was found. This check doesn\u2019t judge its contents.':'No privacy manifest was found in these files.',f.privacy?'':'Add PrivacyInfo.xcprivacy, or check that your project has one.','apple');
    add('age','App Store','2026-01-31','Answer the new age rating questions','ask','Apple can hold your updates until these are answered.','Check App Information in App Store Connect.','apple');
    add('eu','App Store','2025-02-17','Declare EU trader status','ask','Apps without it are removed from the App Store in the EU.','Check Business in App Store Connect.','apple')}
  const rank={bad:0,ask:1,ok:2};out.sort((a,b)=>rank[a.state]-rank[b.state]||a.date.localeCompare(b.date));
  return{facts:f,items:out}}
// ---- opens an .aab / .apk without a library: zip directory, then each 64-bit .so header ----
async function openBuild(blob){
  const buf=async(a,b)=>new DataView(await blob.slice(a,b).arrayBuffer()),size=blob.size,tail=await buf(Math.max(0,size-65557),size);
  let e=tail.byteLength-22;while(e>=0&&tail.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw Error('not a zip file');
  const n=tail.getUint16(e+10,true),len=tail.getUint32(e+12,true),off=tail.getUint32(e+16,true),cd=await buf(off,off+len),dec=new TextDecoder(),libs=[];let p=0;
  for(let i=0;i<n;i++){if(cd.getUint32(p,true)!==0x02014b50)throw Error('damaged file');
    const how=cd.getUint16(p+10,true),cs=cd.getUint32(p+20,true),nl=cd.getUint16(p+28,true),xl=cd.getUint16(p+30,true),cl=cd.getUint16(p+32,true),at=cd.getUint32(p+42,true),path=dec.decode(new Uint8Array(cd.buffer,p+46,nl));p+=46+nl+xl+cl;
    if(!/(^|\/)lib\/(arm64-v8a|x86_64)\/[^/]+\.so$/.test(path))continue;
    const lh=await buf(at,at+30),s=at+30+lh.getUint16(26,true)+lh.getUint16(28,true),raw=blob.slice(s,s+cs);
    libs.push({path,align:elfAlign(await head(raw,how,16384))})}
  return{libs}}
async function head(raw,how,want){
  if(how===0)return new Uint8Array(await raw.slice(0,want).arrayBuffer());if(how!==8)throw Error('unsupported compression');
  const r=raw.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),got=[];let n=0;
  while(n<want){const {done,value}=await r.read();if(done)break;got.push(value);n+=value.length}r.cancel().catch(()=>{});
  const o=new Uint8Array(n);let k=0;for(const g of got){o.set(g,k);k+=g.length}return o}
function elfAlign(u){const v=new DataView(u.buffer,u.byteOffset,u.byteLength);if(v.getUint32(0)!==0x7f454c46||u[4]!==2)throw Error('unreadable library');
  const at=Number(v.getBigUint64(32,true)),sz=v.getUint16(54,true),n=v.getUint16(56,true);let m=Infinity;
  for(let i=0;i<n;i++)if(v.getUint32(at+i*sz,true)===1)m=Math.min(m,Number(v.getBigUint64(at+i*sz+48,true)));return m}

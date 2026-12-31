// File: tools/se-level.mjs
// 効果音の大きさをそろえる道具（2026-12-22）：すべての SE をブラウザで書き出して大きさを測り、「そろえる倍率」（src/data/seTrim.js）を作る
//   node tools/se-level.mjs                 … 測って、大きすぎる・小さすぎる音を出す（書きかえない）
//   node tools/se-level.mjs hitBody slash   … その音だけ測る（params も渡せる：domainShift@mat=coin）
//   node tools/se-level.mjs --write         … src/data/seTrim.js を作り直す（新しい音を足したあとに）
//   大きさ：0.2 秒ごとのいちばん大きい所（人の耳の感じ方に合わせた重み。LUFS に近い目安）。SE_TABLE の gain・キスの音の倍率も入れて測る
//   決まり（targetOf）：音色は変えない。山場はいちばん大きく、よく鳴る短い音はひかえめに、主人公の攻撃は少し前へ。足音・環境音・キスの音はそのまま
import {spawn,spawnSync} from 'node:child_process';import net from 'node:net';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');process.chdir(ROOT);const WRITE=process.argv.includes('--write');const ONLY=process.argv.slice(2).filter(v=>!v.startsWith('--'));
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));const free=()=>new Promise(r=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const {port}=s.address();s.close(()=>r(port));});});

import {KISS_SE} from '../src/data/kissSounds.js';
// キスの音（KISS_SE）は、わざと大きくしてある（balance の audio.kissSeMul）ので、さわらない
const KEEP=/^(step[A-Z]|amb[A-Z]|footstep$|heelStep$)/;                     // わざと小さい音
const BIG=/^(climaxStart|climaxLevelDown|climaxBurst|levelDown|ultimate|awaken|megaDrain|webCore|webBridge|stageClear|spillNode|sigDeclareFire)/;   // 山場
const DESIGN=/^(drain(Pull|Take|Lose|Last)|manaPull|webFeast|webWither)$/;   // 吸われる音の役（2026-12-31）：段の差を残すため、設計した大きさのまま（balance/audio.js の drain.gain）
const HERO=/^(swing[A-Z]|slash$|hitCut$|hitBody$|hitChain$|critHit$|killBlow$|thud$|hs_)/;   // 主人公の攻撃・スキル
/** 測った大きさ（dB）→ 目標の大きさ */
export function targetOf(id,loud,len){
 id=id.split('@')[0];
 if(KEEP.test(id)||KISS_SE.has(id)||DESIGN.test(id))return loud;
 if(BIG.test(id))return loud>-18?-18+(loud+18)*.6:loud;
 if(HERO.test(id))return Math.min(Math.max(loud,-18),loud+4);
 if(loud>-18)loud=-18+(loud+18)*.35;
 if(len<.5)loud=Math.min(loud,-19);
 return loud<-31?-31+(loud+31)*.6:loud;
}
/** 200 Hz より下だけの大きさ（dB）。低い音どうしの強さくらべに使う。主人公の攻撃は 6 dB 強いとみなす（手ごたえが、ほかの音に消されない） */
const lowDb=(x)=>x.to+10*Math.log10(x.low||1e-6)+(HERO.test(x.id)?6:0);
/** 低い音が効いている SE（200 Hz より下が、エネルギーの 2.5 割以上で、小さすぎない） */
const isLow=(x)=>!x.err&&!KEEP.test(x.id)&&!KISS_SE.has(x.id)&&!DESIGN.test(x.id)&&x.low>=.25&&lowDb(x)>-28;
const lowText=(rows)=>{const v=rows.filter(isLow);let t='// 低い音が効いている SE：[200 Hz より下だけの大きさ（dB。そろえたあと。主人公の攻撃は +6）, 低い音が響いている秒数]。重なったとき、弱いほうの低音が譲る（core/audio.js の yieldLow）\nexport const SE_LOW = {\n';for(let i=0;i<v.length;i+=6)t+='  '+v.slice(i,i+6).map(x=>`${x.id}: [${Math.round(lowDb(x))}, ${x.lowEnd}]`).join(', ')+(i+6<v.length?',':'')+'\n';return t+'};\n';};
function report(rows,ms){
 const bad=rows.filter(x=>x.err||x.peak<.004);if(bad.length)console.log('鳴らない：'+bad.map(x=>x.id+' '+(x.err??'')).join(', '));
 const trim={};for(const x of rows){if(x.err)continue;const d=targetOf(x.id,x.loud,x.len)-x.loud;x.to=x.loud+d;if(Math.abs(d)>=.5)trim[x.id]=+Math.pow(10,d/20).toFixed(2);}
 const q=(k)=>{const v=rows.filter(x=>!x.err&&!KEEP.test(x.id)).map(x=>x[k]).sort((p,r)=>p-r);return [.05,.5,.95].map(p=>v[Math.floor((v.length-1)*p)].toFixed(1)).join(' / ');};
 console.log(`${rows.length} 音・${(ms/1000).toFixed(0)} 秒。大きさ（小さいほう 5%／中央／大きいほう 95%）：そのまま ${q('loud')} → そろえたあと ${q('to')}`);
 console.log('ピーク 1.0 超：そのまま '+(rows.filter(x=>x.peak>1).map(x=>x.id).join(', ')||'なし')+' → そろえたあと '+(rows.filter(x=>x.peak*(trim[x.id]??1)>1).map(x=>x.id).join(', ')||'なし'));
 if(ONLY.length)for(const x of rows)console.log(`  ${x.id}  ${x.loud} dB → ${x.to?.toFixed(1)} dB（×${trim[x.id]??1}） ピーク ${x.peak} 長さ ${x.len} 秒`);
 if(WRITE&&!ONLY.length){const keys=Object.keys(trim);let t='// File: src/data/seTrim.js\n// 効果音の大きさをそろえる倍率（2026-12-22）。手で書かない：node tools/se-level.mjs --write で作り直す\n//   SE_TABLE の gain に掛ける（core/audio.js の playSE）。balance の audio.seTrim: false で、前の大きさに戻る。書いていない音は ×1\nexport const SE_TRIM = {\n';
  for(let i=0;i<keys.length;i+=6)t+='  '+keys.slice(i,i+6).map(k=>`${k}: ${trim[k]}`).join(', ')+(i+6<keys.length?',':'')+'\n';fs.writeFileSync('src/data/seTrim.js',t+'};\n'+lowText(rows));console.log('書きました：src/data/seTrim.js（'+keys.length+' 音・低い音が主 '+rows.filter(isLow).length+' 音）');}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
const exe=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>fs.existsSync(p));
const vp=await free(),cp=await free();const vite=spawn(process.execPath,['tools/proof/viteServer.mjs',String(vp)],{cwd:ROOT,stdio:['ignore','pipe','pipe']});
await new Promise(r=>vite.stdout.on('data',d=>/Local/.test(String(d))&&r()));
const prof=fs.mkdtempSync(path.join(os.tmpdir(),'se-m-'));const br=spawn(exe,['--headless=new',`--remote-debugging-port=${cp}`,`--user-data-dir=${prof}`,'--mute-audio','about:blank'],{stdio:'ignore'});
try{let l;for(let i=0;i<60&&!l;i++){try{l=await(await fetch(`http://127.0.0.1:${cp}/json/list`)).json();}catch{await sleep(250);}}
 const ws=new WebSocket(l.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const w=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(w.has(m.id)){w.get(m.id)(m);w.delete(m.id);}};
 const send=(method,params)=>new Promise(r=>{const k=++id;w.set(k,r);ws.send(JSON.stringify({id:k,method,params}));});
 await send('Page.navigate',{url:`http://localhost:${vp}/?tips=off`});await sleep(3500);
 const files=fs.readdirSync('public/assets/se');
 const expr=`(async()=>{const A=await import('/src/core/audio.js');const {SE_TABLE}=await import('/src/data/seTable.js');const {buildGrainBank,loadBorrowed}=await import('/src/core/grainBank.js');const {makeStereoNoise}=await import('/src/core/seMaster.js');const {KISS_SE}=await import('/src/data/kissSounds.js');const {B}=await import('/src/data/balance.js');
 const sr=44100;const bufs=new Map();const dc=new OfflineAudioContext(2,sr,sr);for(const f of ${JSON.stringify(files)}){const r=await fetch('/assets/se/'+f);bufs.set(f.replace(/\\.\\w+$/,''),await dc.decodeAudioData(await r.arrayBuffer()));}
 await loadBorrowed(dc,bufs,'/');let bank=null;try{bank=buildGrainBank(bufs);}catch(e){}
 const only=${JSON.stringify(ONLY)};const ids=only.length?only:Object.keys(SE_TABLE);const out=[];
 const one=async(key)=>{const [id,q]=key.split('@');const params=Object.fromEntries((q??'').split('&').filter(Boolean).map(v=>v.split('=')));const def=SE_TABLE[id];const ctx=new OfflineAudioContext(2,sr*5,sr);const g=ctx.createGain();g.gain.value=(def.gain??1)*(KISS_SE.has(id)?B.audio.kissSeMul??1:1);
  const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=38;hp.Q.value=.5;const sh=ctx.createBiquadFilter();sh.type='highshelf';sh.frequency.value=1500;sh.gain.value=4;
  const mg=ctx.createChannelMerger(4);const s1=ctx.createChannelSplitter(2),s2=ctx.createChannelSplitter(2);const c4=null;
  g.connect(ctx.destination);let err=null,end=0,src=0,file=false;
  if(bufs.has(id)){file=true;const b=ctx.createBufferSource();b.buffer=bufs.get(id);b.connect(g);b.start(0.01);end=b.buffer.duration;src=1;}
  else{const f=A.SYNTH[def.synth];if(!f)return {id,err:'no synth'};const rig={ctx,out:g,t0:0.01,rate:1,noiseBuffer:makeStereoNoise(ctx,{sec:3,corr:.7}),sources:[],end:0,params,grains:bank};try{f(rig);}catch(e){err=String(e).slice(0,80);}end=rig.end;src=rig.sources.length;}
  const buf=await ctx.startRendering();const c2=new OfflineAudioContext(2,buf.length,sr);const b2=c2.createBufferSource();b2.buffer=buf;const h2=c2.createBiquadFilter();h2.type='highpass';h2.frequency.value=38;h2.Q.value=.5;const q2=c2.createBiquadFilter();q2.type='highshelf';q2.frequency.value=1500;q2.gain.value=4;b2.connect(h2).connect(q2).connect(c2.destination);b2.start();const kb=await c2.startRendering();
  const L=buf.getChannelData(0),R=buf.getChannelData(1),KL=kb.getChannelData(0),KR=kb.getChannelData(1);let peak=0,last=0,first=-1;let e0=0,e1=0,lowEnd=0;{const c=1-Math.exp(-2*Math.PI*200/sr),h=Math.round(sr*.02),env=[];let a=0,b=0,s=0;for(let i=0;i<L.length;i++){const v=(L[i]+R[i])*.5;a+=c*(v-a);b+=c*(a-b);e0+=v*v;e1+=b*b;s+=b*b;if(i%h===h-1){env.push(s);s=0;}}const top=Math.max(...env);for(let i=0;i<env.length;i++)if(env[i]>top*.06)lowEnd=(i+1)*.02;}for(let i=0;i<L.length;i++){const a=Math.max(Math.abs(L[i]),Math.abs(R[i]));if(a>peak)peak=a;}
  const th=Math.max(.0015,peak*.02);for(let i=0;i<L.length;i++){const a=Math.max(Math.abs(L[i]),Math.abs(R[i]));if(a>th){last=i;if(first<0)first=i;}}
  const win=Math.round(sr*.2),hop=Math.round(sr*.05);let mx=0,mxAt=0;for(let s=0;s+win<L.length;s+=hop){let e=0;for(let i=s;i<s+win;i++)e+=KL[i]*KL[i]+KR[i]*KR[i];if(e>mx){mx=e;mxAt=s;}}
  const loud=mx>0?-0.691+10*Math.log10(mx/win):-99;
  return {id:key,file,err,peak:+peak.toFixed(3),loud:+loud.toFixed(1),low:+(e1/(e0||1)).toFixed(2),lowEnd:+lowEnd.toFixed(2),len:+((last-first)/sr).toFixed(2)};};
 for(let i=0;i<ids.length;i+=8)out.push(...await Promise.all(ids.slice(i,i+8).map(one)));return JSON.stringify(out);})()`;
 const t=Date.now();const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails)console.log(JSON.stringify(r.result.exceptionDetails).slice(0,600));else{report(JSON.parse(r.result.result.value),Date.now()-t);}ws.close();
}finally{for(const p of [vite,br])spawnSync('taskkill',['/T','/F','/PID',String(p.pid)],{stdio:'ignore'});await sleep(300);try{fs.rmSync(prof,{recursive:true,force:true});}catch{}}
process.exit(0);
}

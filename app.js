{
/* Prospect HQ TV display engine, "Bot Office" (cozy pixel RPG style). Shared by Cleaning + Painting.
   Everything company-specific (brand, rooms, bots, schedules, words) lives in config.js (window.HQ).
   Data: data.enc.json (AES-GCM, password kept on the TV). Accepts either {jobs:[...]} or Maple's
   aggregate feed {office:{synced,week,lastWeek,month,google,alerts}}. Weather from Open-Meteo. */
const LAT=42.49,LON=-71.52;
let DATA={updated:"",jobs:[],alerts:[]};
let WX=null;
const Q=new URLSearchParams(location.search);
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>(n<10?"0":"")+n;
const key=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const parseKey=k=>{const p=k.split("-");return new Date(+p[0],+p[1]-1,+p[2])};
const DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"],LDAYS=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
const money=n=>"$"+Math.round(n).toLocaleString("en-US");
const hm=s=>{const p=String(s||"0:0").split(":");return +p[0]*60+ +p[1]};
const addDays=(d,n)=>{const x=new Date(d.getTime());x.setDate(x.getDate()+n);return x};
const minsOf=d=>d.getHours()*60+d.getMinutes()+d.getSeconds()/60;
function tm(min,ap){let h=Math.floor(min/60),m=Math.floor(min%60);const a=h>=12?"PM":"AM";h=h%12||12;return h+":"+pad(m)+(ap===false?"":" "+a)}
function t12(d){let h=d.getHours(),m=d.getMinutes();const a=h>=12?"PM":"AM";h=h%12||12;return h+(m?":"+pad(m):"")+" "+a}
const first=w=>String(w||"").split(" ")[0];

/* ---------- clock: always US Eastern (?fast=60&at=2026-12-15T15:55 for testing) ---------- */
const FMT=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric",second:"numeric",hourCycle:"h23"});
function etWall(ms){const o={};FMT.formatToParts(new Date(ms)).forEach(p=>o[p.type]=p.value);return new Date(+o.year,+o.month-1,+o.day,(+o.hour)%24,+o.minute,+o.second)}
const FAST=Math.max(1,+Q.get("fast")||1),T0=Date.now(),START=Q.get("at")?new Date(Q.get("at")):etWall(T0);
function now(){return FAST===1&&!Q.get("at")?etWall(Date.now()):new Date(START.getTime()+(Date.now()-T0)*FAST)}

/* ---------- jobs ---------- */
function jobsOn(k){return(DATA.jobs||[]).filter(j=>j.d===k).sort((a,b)=>hm(a.s)-hm(b.s))}
function mondayOf(d){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return x}
function jobStart(j){const d=parseKey(j.d);d.setMinutes(hm(j.s));return d}
function jobEnd(j){const d=parseKey(j.d);d.setMinutes(hm(j.e));return d}
function weekJobs(mon){const ks=[];for(let i=0;i<6;i++)ks.push(key(addDays(mon,i)));return(DATA.jobs||[]).filter(j=>ks.indexOf(j.d)>=0)}
const sum=a=>a.reduce((s,j)=>s+(+j.price||0),0);
/* aggregate feed (Maple's bot-office-feed.json): per-day counts + amounts, no customer details */
function aggDay(k){const A=DATA.agg;if(!A)return null;const ds=[].concat((A.week&&A.week.days)||[],(A.month&&A.month.days)||[]);
  const r=ds.filter(x=>x.d===k&&+x.jobs>0);return r.length?r[0]:null}
function aggDays(){const A=DATA.agg;if(!A)return[];const m={};[].concat((A.month&&A.month.days)||[],(A.week&&A.week.days)||[]).forEach(x=>{if(+x.jobs>0)m[x.d]=Object.assign({},m[x.d]||{},x)});return Object.keys(m).sort().map(k=>m[k])}
const aggMode=()=>!!DATA.agg&&!(DATA.jobs||[]).length;
const nWord=n=>n+" "+(n===1?WORD.one:WORD.plural);
function outNow(n){/* Miguel + W64 are out from 30 min before a clean until 30 min after */
  return jobsOn(key(n)).filter(j=>n>=new Date(jobStart(j)-30*60000)&&n<new Date(jobEnd(j).getTime()+30*60000))[0]||null}

/* ---------- bot schedules ---------- */
function everyOther(anchor,skip){const A=parseKey(anchor);skip=skip||[];return d=>{const k=key(d);if(skip.indexOf(k)>=0)return false;const diff=Math.round((parseKey(k)-A)/864e5);return diff>=0&&diff%2===0}}
function at(d,h,m){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setHours(h,m,0,0);return x}
function nextDaily(n,h,m,ok){for(let i=0;i<45;i++){const d=at(addDays(n,i),h,m);if(d>n&&(!ok||ok(d)))return d}return null}
function inWin(n,h,m,len,ok){const s=at(n,h,m);return n>=s&&n<new Date(s.getTime()+len*60000)&&(!ok||ok(s))}
function nextEvery(n,step,h0,h1,off){off=off||0;let d=new Date(n.getTime()-off*60000);d.setSeconds(0,0);d.setMinutes(Math.floor(d.getMinutes()/step)*step+step);d=new Date(d.getTime()+off*60000);
  for(let i=0;i<400;i++){const m=d.getHours()*60+d.getMinutes();if(m>=h0*60+off&&m<=h1*60+(off?off-60:0))return d;d=new Date(d.getTime()+step*60000)}return null}
function everyActive(n,step,h0,h1,len,off){off=off||0;const m=minsOf(n);return m>=h0*60+off&&m<h1*60+off+len&&((m-off)%step+step)%step<len}
const dow=a=>d=>a.indexOf(d.getDay())>=0;
const CFG=window.HQ({nextDaily,nextEvery,inWin,everyActive,dow,everyOther,at});
const RUNS=CFG.runs,CAST=CFG.cast,WORD=CFG.words;
const CASTBY={};CAST.forEach(c=>CASTBY[c.id]=c);
/* closed days (only runs marked closedOk keep going) and paused runs (no countdown) */
const CLOSED=new Set(CFG.closed||[]),isClosed=n=>CLOSED.has(key(n));
RUNS.forEach(r=>{const nx=r.next,ac=r.act;
  if(r.paused){r.next=()=>null;r.act=()=>false;return}
  if(r.closedOk)return;
  r.next=n=>{let d=nx(n),i=0;while(d&&isClosed(d)&&i++<40)d=nx(at(addDays(d,1),0,0));return d};
  r.act=n=>!isClosed(n)&&ac(n)});
function cd(d,n){if(!d)return"";const ms=d-n;if(ms<60000)return"now";const m=Math.round(ms/60000);if(m<60)return"in "+m+"m";const h=Math.floor(m/60),mm=m%60;if(h<24)return"in "+h+"h "+pad(mm)+"m";const dd=Math.floor(h/24);return"in "+dd+"d "+(h%24)+"h"}
function when(d,n){if(!d)return"";const a=key(n),b=key(d);if(a===b)return t12(d);if(key(addDays(n,1))===b)return"Tmrw "+t12(d);return DAYS[d.getDay()]+" "+t12(d)}
function okd(){try{return JSON.parse(localStorage.getItem(CFG.store+"-ok")||"[]")}catch(e){return[]}}
function alerts(){const dz=okd().concat(DATA.skip||[]);return(DATA.alerts||[]).filter(a=>dz.indexOf(String(a.id))<0)}
const nightAt=n=>{const m=minsOf(n);return m<6*60+15||m>=21*60+10};
function agentState(id,n){
  const night=nightAt(n),A=alerts();
  const C=CASTBY[id];
  if(C.soon)return{mode:"sleep",text:C.soon,chip:C.soonChip||"soon"};
  if(C.status)return{mode:night?"sleep":"idle",text:C.status,chip:C.statusChip||"live"};
  const pr=RUNS.filter(r=>r.bot===id&&r.paused)[0];if(pr)return{mode:"sleep",text:pr.paused,chip:"paused"};
  if(id==="ava")return{mode:"work",text:CFG.avaText||"Answering calls 24/7",chip:"24/7",always:1};
  if(id==="miguel"){const o=outNow(n);if(o)return{mode:"out",text:WORD.out+(o.town?" · "+o.town:""),chip:"out"};
    if(A.length)return{mode:"idle",text:A.length+" need"+(A.length>1?"":"s")+" your OK",chip:"OK?",flag:1};
    return{mode:night?"sleep":"idle",text:night?"Off for the night":(CFG.bossText||"Approves everything"),chip:(CFG.bossChip||"Owner")}}
  if(id==="claude")return{mode:night?"sleep":"idle",text:night?"Workshop closed":"Workshop · on call",chip:"IT"};
  if(id==="maple"){const r=RUNS.filter(r=>r.bot==="maple"&&r.act(n))[0];if(r)return{mode:"work",text:r.doing,chip:"now"};
    const busy=RUNS.filter(r=>r.bot!=="maple"&&r.act(n)).map(r=>r.name);
    return{mode:night?"sleep":"idle",text:busy.length?"Watching "+busy[0]:night?"Resting till morning":"Running all the bots",chip:"HQ"}}
  const r=RUNS.filter(r=>r.bot===id)[0];if(!r)return{mode:night?"sleep":"idle",text:"",chip:""};
  const nx=r.next(n),kind=(CFG.alertKind||{})[id];
  if(A.some(a=>a.bot===id||(kind&&a.kind===kind&&!a.bot)))return{mode:"wait",text:"Draft needs your OK",chip:"OK?"};
  if(r.act(n))return{mode:"work",text:typeof r.doing==="function"?r.doing(n):r.doing,chip:"now"};
  if(night&&!(nx&&nx-n<45*60000))return{mode:"sleep",text:"Asleep · next "+when(nx,n),chip:cd(nx,n).replace("in ","")};
  return{mode:"idle",text:"Next run "+when(nx,n),chip:cd(nx,n).replace("in ","")};
}

/* ---------- the office floor plan (30 x 10 tiles), from config ---------- */
const PR=CFG.rooms,RM={};PR.forEach(r=>RM[r.id]=r);
const HALL=4.8;
const SPOTS=Object.assign({},CFG.spots);
PR.forEach(r=>{if(r.who)SPOTS[r.who]={x:(r.x0+r.x1)/2-.45,y:r.y0===0?2.4:7.3,app:1.1,seat:1}});
CAST.forEach(c=>{if(!SPOTS[c.id])console.warn("no desk for",c.id)});
const ERRANDS=Object.keys(CFG.spots);

/* ---------- simulation: who walks where ---------- */
let rs=42;const rand=()=>{rs=(rs*1664525+1013904223)>>>0;return rs/4294967296};
const AG=CAST.map((c,i)=>{const s=SPOTS[c.id];return{c:c,i:i,x:s.x,y:s.y,path:[],at:c.id,target:c.id,pose:"sit",goal:"sit",walkT:0,errUntil:0,seed:i*7.3,st:{mode:"idle",text:""}}});
function route(a,to){const b=SPOTS[to],from=SPOTS[a.at],j=(a.i%3-1)*.35,bx=b.x+(b.seat?0:j),pts=[];
  const on=from&&Math.abs(a.x-from.x)<.05&&Math.abs(a.y-from.y)<.05,ap=on&&from.app?from.app:0;
  if(ap)pts.push({x:a.x+ap,y:a.y});if(Math.abs(a.y-HALL)>.05)pts.push({x:a.x+ap,y:HALL});
  const bap=b.app||0;pts.push({x:bx+bap,y:HALL});if(Math.abs(b.y-HALL)>.05)pts.push({x:bx+bap,y:b.y});if(bap)pts.push({x:bx,y:b.y});
  a.path=pts;a.target=to}
function decide(n,t){AG.forEach(a=>{const id=a.c.id,st=agentState(id,n);a.st=st;
  let tgt=id,pose=st.mode==="work"?"type":st.mode==="sleep"?"sleep":"sit";
  if(id==="claude"&&st.mode==="idle")pose=(Math.floor(t/9+a.seed)%3===0)?"type":"sit";
  if(st.mode==="wait"){tgt="mdoor";pose="stand"}
  else if(st.mode==="idle"&&id!=="ava"&&!CASTBY[id].soon){
    if(a.errand&&t<a.errUntil){tgt=a.errand;pose="stand"}
    else{a.errand=null;if(a.at===id&&!a.path.length&&rand()<(id==="miguel"?.006:.01)){const E=ERRANDS.filter(e=>!(e==="mdoor"&&id==="miguel"));a.errand=E[Math.floor(rand()*E.length)];a.errUntil=t+999;tgt=a.errand;pose="stand"}}}
  if(tgt!==a.target)route(a,tgt);a.goal=pose})}
function step(dt,t){AG.forEach(a=>{if(!a.path.length){a.pose=a.goal;if(a.at!==a.target){a.at=a.target;if(a.errand&&a.target===a.errand)a.errUntil=t+4+((a.seed*13)%5)}return}
  const p=a.path[0],dx=p.x-a.x,dy=p.y-a.y,dist=Math.hypot(dx,dy),mv=1.8*dt;a.pose="walk";a.walkT+=dt;
  if(dist<=mv){a.x=p.x;a.y=p.y;a.path.shift()}else{a.x+=dx/dist*mv;a.y+=dy/dist*mv}})}
function settle(n){decide(n,0);AG.forEach(a=>{const s=SPOTS[a.target];a.x=s.x;a.y=s.y;a.path=[];a.at=a.target;a.pose=a.goal})}

/* ---------- drawing helpers ---------- */
const R=(c,x,y,w,h,col)=>{c.fillStyle=col;const X=Math.round(x),Y=Math.round(y);c.fillRect(X,Y,Math.round(x+w)-X,Math.round(y+h)-Y)};
function rr(c,x,y,w,h,r){r=Math.max(0,Math.min(r,w/2,h/2));c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function hx(h){const n=parseInt(h.slice(1),16);return[n>>16,(n>>8)&255,n&255]}
function mix(a,b,t){const A=hx(a),B=hx(b);return"#"+A.map((v,i)=>{const s=Math.round(v+(B[i]-v)*t).toString(16);return s.length<2?"0"+s:s}).join("")}
const rgba=(h,a)=>{const v=hx(h);return`rgba(${v[0]},${v[1]},${v[2]},${a})`};
function sky(h){if(h<6.3||h>=17.6)return["#0a1433","#24356a"];if(h<7.4)return["#f3a27c","#ffd8a3"];if(h>=16.2)return["#4b3b7c","#f2906c"];return["#62b8ec","#c4e8f8"]}
function skyRect(c,x,y,w,h,e){const s=sky(e.hour),g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,s[0]);g.addColorStop(1,s[1]);c.fillStyle=g;c.fillRect(x,y,w,h);
  if(e.dark>.5){c.fillStyle="rgba(255,255,255,.8)";for(let i=0;i<5;i++)c.fillRect(x+((i*37)%Math.max(1,Math.floor(w))),y+((i*23)%Math.max(1,Math.floor(h*.6))),1.5,1.5)}
  if(e.snow){c.fillStyle="#fff";for(let i=0;i<w*h/300;i++)c.fillRect(x+((i*53)%Math.max(1,Math.floor(w))),y+((i*31)%Math.max(1,Math.floor(h))),2,2)}}
function xmasTree(c,x,y,h){R(c,x-h*.06,y-h*.14,h*.12,h*.14,"#6b4426");
  [[.18,.36,.5],[.34,.3,.42],[.52,.22,.32],[.68,.14,.22]].forEach((q,i)=>{c.fillStyle=i%2?"#2f8a4a":"#27773f";c.beginPath();c.moveTo(x-h*q[1],y-h*q[0]+h*.04);c.lineTo(x,y-h*(q[0]+q[2]));c.lineTo(x+h*q[1],y-h*q[0]+h*.04);c.closePath();c.fill()});
  const cols=["#ff4d4d","#ffd257","#6fd3ff","#ff9df0"];for(let i=0;i<9;i++){const yy=y-h*(.22+(i%4)*.14),xx=x+(((i*37)%10)/10-.5)*h*.36*(1-(i%4)*.22);c.fillStyle=cols[i%4];c.beginPath();c.arc(xx,yy,Math.max(1.5,h*.028),0,7);c.fill()}
  c.fillStyle="#ffd257";c.beginPath();c.arc(x,y-h*.9,h*.05,0,7);c.fill()}

function leaf(c,x,y,s,rot,col,OL,lw){/* maple leaf, centered, s = half-height */
  const P=[[0,-1],[.18,-.62],[.42,-.78],[.36,-.4],[.86,-.5],[.66,-.18],[.9,.02],[.5,.12],[.56,.36],[.16,.24],[.06,.5],[0,.42]];
  c.save();c.translate(x,y);c.rotate(rot);c.beginPath();P.forEach((p,i)=>i?c.lineTo(p[0]*s,p[1]*s):c.moveTo(p[0]*s,p[1]*s));for(let i=P.length-1;i>=0;i--)c.lineTo(-P[i][0]*s,P[i][1]*s);c.closePath();
  c.fillStyle=col;c.fill();c.lineWidth=lw;c.strokeStyle=OL;c.stroke();c.beginPath();c.moveTo(0,s*.42);c.lineTo(0,s*.85);c.stroke();c.restore()}
/* characters: chunky but rounded, outlined so they read from across the room; every bot has its own build */
function person(c,x,fy,h,a,t,dec){
  const C=a.c,pose=a.pose;let id=C.id;const sl=pose==="sleep",ty=pose==="type",wk=pose==="walk",sit=pose==="sit"||ty||sl;
  const OL="#2a1d12",lw=Math.max(2,h*.035),blink=!sl&&((t+a.seed)%4.3)<.14;
  const bob=wk?Math.abs(Math.sin(a.walkT*8))*h*.03:0,y=fy-bob;
  const S=(col)=>{c.fillStyle=col;c.fill();c.lineWidth=lw;c.strokeStyle=OL;c.stroke()};
  const circ=(cx,cy,r)=>{c.beginPath();c.arc(cx,cy,r,0,7)};
  c.fillStyle="rgba(0,0,0,.22)";c.beginPath();c.ellipse(x,fy,h*.24,h*.07,0,0,7);c.fill();
  const lg=wk?Math.sin(a.walkT*8)*h*.05:0,ar=ty?Math.sin(t*16+a.i)*h*.035:wk?Math.sin(a.walkT*8)*h*.03:0;
  const zz=hy=>{if(!sl)return;c.save();c.fillStyle="#fff";c.font=`800 ${h*.2}px Outfit,sans-serif`;for(let i=0;i<2;i++){const k=(t*.5+i*.5)%1;c.globalAlpha=1-k;c.fillText("z",x+h*.25+k*h*.12+i*h*.05,hy-h*.45-k*h*.25)}c.restore()};
  const headset=(cx,cy,r,side)=>{c.strokeStyle="#2b2f35";c.lineWidth=lw*1.3;c.beginPath();c.arc(cx,cy,r,Math.PI*1.08,Math.PI*1.92);c.stroke();
    rr(c,cx-r-h*.04,cy-h*.06,h*.08,h*.14,h*.03);S("#3a3d42");rr(c,cx+r-h*.04,cy-h*.06,h*.08,h*.14,h*.03);S("#3a3d42");
    c.strokeStyle="#2b2f35";c.lineWidth=lw;c.beginPath();c.moveTo(cx+side*r,cy+h*.05);c.quadraticCurveTo(cx+side*r*.9,cy+h*.16,cx+side*h*.07,cy+h*.15);c.stroke();circ(cx+side*h*.06,cy+h*.15,h*.025);S("#3a3d42")};

  /* ---- Maple: the autumn owl operator ---- */
  if(id==="maple"){
    const wf=ty?Math.sin(t*14)*h*.03:wk?Math.sin(a.walkT*8)*h*.04:0;
    if(!sit){c.strokeStyle="#b5652b";c.lineWidth=lw*1.4;[-1,1].forEach(k=>{c.beginPath();c.moveTo(x+k*h*.08,y-h*.12);c.lineTo(x+k*h*.08,y-h*.01+(k>0?lg:-lg)*.4);c.stroke()})}
    c.beginPath();c.ellipse(x,y-h*.4,h*.27,h*.33,0,0,7);S("#c9772f");
    c.beginPath();c.ellipse(x,y-h*.33,h*.17,h*.21,0,0,7);c.fillStyle="#f2dfb8";c.fill();
    c.strokeStyle="rgba(150,90,40,.5)";c.lineWidth=lw*.7;for(let r=0;r<3;r++)for(let k=-1;k<=1;k++){c.beginPath();c.arc(x+k*h*.07,y-h*(.42-r*.08),h*.035,.2,Math.PI-.2);c.stroke()}
    [-1,1].forEach(k=>{c.beginPath();c.ellipse(x+k*h*.26,y-h*.36+(k>0?wf:-wf),h*.07,h*.18,k*.18,0,7);S("#9c5624")});
    c.strokeStyle="#3a3d42";c.lineWidth=lw*1.1;c.beginPath();c.moveTo(x+h*.2,y-h*.6);c.lineTo(x-h*.12,y-h*.22);c.stroke();rr(c,x-h*.2,y-h*.27,h*.14,h*.12,h*.025);S("#3a3d42");R(c,x-h*.14,y-h*.23,h*.03,h*.03,"#e0a81e");
    const hy=y-h*.7+(sl?h*.03:0);
    leaf(c,x-h*.2,hy-h*.2,h*.13,-.45,"#e8892b",OL,lw*.8);leaf(c,x+h*.2,hy-h*.2,h*.13,.45,"#e8892b",OL,lw*.8);
    c.beginPath();c.ellipse(x,hy,h*.26,h*.22,0,0,7);S("#c9772f");
    [-1,1].forEach(k=>{circ(x+k*h*.1,hy,h*.11);c.fillStyle="#f6e7c6";c.fill()});
    if(sl){[-1,1].forEach(k=>{c.strokeStyle=OL;c.lineWidth=lw;c.beginPath();c.arc(x+k*h*.1,hy,h*.05,.3,Math.PI-.3);c.stroke()})}
    else if(!blink){[-1,1].forEach(k=>{circ(x+k*h*.1,hy,h*.065);c.fillStyle="#111";c.fill();circ(x+k*h*.1-h*.02,hy-h*.025,h*.02);c.fillStyle="#fff";c.fill()})}
    c.beginPath();c.moveTo(x-h*.035,hy+h*.04);c.lineTo(x+h*.035,hy+h*.04);c.lineTo(x,hy+h*.11);c.closePath();S("#d9a441");
    headset(x,hy,h*.25,1);if(dec){circ(x-h*.2,hy-h*.12,h*.025);c.fillStyle="#3fae5a";c.fill()}
    zz(hy);return}

  /* ---- Claude: little terracotta body + the spark for a head ---- */
  if(id==="claude"){
    const lc="#94452b";
    if(!sit){rr(c,x-h*.13,y-h*.15+lg,h*.1,h*.15-lg,h*.04);S(lc);rr(c,x+h*.03,y-h*.15-lg,h*.1,h*.15+lg,h*.04);S(lc)}else{rr(c,x-h*.13,y-h*.15,h*.1,h*.09,h*.04);S(lc);rr(c,x+h*.03,y-h*.15,h*.1,h*.09,h*.04);S(lc)}
    rr(c,x-h*.26,y-h*.4+ar,h*.09,h*.2,h*.045);S(lc);rr(c,x+h*.17,y-h*.4-ar,h*.09,h*.2,h*.045);S(lc);
    rr(c,x-h*.19,y-h*.44,h*.38,h*.31,h*.14);S("#f0e6d8");rr(c,x-h*.19,y-h*.3,h*.38,h*.06,h*.02);c.fillStyle="#d97757";c.fill();
    if(!ty&&!sl){rr(c,x+h*.17,y-h*.27,h*.16,h*.035,h*.015);S("#aab4bc")}
    const hy=y-h*.66+(sl?h*.03:0),rot=sl?0:Math.sin(t*.6+a.seed)*.08;
    c.save();c.translate(x,hy);c.rotate(rot);c.lineCap="round";
    for(let i=0;i<8;i++){const an=i/8*Math.PI*2+Math.PI/8,L=h*(i%2?.2:.26);c.strokeStyle=OL;c.lineWidth=h*.12+lw*2;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(an)*L,Math.sin(an)*L);c.stroke()}
    for(let i=0;i<8;i++){const an=i/8*Math.PI*2+Math.PI/8,L=h*(i%2?.2:.26);c.strokeStyle="#d97757";c.lineWidth=h*.12;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(an)*L,Math.sin(an)*L);c.stroke()}
    circ(0,0,h*.15);c.fillStyle="#d97757";c.fill();c.restore();c.lineCap="butt";
    if(sl){[-1,1].forEach(k=>R(c,x+k*h*.06-h*.03,hy,h*.06,h*.02,"#5a2a18"))}else if(!blink){[-1,1].forEach(k=>{rr(c,x+k*h*.06-h*.022,hy-h*.05,h*.044,h*.075,h*.02);c.fillStyle="#2a1208";c.fill()})}
    zz(hy);return}

  /* ---- Miguel ---- */
  if(C.kind==="human"){
    const lc="#2f3640";
    if(!sit){rr(c,x-h*.15,y-h*.16+lg,h*.12,h*.16-lg,h*.04);S(lc);rr(c,x+h*.03,y-h*.16-lg,h*.12,h*.16+lg,h*.04);S(lc)}else{rr(c,x-h*.15,y-h*.16,h*.12,h*.1,h*.04);S(lc);rr(c,x+h*.03,y-h*.16,h*.12,h*.1,h*.04);S(lc)}
    rr(c,x-h*.29,y-h*.42+ar,h*.1,h*.22,h*.05);S(C.col);rr(c,x+h*.19,y-h*.42-ar,h*.1,h*.22,h*.05);S(C.col);
    rr(c,x-h*.22,y-h*.46,h*.44,h*.33,h*.1);S(C.col);c.fillStyle="#e9eef2";c.beginPath();c.moveTo(x-h*.07,y-h*.46);c.lineTo(x,y-h*.38);c.lineTo(x+h*.07,y-h*.46);c.fill();
    const hy=y-h*.47+(sl?h*.04:0);
    rr(c,x-h*.24,hy-h*.44,h*.48,h*.44,h*.16);S(C.skin);
    c.beginPath();c.moveTo(x-h*.25,hy-h*.26);c.quadraticCurveTo(x-h*.26,hy-h*.47,x,hy-h*.47);c.quadraticCurveTo(x+h*.26,hy-h*.47,x+h*.25,hy-h*.26);c.lineTo(x+h*.18,hy-h*.33);c.lineTo(x-h*.18,hy-h*.33);c.closePath();S(C.hair);
    if(dec){c.beginPath();c.moveTo(x-h*.26,hy-h*.36);c.quadraticCurveTo(x,hy-h*.78,x+h*.32,hy-h*.6);c.lineTo(x+h*.24,hy-h*.38);c.closePath();S("#d62f2f");rr(c,x-h*.28,hy-h*.42,h*.56,h*.09,h*.045);S("#f4f4f4");circ(x+h*.33,hy-h*.6,h*.055);S("#ffffff")}
    c.fillStyle="#1b1b1b";if(sl){R(c,x-h*.13,hy-h*.17,h*.08,h*.02,"#3a2418");R(c,x+h*.05,hy-h*.17,h*.08,h*.02,"#3a2418")}else if(!blink){rr(c,x-h*.12,hy-h*.22,h*.05,h*.07,h*.02);c.fill();rr(c,x+h*.07,hy-h*.22,h*.05,h*.07,h*.02);c.fill()}
    c.strokeStyle="#8a4a33";c.lineWidth=lw*.7;c.beginPath();c.arc(x,hy-h*.11,h*.05,.2,Math.PI-.2);c.stroke();
    zz(hy-h*.2);return}

  /* ---- the robots: shared body, each with its own head + gadget ---- */
  const lc=C.dark,dk=C.dark,col=C.col,eye=a.st.mode==="work"?"#7ff7e3":"#bfe9ff";
  id=C.style||id;
  const wheels=id==="b4"||id==="b6"||id==="fc";
  if(wheels){rr(c,x-h*.2,y-h*.12,h*.4,h*.1,h*.05);S("#3a3d42");[-1,0,1].forEach(k=>{circ(x+k*h*.12,y-h*.04,h*.045);S("#6b7178")})}
  else if(!sit){rr(c,x-h*.15,y-h*.16+lg,h*.12,h*.16-lg,h*.04);S(lc);rr(c,x+h*.03,y-h*.16-lg,h*.12,h*.16+lg,h*.04);S(lc)}
  else{rr(c,x-h*.15,y-h*.16,h*.12,h*.1,h*.04);S(lc);rr(c,x+h*.03,y-h*.16,h*.12,h*.1,h*.04);S(lc)}
  rr(c,x-h*.29,y-h*.42+ar,h*.1,h*.22,h*.05);S(dk);rr(c,x+h*.19,y-h*.42-ar,h*.1,h*.22,h*.05);S(dk);
  const bodyR={ava:h*.16,b1:h*.06,b2:h*.08,b3:h*.04,b4:h*.14,b5:h*.12,b6:h*.1,inv:h*.03,info:h*.12,fc:h*.15,est:h*.05}[id]||h*.1;
  rr(c,x-h*.22,y-h*.46,h*.44,h*.33,bodyR);S(col);
  if(id==="b3"){rr(c,x-h*.11,y-h*.38,h*.22,h*.14,h*.02);S("#fff8e8");c.strokeStyle=OL;c.lineWidth=lw*.7;c.beginPath();c.moveTo(x-h*.11,y-h*.38);c.lineTo(x,y-h*.3);c.lineTo(x+h*.11,y-h*.38);c.stroke()}
  else if(id==="b5"){c.fillStyle="#ffd257";star(c,x,y-h*.3,h*.07);c.fill();c.lineWidth=lw*.7;c.strokeStyle=OL;c.stroke()}
  else if(id==="inv"){c.fillStyle="#1f6b2e";c.font=`900 ${h*.2}px Outfit,sans-serif`;c.textAlign="center";c.textBaseline="middle";c.fillText("$",x,y-h*.3)}
  else if(id==="info"){circ(x,y-h*.3,h*.07);S("#fff8e8");c.fillStyle=OL;c.font=`900 ${h*.1}px Outfit,sans-serif`;c.textAlign="center";c.textBaseline="middle";c.fillText("i",x,y-h*.3)}
  else{rr(c,x-h*.06,y-h*.37,h*.12,h*.08,h*.03);c.fillStyle=ty?(Math.floor(t*6)%2?C.acc:"#fff"):mix(dk,"#000000",.2);c.fill()}
  const hy=y-h*.47+(sl?h*.04:0);
  if(id==="b2"){/* Reels: a camera for a head */
    rr(c,x-h*.28,hy-h*.36,h*.56,h*.34,h*.06);S(col);rr(c,x-h*.2,hy-h*.43,h*.16,h*.08,h*.02);S(dk);
    circ(x,hy-h*.19,h*.13);S("#2b2f35");circ(x,hy-h*.19,h*.08);c.fillStyle=sl?"#3a4048":"#5fb6ff";c.fill();
    if(!sl&&!blink){circ(x-h*.03,hy-h*.22,h*.025);c.fillStyle="#fff";c.fill()}
    circ(x+h*.2,hy-h*.3,h*.03);c.fillStyle=a.st.mode==="work"&&Math.floor(t*2)%2?"#ff3b30":"#7a1d16";c.fill();
  }else if(id==="b1"){/* Lead Alert: square head with an alarm light */
    rr(c,x-h*.025,hy-h*.5,h*.05,h*.1,h*.01);S(dk);c.beginPath();c.arc(x,hy-h*.44,h*.08,Math.PI,0);c.closePath();
    const on=a.st.mode==="work"&&Math.floor(t*4)%2;S(on?"#ff5a4a":"#ffb08a");if(on){c.save();c.globalAlpha=.25;circ(x,hy-h*.46,h*.16);c.fillStyle="#ff5a4a";c.fill();c.restore()}
    rr(c,x-h*.27,hy-h*.4,h*.54,h*.4,h*.05);S(col);rr(c,x-h*.2,hy-h*.31,h*.4,h*.22,h*.04);c.fillStyle="#18202b";c.fill();
    if(sl)[-1,1].forEach(k=>R(c,x+k*h*.08-h*.045,hy-h*.2,h*.09,h*.025,"#4f5d6a"));else if(!blink)[-1,1].forEach(k=>{rr(c,x+k*h*.08-h*.035,hy-h*.26,h*.07,h*.1,h*.02);c.fillStyle=eye;c.fill()});
  }else if(id==="b3"){/* Partner Outreach: tall box head with a mailbox flag */
    rr(c,x-h*.22,hy-h*.46,h*.44,h*.46,h*.04);S(col);R(c,x+h*.22,hy-h*.42,h*.03,h*.18,dk);c.beginPath();c.moveTo(x+h*.25,hy-h*.42);c.lineTo(x+h*.36,hy-h*.38);c.lineTo(x+h*.25,hy-h*.33);c.closePath();S("#e2573b");
    rr(c,x-h*.16,hy-h*.34,h*.32,h*.2,h*.1);c.fillStyle="#18202b";c.fill();
    if(sl)[-1,1].forEach(k=>R(c,x+k*h*.07-h*.04,hy-h*.24,h*.08,h*.025,"#4f5d6a"));else if(!blink)[-1,1].forEach(k=>{circ(x+k*h*.07,hy-h*.24,h*.035);c.fillStyle=eye;c.fill()});
    R(c,x-h*.1,hy-h*.09,h*.2,h*.025,dk);
  }else if(id==="b4"){/* Quote Follow-up: dome head, one big eye, clipboard */
    c.beginPath();c.arc(x,hy-h*.12,h*.26,Math.PI,0);c.lineTo(x+h*.26,hy);c.lineTo(x-h*.26,hy);c.closePath();S(col);
    circ(x,hy-h*.16,h*.1);S("#18202b");if(sl)R(c,x-h*.06,hy-h*.16,h*.12,h*.025,"#4f5d6a");else if(!blink){circ(x+Math.sin(t*.8)*h*.03,hy-h*.16,h*.05);c.fillStyle=eye;c.fill()}
    if(!ty&&!sl){rr(c,x+h*.17,y-h*.44,h*.15,h*.19,h*.02);S("#c49a6c");rr(c,x+h*.19,y-h*.41,h*.11,h*.14,h*.01);c.fillStyle="#fff";c.fill()}
  }else if(id==="b5"){/* Review Seeker: wide visor + star antenna */
    c.strokeStyle=OL;c.lineWidth=lw;c.beginPath();c.moveTo(x,hy-h*.36);c.lineTo(x,hy-h*.46);c.stroke();c.fillStyle="#ffd257";star(c,x,hy-h*.5,h*.07);c.fill();c.stroke();
    rr(c,x-h*.3,hy-h*.38,h*.6,h*.36,h*.18);S(col);rr(c,x-h*.25,hy-h*.29,h*.5,h*.14,h*.07);c.fillStyle="#18202b";c.fill();
    if(sl)[-1,1].forEach(k=>R(c,x+k*h*.1-h*.04,hy-h*.22,h*.08,h*.02,"#4f5d6a"));else if(!blink)[-1,1].forEach(k=>{rr(c,x+k*h*.1-h*.05,hy-h*.25,h*.1,h*.06,h*.03);c.fillStyle="#ffe08a";c.fill()});
  }else if(id==="b6"){/* Google Page: round head with a 4-colour badge */
    circ(x,hy-h*.2,h*.25);S(col);rr(c,x-h*.17,hy-h*.27,h*.34,h*.14,h*.07);c.fillStyle="#18202b";c.fill();
    if(sl)[-1,1].forEach(k=>R(c,x+k*h*.07-h*.04,hy-h*.2,h*.08,h*.02,"#4f5d6a"));else if(!blink)[-1,1].forEach(k=>{circ(x+k*h*.07,hy-h*.2,h*.035);c.fillStyle=eye;c.fill()});
    ["#4285f4","#ea4335","#fbbc05","#34a853"].forEach((cc,i)=>{circ(x-h*.09+i*h*.06,hy-h*.36,h*.025);c.fillStyle=cc;c.fill()});
  }else if(id==="inv"){/* Invoice Manager: receipt-roll head */
    rr(c,x-h*.24,hy-h*.4,h*.48,h*.4,h*.04);S(col);rr(c,x-h*.17,hy-h*.33,h*.34,h*.2,h*.03);c.fillStyle="#18202b";c.fill();
    if(sl)[-1,1].forEach(k=>R(c,x+k*h*.07-h*.04,hy-h*.23,h*.08,h*.02,"#4f5d6a"));else if(!blink)[-1,1].forEach(k=>{rr(c,x+k*h*.07-h*.03,hy-h*.27,h*.06,h*.08,h*.02);c.fillStyle=eye;c.fill()});
    const pl=a.st.mode==="work"?h*(.12+.05*Math.sin(t*3)):h*.08;rr(c,x-h*.12,hy-h*.4-pl,h*.24,pl+h*.02,h*.01);S("#fffdf4");
    c.strokeStyle="#9aa3ab";c.lineWidth=lw*.5;for(let i=1;i<3;i++){c.beginPath();c.moveTo(x-h*.08,hy-h*.4-pl+i*pl/3);c.lineTo(x+h*.08,hy-h*.4-pl+i*pl/3);c.stroke()}
  }else if(id==="info"){/* Info Bot: round head, big "i" antenna */
    c.strokeStyle=OL;c.lineWidth=lw;c.beginPath();c.moveTo(x,hy-h*.4);c.lineTo(x,hy-h*.5);c.stroke();circ(x,hy-h*.53,h*.06);S("#3fa9f5");
    c.beginPath();c.ellipse(x,hy-h*.2,h*.28,h*.22,0,0,7);S(col);rr(c,x-h*.19,hy-h*.29,h*.38,h*.17,h*.08);c.fillStyle="#18202b";c.fill();
    if(sl)[-1,1].forEach(k=>R(c,x+k*h*.08-h*.04,hy-h*.21,h*.08,h*.02,"#4f5d6a"));else if(!blink)[-1,1].forEach(k=>{circ(x+k*h*.08,hy-h*.21,h*.04);c.fillStyle=eye;c.fill()});
  }else if(id==="fc"){/* Forecaster: dome head with a little sun + cloud on top */
    c.beginPath();c.arc(x,hy-h*.1,h*.25,Math.PI,0);c.lineTo(x+h*.25,hy);c.lineTo(x-h*.25,hy);c.closePath();S(col);
    rr(c,x-h*.18,hy-h*.2,h*.36,h*.13,h*.06);c.fillStyle="#18202b";c.fill();
    if(sl)[-1,1].forEach(k=>R(c,x+k*h*.07-h*.04,hy-h*.14,h*.08,h*.02,"#4f5d6a"));else if(!blink)[-1,1].forEach(k=>{circ(x+k*h*.07,hy-h*.14,h*.035);c.fillStyle=eye;c.fill()});
    circ(x-h*.06,hy-h*.43,h*.08);S("#ffd257");c.beginPath();c.ellipse(x+h*.06,hy-h*.39,h*.11,h*.06,0,0,7);S("#f4f6f8");
  }else if(id==="est"){/* Estimator: boxy head with a tape-measure ear */
    rr(c,x-h*.24,hy-h*.42,h*.48,h*.42,h*.05);S(col);rr(c,x-h*.17,hy-h*.33,h*.34,h*.2,h*.04);c.fillStyle="#18202b";c.fill();
    if(sl)[-1,1].forEach(k=>R(c,x+k*h*.07-h*.04,hy-h*.23,h*.08,h*.02,"#4f5d6a"));else if(!blink)[-1,1].forEach(k=>{circ(x+k*h*.07,hy-h*.23,h*.035);c.fillStyle=eye;c.fill()});
    rr(c,x+h*.22,hy-h*.3,h*.13,h*.13,h*.03);S("#ffd257");
  }else{/* Ava: rounded head, cat-ear antennae, headset */
    [-1,1].forEach(k=>{c.beginPath();c.moveTo(x+k*h*.2,hy-h*.36);c.lineTo(x+k*h*.15,hy-h*.5);c.lineTo(x+k*h*.07,hy-h*.4);c.closePath();S(dk)});
    rr(c,x-h*.27,hy-h*.43,h*.54,h*.42,h*.2);S(col);rr(c,x-h*.2,hy-h*.33,h*.4,h*.22,h*.11);c.fillStyle="#18202b";c.fill();
    if(sl)[-1,1].forEach(k=>R(c,x+k*h*.08-h*.045,hy-h*.22,h*.09,h*.025,"#4f5d6a"));else if(!blink)[-1,1].forEach(k=>{c.strokeStyle=eye;c.lineWidth=lw*1.2;c.beginPath();c.arc(x+k*h*.08,hy-h*.2,h*.04,Math.PI*1.1,Math.PI*1.9);c.stroke()});
    headset(x,hy-h*.22,h*.29,-1);
  }
  zz(hy);
}
function star(c,x,y,r){c.beginPath();for(let i=0;i<10;i++){const an=-Math.PI/2+i*Math.PI/5,rr2=i%2?r*.45:r;i?c.lineTo(x+Math.cos(an)*rr2,y+Math.sin(an)*rr2):c.moveTo(x+Math.cos(an)*rr2,y+Math.sin(an)*rr2)}c.closePath()}

/* labels */
function fit(c,txt,max){if(c.measureText(txt).width<=max)return txt;while(txt.length>3&&c.measureText(txt+"…").width>max)txt=txt.slice(0,-1);return txt+"…"}
function tag(c,x,yb,a,fs){const m=a.st.mode,name=a.c.short||a.c.name,chip=a.st.chip||"";
  c.font=`800 ${fs}px Outfit,sans-serif`;const nw=c.measureText(name).width;c.font=`700 ${fs*.8}px Outfit,sans-serif`;const cw=c.measureText(chip).width;
  const pd=fs*.42,h=fs*1.45,w=nw+(chip?cw+pd*2.2:0)+pd*2,x0=x-w/2,y0=yb-h;
  rr(c,x0,y0,w,h,4);c.fillStyle="#5a3a20";c.fill();c.lineWidth=2;c.strokeStyle="#2a1d12";c.stroke();
  c.textBaseline="middle";c.textAlign="left";c.font=`800 ${fs}px Outfit,sans-serif`;c.fillStyle=m==="sleep"?"#d6c3a0":"#ffe9c4";c.fillText(name,x0+pd,y0+h/2+fs*.04);
  if(chip){const cx0=x0+pd+nw+pd*.9,ch=h*.72;rr(c,cx0,y0+(h-ch)/2,cw+pd*1.1,ch,3);c.fillStyle=m==="work"?"#7cd67a":m==="wait"||a.st.flag?"#e2573b":m==="sleep"?"#3b2a1a":"#f1e3c4";c.fill();
    c.font=`700 ${fs*.8}px Outfit,sans-serif`;c.fillStyle=m==="work"?"#173a16":m==="wait"||a.st.flag?"#fff":m==="sleep"?"#d6c3a0":"#4a2e18";c.fillText(chip,cx0+pd*.55,y0+h/2+fs*.04)}}
function bubble(c,x,yb,text,fs,W){c.font=`700 ${fs}px Outfit,sans-serif`;text=fit(c,text,fs*17);const tw=c.measureText(text).width,pd=fs*.55,h=fs*1.55,w=tw+pd*2,x0=Math.max(4,Math.min(W-w-4,x-w/2)),y0=yb-h;
  rr(c,x0,y0,w,h,5);c.fillStyle="#fff8e6";c.fill();c.lineWidth=2;c.strokeStyle="#2a1d12";c.stroke();
  const tx=Math.max(x0+fs*.6,Math.min(x0+w-fs*.6,x));c.beginPath();c.moveTo(tx-fs*.32,y0+h-1);c.lineTo(tx,y0+h+fs*.42);c.lineTo(tx+fs*.32,y0+h-1);c.closePath();c.fill();c.beginPath();c.moveTo(tx-fs*.32,y0+h);c.lineTo(tx,y0+h+fs*.42);c.lineTo(tx+fs*.32,y0+h);c.stroke();
  c.fillStyle="#3a2412";c.textAlign="left";c.textBaseline="middle";c.fillText(text,x0+pd,y0+h/2+fs*.05)}

/* ---------- the scene ---------- */
const FLOOR={corner:["#b07a4a","#a46f41"],hq:["#6f9a5f","#678f58"],workshop:["#9a9a92","#8f8f87"],call:["#c98aa0","#c18196"],studio:["#5b5470","#544d68"],garage:["#7d8286","#767b7f"],
 r1:["#b8864f","#ac7b46"],r3:["#b8864f","#ac7b46"],r4:["#b8864f","#ac7b46"],r5:["#b8864f","#ac7b46"],r6:["#b8864f","#ac7b46"],kitchen:["#e8e2d4","#c9c0ad"],lounge:["#7a9a6a","#72925f"]};
let cv,ctx,bg,bgKey="",W=0,H=0,T=1,OX=0,OY=0;
const X=x=>OX+x*T,Y=y=>OY+y*T;
function layout(){T=Math.min(W/30,H/10.95);OX=(W-30*T)/2;OY=H-10*T-T*.12}
function drawBg(c,e){R(c,0,0,W,H,"#2e2216");
  PR.forEach(r=>{const f=r.floor||FLOOR[r.id]||(r.y0>0?FLOOR.r1:FLOOR.hq);for(let x=r.x0;x<r.x1-.01;x+=.5)for(let y=r.y0;y<r.y1-.01;y+=.5){const w=Math.min(.5,r.x1-x),h=Math.min(.5,r.y1-y);R(c,X(x),Y(y),w*T+1,h*T+1,f[(Math.round(x*2)+Math.round(y*2)*(r.id==="kitchen"?1:0))%2])}
    if(f[0]==="#b07a4a"||f[0]==="#b8864f")for(let y=r.y0;y<r.y1;y+=.5)R(c,X(r.x0),Y(y),(r.x1-r.x0)*T,Math.max(1,T*.03),"rgba(60,30,10,.35)")});
  for(let x=0;x<30;x+=.6)R(c,X(x),Y(4.2),T*.6+1,T*1.2,Math.round(x/.6)%2?"#cfc6b4":"#c4baa6");R(c,X(0),Y(4.2),30*T,T*.05,"#8f8573");
  PR.filter(r=>r.y0===0).forEach(r=>{const g=r.id==="garage";R(c,X(r.x0),Y(0),(r.x1-r.x0)*T,T*.95,g?"#9aa0a4":r.wall||(r.id==="studio"?"#3f3a55":"#f1e3c4"));
    if(!g)for(let x=r.x0;x<r.x1;x+=.3)R(c,X(x),Y(0),T*.08,T*.78,"rgba(160,110,60,.18)");R(c,X(r.x0),Y(.78),(r.x1-r.x0)*T,T*.17,g?"#6c7175":"#7a5130");
    if(!g){const wx=(r.x0+r.x1)/2+.6;R(c,X(wx-.55),Y(.12),T*1.1,T*.58,"#7a5130");skyRect(c,X(wx-.47),Y(.18),T*.94,T*.46,e);R(c,X(wx-.03),Y(.18),T*.06,T*.46,"#7a5130")}
    else for(let y=.12;y<.75;y+=.12)R(c,X(r.x0+.5),Y(y),(r.x1-r.x0-1)*T,T*.05,"#7d8286")});
  PR.filter(r=>r.y0>0&&r.who).forEach(r=>{const ax=SPOTS[r.who].x+1.1;[[r.x0,ax-.6],[ax+.6,r.x1]].forEach(s=>{if(s[1]>s[0]){R(c,X(s[0]),Y(5.4),(s[1]-s[0])*T,T*.42,r.wall||"#f1e3c4");R(c,X(s[0]),Y(5.72),(s[1]-s[0])*T,T*.12,"#7a5130")}})});
  PR.forEach(r=>{if(r.x0>0)R(c,X(r.x0)-T*.09,Y(r.y0===0?0:5.4),T*.18,T*(r.y0===0?4.2:4.6),"#5a3a20")});
  if(CFG.drawExtra)CFG.drawExtra(c,{R,rr,X,Y,T,RM,PR,SPOTS,CASTBY,e});
  PR.filter(r=>r.who).forEach(r=>{const s=SPOTS[r.who];c.fillStyle=rgba(CASTBY[r.who].col,.32);rr(c,X(s.x-1.25),Y(s.y-.9),T*2.5,T*1.75,T*.12);c.fill();c.strokeStyle=rgba(CASTBY[r.who].dark,.5);c.lineWidth=T*.06;c.stroke()});
  const plant=(x,y)=>{R(c,X(x-.18),Y(y-.05),T*.36,T*.3,"#b5653a");c.fillStyle="#3f8f4a";[[0,-.35,.26],[-.18,-.2,.2],[.18,-.2,.2]].forEach(q=>{c.beginPath();c.arc(X(x+q[0]),Y(y+q[1]),T*q[2],0,7);c.fill()})};
  (CFG.plants||[]).forEach(q=>plant(q[0],q[1]));
  R(c,X(.25),Y(1),T*.45,T*2.6,"#6b4426");for(let i=0;i<5;i++){R(c,X(.3),Y(1.15+i*.5),T*.35,T*.06,"#4a2e18");R(c,X(.32),Y(1.2+i*.5),T*.1,T*.32,["#c0392b","#2e86c1","#f1c40f","#27ae60","#8e44ad"][i])}
  if(e.dec&&RM.hq)xmasTree(c,X(RM.hq.x1-.6),Y(3.8),T*1.6);
  if(RM.workshop){const w=RM.workshop.x1-1.1;R(c,X(w),Y(1.1),T*.7,T*1.5,"#2b2f35");for(let i=0;i<5;i++)R(c,X(w+.1),Y(1.2+i*.28),T*.5,T*.1,i%2?"#3fc6b0":"#556")}
  if(RM.studio){const w=RM.studio.x1-1.1;R(c,X(w),Y(1.2),T*.08,T*1.6,"#2b2f35");c.strokeStyle="#ffe9a8";c.lineWidth=T*.08;c.beginPath();c.arc(X(w+.04),Y(1.15),T*.3,0,7);c.stroke()}
  if(RM.kitchen){const K=RM.kitchen.x0;
  R(c,X(K+0.10),Y(5.85),T*3.8,T*.55,"#8a5a32");R(c,X(K+0.10),Y(5.85),T*3.8,T*.1,"#a87448");R(c,X(K+0.80),Y(5.5),T*.45,T*.55,"#2b2f35");R(c,X(K+0.90),Y(5.6),T*.25,T*.15,"#ff5a4a");R(c,X(K+2.80),Y(5.55),T*.75,T*.45,"#d8dde2");R(c,X(K+2.90),Y(5.62),T*.55,T*.1,"#555");R(c,X(K+3.50),Y(8.4),T*.42,T*1.4,"#dfe6ec");}
  if(RM.lounge){const L=RM.lounge.x0;
  R(c,X(L+0.40),Y(7.9),T*2.7,T*.45,"#7c4f8f");R(c,X(L+0.40),Y(8.35),T*2.7,T*.7,"#9a65b0");R(c,X(L+0.25),Y(8),T*.25,T*1.1,"#6a4079");R(c,X(L+2.95),Y(8),T*.25,T*1.1,"#6a4079");
  if(e.dec)xmasTree(c,X(L+1.10),Y(7.2),T*1.5);}
  c.font=`700 ${T*.3}px Outfit,sans-serif`;c.textAlign="left";c.textBaseline="middle";
  PR.forEach(r=>{const y=r.y0===0?Y(3.95):Y(9.75),w=c.measureText(r.label).width+T*.3,x=X(r.x0+.22);R(c,x,y-T*.2,w,T*.4,"#5a3a20");c.fillStyle="#ffe9c4";c.fillText(r.label,x+T*.15,y+T*.01)});
  if(e.dark>0){c.fillStyle=`rgba(10,15,40,${e.dark*.42})`;c.fillRect(0,0,W,H)}
  if(e.dark>.2)PR.filter(r=>r.who).forEach(r=>{const s=SPOTS[r.who],g=c.createRadialGradient(X(s.x),Y(s.y),0,X(s.x),Y(s.y),T*1.6);g.addColorStop(0,`rgba(255,200,120,${.22*e.dark})`);g.addColorStop(1,"rgba(255,200,120,0)");c.fillStyle=g;c.fillRect(X(s.x-1.6),Y(s.y-1.6),T*3.2,T*3.2)});
}
function drawCar(c,out){if(!RM.garage)return;const G=RM.garage.x0;
  if(out){c.font=`800 ${T*.34}px Outfit,sans-serif`;c.textAlign="center";c.textBaseline="middle";rr(c,X(G+1.30),Y(1.7),T*3.4,T*1.3,T*.15);c.fillStyle="#ffd257";c.fill();c.lineWidth=2;c.strokeStyle="#2a1d12";c.stroke();c.fillStyle="#2a1d00";c.fillText((CFG.car||"Car")+" is out",X(G+3.00),Y(2.15));c.font=`700 ${T*.28}px Outfit,sans-serif`;c.fillText(fit(c,out.town||"",T*3.1),X(G+3.00),Y(2.6));return}
  c.save();c.translate(X(G+3.00),Y(2.4));c.rotate(Math.PI/2);rr(c,-T*1.2,-T*.62,T*2.4,T*1.24,T*.3);c.fillStyle="#f4f6f8";c.fill();c.lineWidth=2;c.strokeStyle="#9aa3ab";c.stroke();R(c,-T*.6,-T*.5,T*.5,T*1,"#2a3a4a");R(c,T*.55,-T*.45,T*.35,T*.9,"#2a3a4a");c.restore();
  c.font=`700 ${T*.28}px Outfit,sans-serif`;c.textAlign="center";c.textBaseline="middle";R(c,X(G+2.62),Y(3.52),T*.76,T*.34,"#fff");c.fillStyle="#16303a";c.fillText(CFG.car||"",X(G+3.00),Y(3.7))}
function drawFrame(c,e){
  const h=T*1.75,fs=Math.max(12,T*.36),out=outNow(e.n);drawCar(c,out);
  const items=[];
  AG.forEach(a=>{const sp=SPOTS[a.c.id];items.push({d:sp.y+.3,f:()=>{
    R(c,X(sp.x-.9),Y(sp.y-.3),T*1.8,T*.62,"#8a5a32");R(c,X(sp.x-.9),Y(sp.y-.3),T*1.8,T*.12,"#a87448");R(c,X(sp.x-.9),Y(sp.y+.22),T*1.8,T*.1,"#5e3b1f");
    const m=a.st.mode;R(c,X(sp.x-.85),Y(sp.y-.78),T*.62,T*.5,"#2b2f35");R(c,X(sp.x-.8),Y(sp.y-.73),T*.52,T*.36,m==="work"?(Math.floor(e.t*3)%2?a.c.acc:a.c.col):m==="sleep"||m==="out"?"#1d232b":"#3a5068");R(c,X(sp.x-.6),Y(sp.y-.28),T*.1,T*.05,"#2b2f35");R(c,X(sp.x+.25),Y(sp.y-.16),T*.4,T*.28,"#fff8e8")}});
    if(a.st.mode!=="out"){a._p={x:X(a.x),y:Y(a.y)};items.push({d:a.y+(a.path.length?.01:0),f:()=>person(c,a._p.x,a._p.y,h,a,e.t,e.dec)})}else a._p=null});
  items.sort((p,q)=>p.d-q.d).forEach(i=>i.f());
  const vis=AG.filter(a=>a._p),idle=vis.filter(a=>a.st.mode!=="work"&&a.st.mode!=="wait"&&!a.st.flag),rot=idle.length?idle[Math.floor(e.t/4.5)%idle.length]:null;
  vis.forEach(a=>tag(c,a._p.x,a._p.y-h*1.05,a,fs));
  vis.forEach(a=>{const show=a.st.mode==="work"&&!a.st.always||a.st.mode==="wait"||a.st.flag||a===rot||(a.st.always&&Math.floor(e.t/9)%2===0);if(show)bubble(c,a._p.x,a._p.y-h*1.05-fs*1.7,a.st.text,fs*.92,W)});
}
function skyInfo(n){const h=minsOf(n)/60;let dark=h<6.3||h>=17?1:h<7.3?1-(h-6.3):h>=16?h-16:0;return{h:h,dark:Math.max(0,Math.min(1,dark))}}
function resize(){const r=cv.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,1.5);W=Math.max(10,Math.round(r.width*dpr));H=Math.max(10,Math.round(r.height*dpr));cv.width=W;cv.height=H;layout();bgKey=""}
let lastT=0,lastDec=-1;const tS=performance.now()/1000;
function frame(){const t=performance.now()/1000-tS,dt=Math.min(.1,t-lastT);lastT=t;const n=now();
  if(Math.floor(t*2)!==lastDec){lastDec=Math.floor(t*2);decide(n,t)}step(dt,t);
  const sk=skyInfo(n),e={t:t,n:n,dark:sk.dark,hour:sk.h,snow:WX&&WX.snow,dec:n.getMonth()===11};
  const k=W+"x"+H+":"+Math.round(sk.dark*8)+":"+(e.snow?1:0)+":"+Math.floor(sk.h*4);
  if(k!==bgKey){bgKey=k;bg=document.createElement("canvas");bg.width=W;bg.height=H;drawBg(bg.getContext("2d"),e)}
  ctx.clearRect(0,0,W,H);ctx.drawImage(bg,0,0);drawFrame(ctx,e)}

/* ---------- panels ---------- */
let tab="today",touched=0;const TABS=[["today","Today"],["week","Week"],["month","Month"]];
function renderTabs(){const up=DATA.updated?etWall(new Date(DATA.updated).getTime()):null;
  $("tabs").innerHTML=TABS.map(t=>`<button class="tab${t[0]===tab?" on":""}" data-t="${t[0]}">${t[1]}</button>`).join("");
  $("upd").textContent=(isClosed(now())?(CFG.closedText||"Closed today")+" · ":"")+(up&&!isNaN(up)?WORD.synced+" "+DAYS[up.getDay()]+" "+t12(up):(WORD.nosync||""))}
function jobStatus(j,n){if(n>=jobEnd(j))return["done","Done"];if(n>=jobStart(j))return["now",WORD.now];if(n>=new Date(jobStart(j)-30*60000))return["drv","On the way"];return["","Upcoming"]}
function viewToday(n){if(aggMode())return viewTodayAgg(n);const today=jobsOn(key(n));
  if(!today.length){const k=key(n),up=(DATA.jobs||[]).filter(j=>j.d>k).sort((a,b)=>(a.d+a.s<b.d+b.s?-1:1)).slice(0,3);
    return`<div class="empty">${WORD.noneToday}</div>`+(up.length?`<div class="sub">Coming up</div><div class="tl">`+up.map(j=>{const d=parseKey(j.d);return`<div class="tj"><span class="t">${DAYS[d.getDay()]} ${d.getDate()}</span><span class="w">${esc(j.who)}</span><span class="s">${tm(hm(j.s))}</span><span class="m">${esc(j.town)} · ${money(j.price)}</span></div>`}).join("")+`</div>`:"")}
  return`<div class="tl${today.length>3?" many":""}">`+today.map(j=>{const s=jobStatus(j,n),p=s[0]==="now"?Math.round((n-jobStart(j))/(jobEnd(j)-jobStart(j))*100):s[0]==="done"?100:0;
    return`<div class="tj ${s[0]}"><span class="t">${tm(hm(j.s),false)}</span><span class="w">${esc(j.who)}</span><span class="s">${s[1]}</span><span class="m">${esc(j.town)} · until ${tm(hm(j.e))} · ${money(j.price)}</span>${p?`<span class="pb"><i style="width:${p}%"></i></span>`:""}</div>`}).join("")+`</div>`}
function viewTodayAgg(n){const k=key(n),t=aggDay(k),up=aggDays().filter(x=>x.d>k).slice(0,3);
  let h=t?`<div class="tl"><div class="tj${t.status==="done"?" done":" now"}"><span class="t">Today</span><span class="w">${esc(nWord(+t.jobs))}</span><span class="s">${t.status==="done"?"Done":"Booked"}</span><span class="m">${money(+t.amount||0)}${t.paid?" · paid":""}</span></div></div>`
    :`<div class="empty">${WORD.noneToday}</div>`;
  if(up.length)h+=`<div class="sub">Coming up</div><div class="tl">`+up.map(x=>{const d=parseKey(x.d);return`<div class="tj"><span class="t">${DAYS[d.getDay()]} ${d.getDate()}</span><span class="w">${esc(nWord(+x.jobs))}</span><span class="s">${MONTHS[d.getMonth()].slice(0,3)}</span><span class="m">${money(+x.amount||0)}</span></div>`}).join("")+`</div>`;
  return h}
function viewWeek(n){const mon=mondayOf(n.getDay()===0?addDays(n,1):n),tk=key(n);let h=`<div class="wk">`;
  for(let i=0;i<6;i++){const d=addDays(mon,i),k=key(d),js=jobsOn(k);
    const ag=!js.length&&aggDay(k);
    if(ag){h+=`<div class="wd${k===tk?" today":""}${k<tk?" past":""}"><h4>${DAYS[d.getDay()]} ${d.getDate()}<small>${money(+ag.amount||0)}</small></h4><div class="chip"><b>${esc(nWord(+ag.jobs))}</b>${ag.status==="done"?"Done":"Booked"}</div></div>`;continue}
    h+=`<div class="wd${k===tk?" today":""}${k<tk?" past":""}"><h4>${DAYS[d.getDay()]} ${d.getDate()}<small>${js.length?money(sum(js)):""}</small></h4>`+(js.length?js.map(j=>`<div class="chip"><b>${tm(hm(j.s),false)}</b>${esc(j.town)}</div>`).join(""):`<span class="off">${WORD.noneDay}</span>`)+`</div>`}
  return h+`</div>`}
function viewMonth(n){const y=n.getFullYear(),mo=n.getMonth(),tk=key(n),l=new Date(y,mo+1,0);let d=mondayOf(new Date(y,mo,1));
  let h=`<div class="mo mh">`+["Mon","Tue","Wed","Thu","Fri","Sat"].map(x=>`<i>${x}</i>`).join("")+`</div><div class="mo">`;
  while(d<=l){for(let i=0;i<6;i++){const dd=addDays(d,i),k=key(dd),js=jobsOn(k),out=dd.getMonth()!==mo;
    const ag=!js.length&&!out&&aggDay(k);if(ag){h+=`<div class="md${k===tk?" today":""}${k<tk?" past":""}"><b>${dd.getDate()}</b><span class="cnt">${+ag.jobs} · ${money(+ag.amount||0)}</span></div>`;continue}
    h+=`<div class="md${k===tk?" today":""}${k<tk&&!out?" past":""}${out?" out":""}"><b>${dd.getDate()}</b>${js.length?`<span class="cnt">${js.length} · ${money(sum(js))}</span><div class="nm">${esc(js.map(j=>first(j.who)).join(", "))}</div>`:""}</div>`}d=addDays(d,7)}
  return h+`</div>`}
function renderView(){const n=now();$("view").innerHTML={today:viewToday,week:viewWeek,month:viewMonth}[tab](n)}
function renderNums(n){
  const mon=mondayOf(n.getDay()===0?addDays(n,1):n),wj=weekJobs(mon),wd=wj.filter(j=>jobEnd(j)<=n);
  const mk=key(n).slice(0,7),mj=(DATA.jobs||[]).filter(j=>j.d.slice(0,7)===mk),md=mj.filter(j=>jobEnd(j)<=n);
  const g=DATA.google||CFG.google||{},rev=+g.reviews||0,goal=+g.goal||100,pct=(a,b)=>b?Math.min(100,Math.round(a/b*100)):0;
  const revTile=()=>CFG.showReviews&&rev?`<div class="n g"><b>${rev} <small>of ${goal} ★${(+g.stars||5).toFixed(1)}</small></b><span>Google reviews</span><i class="eb gold"><i style="width:${pct(rev,goal)}%"></i></i></div>`:"";
  if(CFG.numsEmpty&&!DATA.jobs.length&&!DATA.agg){$("nums").innerHTML=`<div class="n"><b>—</b><span>${esc(CFG.numsEmpty)}</span></div>`+revTile();return}
  if(aggMode()){const A=DATA.agg,w=A.week||{},m=A.month||{},wds=(w.days||[]),made=wds.filter(x=>x.status==="done").reduce((s,x)=>s+(+x.amount||0),0),
      tot=+w.bookedTotal||wds.reduce((s,x)=>s+(+x.amount||0),0),paid=Math.max(0,(+m.booked||0)-(+m.outstanding||0));
    $("nums").innerHTML=`<div class="n"><b>${money(made)} <small>of ${money(tot)}</small></b><span>this week · ${+w.done||0}/${+w.booked||0} ${WORD.plural}${A.quotesWaiting!=null?" · "+(+A.quotesWaiting)+" quote"+(+A.quotesWaiting===1?"":"s")+" waiting":""}</span><i class="eb"><i style="width:${pct(made,tot)}%"></i></i></div>`+
     `<div class="n"><b>${money(paid)} <small>of ${money(+m.booked||0)}</small></b><span>${MONTHS[n.getMonth()]} paid · ${money(+m.outstanding||0)} outstanding</span><i class="eb"><i style="width:${pct(paid,+m.booked||0)}%"></i></i></div>`+
     (CFG.showReviews&&rev?`<div class="n g"><b>${rev} <small>of ${goal} ★${(+g.stars||5).toFixed(1)}</small></b><span>Google reviews</span><i class="eb gold"><i style="width:${pct(rev,goal)}%"></i></i></div>`:"");return}
  $("nums").innerHTML=
   `<div class="n"><b>${money(sum(wd))} <small>of ${money(sum(wj))}</small></b><span>this week · ${wd.length}/${wj.length} ${WORD.plural}</span><i class="eb"><i style="width:${pct(sum(wd),sum(wj))}%"></i></i></div>`+
   `<div class="n"><b>${money(sum(md))} <small>of ${money(sum(mj))}</small></b><span>${MONTHS[n.getMonth()]} so far</span><i class="eb"><i style="width:${pct(sum(md),sum(mj))}%"></i></i></div>`+
   (CFG.showReviews&&rev?`<div class="n g"><b>${rev} <small>of ${goal} ★${(+g.stars||5).toFixed(1)}</small></b><span>Google reviews</span><i class="eb gold"><i style="width:${pct(rev,goal)}%"></i></i></div>`:"")}
function renderNext(n){const P=CFG.prefix||"";const rows=[{name:"Ava",job:CFG.avaJob||"Answers missed calls",bot:"ava",ava:1,lbl:"24/7",st:"live"}].concat((CFG.staticRows||[]).map(s=>Object.assign({ava:1},s)),RUNS.filter(r=>!r.hide));
  let soon=null;rows.forEach(r=>{if(r.ava||r.act(n))return;const d=r.next(n);if(d&&(!soon||d<soon.d))soon={r:r,d:d}});
  $("next").innerHTML=rows.map(r=>{const c=CASTBY[r.bot],d=r.ava?null:r.next(n),act=(r.ava&&r.st==="live")||(!r.ava&&r.act(n));return`<div class="nx${act?" live":""}${soon&&soon.r===r?" soon":""}" style="--c:${c.col}"><i></i><b>${esc((r.bot==="ava"?"":P)+r.name)}</b><span class="jb">${esc(r.job)}</span><span class="wh">${r.ava?esc(r.lbl||""):r.paused?"Paused":esc(when(d,n))}</span><span class="cd">${r.ava?esc(r.st||"live"):r.paused?esc(r.pausedShort||"paused"):act?"running":esc(cd(d,n))}</span></div>`}).join("")}
function renderToasts(){const A=alerts().slice(0,2);
  $("toasts").innerHTML=A.length?A.map(a=>`<div class="toast${a.kind==="post"?" post":""}"><span class="ic">${a.kind==="post"?"POST":a.kind==="lead"?"LEAD":a.kind==="review"?"REVIEW":"NOTE"}</span><div class="tx"><b>${esc(a.title)}</b><span>${esc(a.detail||"")}</span></div><button data-ok="${esc(a.id)}">OK</button></div>`).join(""):`<div class="calm"><b>All clear.</b> Nothing needs your OK.</div>`}
function renderClock(n){$("time").textContent=(n.getHours()%12||12)+":"+pad(n.getMinutes());$("date").innerHTML=esc(LDAYS[n.getDay()])+"<small>"+esc(MONTHS[n.getMonth()]+" "+n.getDate())+"</small>"}
function renderAll(){const n=now();renderClock(n);renderTabs();renderView();renderNums(n);renderNext(n);renderToasts()}
document.addEventListener("click",e=>{const b=e.target.closest?e.target.closest("[data-t],[data-ok]"):null;if(!b)return;
  if(b.dataset.t){tab=b.dataset.t;touched=Date.now();renderTabs();renderView()}
  if(b.dataset.ok){const dz=okd();dz.push(b.dataset.ok);try{localStorage.setItem(CFG.store+"-ok",JSON.stringify(dz.slice(-80)))}catch(er){}renderToasts()}});

/* ---------- weather ---------- */
function wxType(c){if(c===0)return"sun";if(c<=2)return"partly";if(c<=48)return"cloud";if((c>=71&&c<=77)||c===85||c===86)return"snow";if(c>=51)return"rain";return"cloud"}
const WXT={sun:"Sunny",partly:"Partly cloudy",cloud:"Cloudy",snow:"Snow",rain:"Rain"};
const ICON={sun:`<circle cx="32" cy="32" r="14" fill="#ffd257"/><circle cx="32" cy="32" r="21" fill="#ffd257" opacity=".25"/>`,
 cloud:`<ellipse cx="34" cy="38" rx="22" ry="12" fill="#c9b99a"/><circle cx="26" cy="31" r="12" fill="#c9b99a"/><circle cx="40" cy="29" r="9" fill="#c9b99a"/>`,
 partly:`<circle cx="24" cy="24" r="12" fill="#ffd257"/><ellipse cx="38" cy="40" rx="20" ry="11" fill="#c9b99a"/><circle cx="32" cy="34" r="9" fill="#c9b99a"/>`,
 snow:`<ellipse cx="34" cy="28" rx="22" ry="12" fill="#c9b99a"/>`+[16,30,44].map(x=>`<circle cx="${x+3}" cy="51" r="4" fill="#7fb6d9"/>`).join(""),
 rain:`<ellipse cx="34" cy="28" rx="22" ry="12" fill="#9fb6c2"/>`+[18,32,46].map(x=>`<rect x="${x}" y="45" width="4" height="13" rx="2" fill="#4f8fc0"/>`).join("")};
function loadWx(){fetch(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&timezone=America%2FNew_York&forecast_days=6`)
  .then(r=>r.json()).then(w=>{const c=wxType(w.current.weather_code);WX={snow:c==="snow"};bgKey="";
    $("wxnow").innerHTML=`<div class="tp"><svg viewBox="0 0 64 64" width="60" height="60">${ICON[c]}</svg><b>${Math.round(w.current.temperature_2m)}°</b></div><div class="c">${WXT[c]}</div>`;
    $("wxd").innerHTML=w.daily.time.map((t,i)=>{const d=parseKey(t),ty=wxType(w.daily.weather_code[i]);return`<div><div class="dn">${i?DAYS[d.getDay()]:"Today"}</div><svg viewBox="0 0 64 64">${ICON[ty]}</svg><div class="hi">${Math.round(w.daily.temperature_2m_max[i])}°</div><div class="lo">${Math.round(w.daily.temperature_2m_min[i])}°</div></div>`}).join("")})
  .catch(()=>{$("wxnow").innerHTML=`<span class="empty">Weather unavailable right now</span>`})}

/* ---------- encrypted data ---------- */
const b64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
function getPass(){try{return localStorage.getItem(CFG.store+"-pass")||""}catch(e){return""}}
function decrypt(env,pass){const te=new TextEncoder();
  return crypto.subtle.importKey("raw",te.encode(pass),"PBKDF2",false,["deriveKey"]).then(k=>crypto.subtle.deriveKey({name:"PBKDF2",salt:b64(env.salt),iterations:env.iter||150000,hash:"SHA-256"},k,{name:"AES-GCM",length:256},false,["decrypt"])).then(k=>crypto.subtle.decrypt({name:"AES-GCM",iv:b64(env.iv)},k,b64(env.ct))).then(buf=>JSON.parse(new TextDecoder().decode(buf)))}
let ENV=null;
function showLock(msg){$("lock").hidden=false;$("lockMsg").textContent=msg||"";setTimeout(()=>{try{$("lockIn").focus()}catch(e){}},50)}
function useData(d){DATA=d||{};const o=DATA.office;
  if(o){DATA.agg=o;DATA.updated=o.synced||DATA.updated;if(o.alerts)DATA.alerts=o.alerts;if(o.google)DATA.google=o.google}
  DATA.jobs=DATA.jobs||[];DATA.alerts=DATA.alerts||[];$("lock").hidden=true;renderAll()}
function loadData(){return fetch("data.enc.json?t="+Date.now(),{cache:"no-store"}).then(r=>r.json()).then(env=>{ENV=env;const p=getPass();if(!p){showLock("");return}
  return decrypt(env,p).then(useData).catch(()=>showLock("That password didn't work. Try again."))}).catch(()=>{})}
document.addEventListener("submit",e=>{if(e.target.id!=="lockForm")return;e.preventDefault();const p=$("lockIn").value.trim();if(!p||!ENV)return;$("lockMsg").textContent="Checking…";
  decrypt(ENV,p).then(d=>{try{localStorage.setItem(CFG.store+"-pass",p)}catch(er){}useData(d)}).catch(()=>{$("lockMsg").textContent="That password didn't work. Try again."})});

/* ---------- keep the TV awake: a tiny muted looping video (webOS skips its clock screensaver during video playback) + wake lock ---------- */
let WL=null;
function keepAwake(){try{if(navigator.wakeLock&&!WL)navigator.wakeLock.request("screen").then(l=>{WL=l;l.addEventListener("release",()=>{WL=null})}).catch(()=>{})}catch(e){}
  const v=$("ka");if(v){v.muted=!SOUND_ON;v.volume=0.35;if(v.paused||v.ended){const p=v.play();if(p&&p.catch)p.catch(()=>{v.muted=true;v.play().catch(()=>{})})}}}
/* rain sound: TVs block sound until a remote press, so it turns on at the first press. ?sound=0 keeps it silent */
let SOUND_ON=false;const SOUND_OK=!/[?&]sound=0/.test(location.search);
function soundOn(){if(!SOUND_OK||SOUND_ON)return;SOUND_ON=true;keepAwake()}
["click","keydown"].forEach(ev=>document.addEventListener(ev,soundOn));
document.addEventListener("visibilitychange",()=>{if(!document.hidden)keepAwake()});
["click","keydown"].forEach(ev=>document.addEventListener(ev,keepAwake));
/* LG webOS only skips its screensaver for full-screen video: go full screen on the first remote press */
function goFull(){try{const d=document.documentElement;if(!document.fullscreenElement&&d.requestFullscreen)d.requestFullscreen().catch(()=>{})}catch(e){}}
["click","keydown"].forEach(ev=>document.addEventListener(ev,goFull));

/* ---------- start ---------- */
if(CFG.theme)Object.keys(CFG.theme).forEach(k=>document.documentElement.style.setProperty(k,CFG.theme[k]));document.title=CFG.brand;$("lockTitle").textContent=CFG.brand;$("office").setAttribute("aria-label","Bot office: every "+CFG.brand.replace(" HQ","")+" bot at its desk and what it is doing");
cv=$("office");ctx=cv.getContext("2d");resize();settle(now());
window.addEventListener("resize",resize);if(window.ResizeObserver)new ResizeObserver(resize).observe(cv);
let last=0;(function loop(ts){requestAnimationFrame(loop);if(ts-last<40)return;last=ts;try{frame()}catch(err){console.error(err)}})(0);
renderAll();loadData();loadWx();keepAwake();setInterval(keepAwake,30000);
setInterval(()=>{const n=now();renderClock(n);renderNext(n);renderNums(n);if(tab==="today")renderView()},FAST>1?1000:15000);
setInterval(()=>{if(Date.now()-touched<120000)return;tab=TABS[(TABS.findIndex(x=>x[0]===tab)+1)%TABS.length][0];renderTabs();renderView()},25000);
/* self-update: when a new version is pushed, version.txt changes and the TV reloads itself */
let VER=null;function checkVer(){fetch("version.txt?t="+Date.now(),{cache:"no-store"}).then(r=>r.ok?r.text():null).then(v=>{if(!v)return;v=v.trim();if(VER===null)VER=v;else if(v!==VER)location.reload()}).catch(()=>{})}
checkVer();setInterval(checkVer,5*60000);
setInterval(()=>loadData(),5*60000);setInterval(loadWx,30*60000);setTimeout(()=>location.reload(),4*3600000);
}

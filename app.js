{
/* Prospect Cleaning HQ: TV display. Data: data.json (schedule from ZenMaid, alerts), weather from Open-Meteo. */
const LAT=42.49, LON=-71.52, GX=-130, GW=260, GH=130, HQX=GX+GW/2, BASE=430;
let DATA={updated:"",jobs:[],alerts:[],agents:{}};
let WX=null;
const DEMO=location.hash==="#demo";
const t0=Date.now();
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>(n<10?"0":"")+n;
const key=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const LDAYS=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
const money=n=>"$"+Math.round(n).toLocaleString("en-US");
const hm=s=>{const p=s.split(":");return +p[0]*60+ +p[1]};
function t12(min,ap){let h=Math.floor(min/60),m=Math.floor(min%60);const a=h>=12?"PM":"AM";h=h%12||12;return h+":"+pad(m)+(ap===false?"":" "+a)}
function first(who){return String(who||"").split(" ")[0]}

/* ---------- time (real or demo) ---------- */
let demoDay=null;
function now(){
  if(!DEMO)return new Date();
  if(!demoDay){const n=new Date();const ks=DATA.jobs.map(j=>j.d).filter(d=>d>=key(n)).sort();const k=ks[0]||key(n);const p=k.split("-");demoDay=new Date(+p[0],+p[1]-1,+p[2])}
  const mins=360+((Date.now()-t0)/1000*7)%(13*60);
  return new Date(demoDay.getTime()+mins*60000);
}
const minsOf=d=>d.getHours()*60+d.getMinutes()+d.getSeconds()/60;
function jobsOn(k){return DATA.jobs.filter(j=>j.d===k).sort((a,b)=>hm(a.s)-hm(b.s))}
function mondayOf(d){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return x}
function addDays(d,n){const x=new Date(d.getTime());x.setDate(x.getDate()+n);return x}
function jobEnd(j){const p=j.d.split("-");return new Date(+p[0],+p[1]-1,+p[2],0,hm(j.e))}
function weekJobs(mon){const ks=[];for(let i=0;i<6;i++)ks.push(key(addDays(mon,i)));return DATA.jobs.filter(j=>ks.indexOf(j.d)>=0)}
function sum(a){return a.reduce((s,j)=>s+(+j.price||0),0)}

/* ---------- today's route ---------- */
let today=[], tl=[], todayKey="";
function buildRoute(n){
  todayKey=key(n);today=jobsOn(todayKey);
  const c=today.length, xs=c===1?[1150]:today.map((_,i)=>820+i*(700/Math.max(1,c-1)));
  today.forEach((j,i)=>{j.x=xs[i];j.sm=hm(j.s);j.em=hm(j.e)});
  tl=[];let px=HQX,pt=0;
  today.forEach((j,i)=>{
    const gap=i?j.sm-pt:999, ds=j.sm-Math.min(30,Math.max(0,gap));
    tl.push({a:pt,b:ds,x0:px,x1:px,k:i?"wait":"home0",j:j});
    tl.push({a:ds,b:j.sm,x0:px,x1:j.x,k:"drive",j:j});
    tl.push({a:j.sm,b:j.em,x0:j.x,x1:j.x,k:"clean",j:j});
    px=j.x;pt=j.em;
  });
  if(c){tl.push({a:pt,b:pt+30,x0:px,x1:HQX,k:"back"});tl.push({a:pt+30,b:1441,x0:HQX,x1:HQX,k:"home1"})}
}
function state(m){for(let i=0;i<tl.length;i++){if(m>=tl[i].a&&m<tl[i].b)return tl[i]}return{a:0,b:1441,x0:HQX,x1:HQX,k:"none"}}

/* ---------- scene ---------- */
function sky(h){
  if(h<6.4||h>=17.2)return["#0a1433","#22305e",1];
  if(h<7.6)return["#f3a27c","#ffd8a3",0];
  if(h>=15.8)return["#4b3b7c","#f2906c",0];
  return["#62b8ec","#c4e8f8",0];
}
const PAL=[["#f6d3ae","#d9ae85","#9a4f3c","#743828"],["#c3d9f2","#97b4d6","#3f5384","#2c3c63"],["#f4e3a3","#d3bf78","#6d5a3c","#4e4029"],["#d8efd0","#aacfa0","#4c6e4a","#344f33"],["#f2c6d4","#cf9db0","#7a4058","#58293e"]];
function house(x,w,h,c,lit){
  const y=BASE-h,dx=46,dy=-26,rh=h*.62;
  let g=`<ellipse cx="${x+w/2+20}" cy="${BASE+4}" rx="${w*.7}" ry="10" fill="#000" opacity=".18"/>`;
  g+=`<polygon points="${x+w},${y} ${x+w+dx},${y+dy} ${x+w+dx},${BASE+dy} ${x+w},${BASE}" fill="${c[1]}"/>`;
  g+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c[0]}"/>`;
  g+=`<polygon points="${x+w/2},${y-rh} ${x+w/2+dx},${y-rh+dy} ${x+w+14+dx},${y+dy} ${x+w+14},${y}" fill="${c[3]}"/>`;
  g+=`<polygon points="${x-14},${y} ${x+w/2},${y-rh} ${x+w+14},${y}" fill="${c[2]}"/>`;
  g+=`<rect x="${x-14}" y="${y-2}" width="${w+28}" height="6" fill="#000" opacity=".18"/>`;
  g+=`<rect x="${x+w*.4}" y="${BASE-h*.46}" width="${w*.2}" height="${h*.46}" rx="3" fill="#6a4630"/><circle cx="${x+w*.56}" cy="${BASE-h*.22}" r="3" fill="#f4d27a"/>`;
  [[.1],[.68]].forEach(a=>{g+=`<rect x="${x+w*a[0]}" y="${y+h*.24}" width="${w*.22}" height="${h*.26}" fill="${lit?"#ffd77a":"#d5eef8"}" stroke="#fff" stroke-width="4"/><line x1="${x+w*a[0]+w*.11}" y1="${y+h*.24}" x2="${x+w*a[0]+w*.11}" y2="${y+h*.5}" stroke="#fff" stroke-width="3"/>`});
  g+=`<polygon points="${x+w+dx*.3},${y+h*.3+dy*.3} ${x+w+dx*.75},${y+h*.3+dy*.75} ${x+w+dx*.75},${y+h*.52+dy*.75} ${x+w+dx*.3},${y+h*.52+dy*.3}" fill="${lit?"#e8bd5c":"#a9c6d3"}"/>`;
  return g;
}
function tree(x,s,night){const g1=night?"#1d4a3b":"#2f7d57",g2=night?"#143528":"#215c40";
  return`<ellipse cx="${x+10}" cy="${BASE+2}" rx="${30*s}" ry="7" fill="#000" opacity=".18"/><rect x="${x-6*s}" y="${BASE-34*s}" width="${12*s}" height="${34*s}" fill="#5a3b26"/><polygon points="${x-36*s},${BASE-26*s} ${x},${BASE-140*s} ${x+36*s},${BASE-26*s}" fill="${g1}"/><polygon points="${x},${BASE-140*s} ${x+36*s},${BASE-26*s} ${x},${BASE-26*s}" fill="${g2}"/>`}
function badge(x,y,t1,t2,on){
  const w=Math.max(t1.length,t2.length)*13+40;
  return`<g><rect x="${x-w/2}" y="${y-58}" width="${w}" height="58" rx="12" fill="${on?"#6fe3cf":"#0b2222"}" opacity=".94"/><polygon points="${x-9},${y} ${x+9},${y} ${x},${y+11}" fill="${on?"#6fe3cf":"#0b2222"}" opacity=".94"/><text x="${x}" y="${y-31}" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="700" font-size="25" fill="${on?"#082020":"#fff"}">${esc(t1)}</text><text x="${x}" y="${y-9}" text-anchor="middle" font-family="Outfit,sans-serif" font-size="19" fill="${on?"#0b3a33":"#a9cbc4"}">${esc(t2)}</text></g>`}
const CAR=`<g id="car"><g id="carTag"><rect x="-40" y="338" width="80" height="34" rx="9" fill="#f4f6f8" stroke="#16303a" stroke-width="3"/><text x="0" y="363" text-anchor="middle" font-family="'Pixelify Sans',monospace" font-weight="700" font-size="24" fill="#16303a">W64</text><polygon points="-7,372 7,372 0,382" fill="#16303a"/></g>
<g id="carIn"><ellipse cx="4" cy="537" rx="122" ry="11" fill="#000" opacity=".32"/>
<polygon points="-58,404 60,404 74,392 -44,392" fill="#dfe6ec"/>
<rect x="-50" y="396" width="106" height="6" rx="3" fill="#3a4148"/>
<path d="M-110 514 L-110 470 Q-108 457 -95 454 L-76 452 L-58 404 L60 404 Q68 404 74 412 L95 452 Q108 456 110 470 L110 514 Z" fill="#f6f8fa" stroke="#bcc6cf" stroke-width="2"/>
<polygon points="110,470 122,462 122,506 110,514" fill="#d5dde4"/>
<rect x="-110" y="492" width="220" height="22" fill="#dde3e9"/>
<path d="M-68 448 L-53 412 L-7 412 L-7 448 Z M2 448 L2 412 L52 412 Q58 412 62 418 L81 448 Z" fill="#253848"/>
<path d="M-56 418 L-48 414 L-30 414 L-40 440 Z M8 416 L30 416 L20 440 L8 440 Z" fill="#fff" opacity=".18"/>
<rect x="-7" y="406" width="9" height="46" fill="#2b2f33"/>
<line x1="-3" y1="452" x2="-3" y2="506" stroke="#c4cdd5" stroke-width="2"/><line x1="58" y1="452" x2="62" y2="500" stroke="#c4cdd5" stroke-width="2"/>
<rect x="-30" y="462" width="14" height="4" rx="2" fill="#9aa5ae"/><rect x="30" y="462" width="14" height="4" rx="2" fill="#9aa5ae"/>
<text x="28" y="488" text-anchor="middle" font-family="'Pixelify Sans',monospace" font-size="15" fill="#8a96a0">W64</text>
<rect x="98" y="478" width="16" height="24" rx="4" fill="#3a4148"/><rect x="-114" y="478" width="14" height="24" rx="4" fill="#3a4148"/>
<polygon points="96,460 112,462 112,474 94,470" fill="#ffe9a8"/><rect x="-112" y="458" width="7" height="16" fill="#e04a3a"/>
<path d="M-98 514 A32 32 0 0 1 -34 514 Z M34 514 A32 32 0 0 1 98 514 Z" fill="#2b3036"/>
<circle cx="-66" cy="514" r="24" fill="#191b1d"/><circle cx="-66" cy="514" r="11" fill="#a3acb4"/>
<circle cx="66" cy="514" r="24" fill="#191b1d"/><circle cx="66" cy="514" r="11" fill="#a3acb4"/>
</g></g>`;
function agents(){
  return`<g id="mailbox"><rect x="676" y="388" width="8" height="46" fill="#5a3b26"/><rect x="660" y="368" width="42" height="26" rx="10" fill="#3b6fb6"/><rect x="698" y="358" width="5" height="16" fill="#ff7a59"/></g>
<g id="scout"><g class="bob"><rect x="-10" y="386" width="20" height="30" rx="5" fill="#ff7a59"/><circle cx="0" cy="374" r="11" fill="#f2c9a0"/><rect x="-11" y="360" width="22" height="7" rx="3" fill="#2c3c63"/><rect x="10" y="392" width="18" height="12" fill="#fff" stroke="#2a1610" stroke-width="1.5"/><rect x="-9" y="416" width="7" height="16" fill="#2c3c63"/><rect x="2" y="416" width="7" height="16" fill="#2c3c63"/></g><g id="scoutBub"></g></g>
<g id="bot" transform="translate(470 0)"><g class="bob2"><rect x="38" y="378" width="36" height="34" rx="8" fill="#8b7bff"/><rect x="44" y="386" width="24" height="12" rx="4" fill="#0b2222"/><circle cx="51" cy="392" r="3" fill="#6fe3cf"/><circle cx="61" cy="392" r="3" fill="#6fe3cf"/><rect x="54" y="366" width="4" height="12" fill="#8b7bff"/><circle cx="56" cy="364" r="5" fill="#ffd257"/><rect x="74" y="388" width="22" height="16" rx="3" fill="#2a2f35"/><circle cx="85" cy="396" r="5" fill="#9fd5ff"/><rect x="44" y="412" width="8" height="18" fill="#5b4fc0"/><rect x="60" y="412" width="8" height="18" fill="#5b4fc0"/></g><circle id="flash" cx="85" cy="396" r="0" fill="#fff"/><g id="botBub"></g></g>`;
}
function garage(night){
  const x=GX,w=GW,h=GH,y=BASE-h,dx=40,dy=-22,rh=h*.5,d0=x+22,d1=x+w-22,dt=y+30;
  return`<ellipse cx="${x+w/2+20}" cy="${BASE+4}" rx="${w*.7}" ry="10" fill="#000" opacity=".18"/><polygon points="${x+w},${y} ${x+w+dx},${y+dy} ${x+w+dx},${BASE+dy} ${x+w},${BASE}" fill="#cdd8d5"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f7f9f8"/><rect x="${d0}" y="${dt}" width="${d1-d0}" height="${BASE-dt}" fill="${night?"#0d1416":"#1f282b"}"/><rect x="${d0}" y="${dt}" width="${d1-d0}" height="16" fill="#9fb0b4"/><rect x="${d0}" y="${dt+16}" width="${d1-d0}" height="3" fill="#000" opacity=".3"/><polygon points="${d0},${BASE} ${d1},${BASE} ${d1+34},${BASE+16} ${d0-34},${BASE+16}" fill="${night?"#5d6a6d":"#b9c3c5"}"/>`+carFront(x+w/2);
}
function carFront(c){const b=BASE;
  return`<g id="carF"><ellipse cx="${c}" cy="${b+2}" rx="80" ry="6" fill="#000" opacity=".35"/>
<rect x="${c-66}" y="${b-16}" width="22" height="18" rx="4" fill="#16181a"/><rect x="${c+44}" y="${b-16}" width="22" height="18" rx="4" fill="#16181a"/>
<path d="M${c-52} ${b-58} L${c-44} ${b-96} Q${c-42} ${b-100} ${c-36} ${b-100} H${c+36} Q${c+42} ${b-100} ${c+44} ${b-96} L${c+52} ${b-58} Z" fill="#eef2f5"/>
<rect x="${c-40}" y="${b-104}" width="80" height="5" rx="2" fill="#3a4148"/>
<path d="M${c-44} ${b-60} L${c-37} ${b-92} H${c+37} L${c+44} ${b-60} Z" fill="#253848"/><path d="M${c-30} ${b-88} L${c-14} ${b-88} L${c-26} ${b-64} L${c-38} ${b-64} Z" fill="#fff" opacity=".16"/>
<rect x="${c-70}" y="${b-62}" width="140" height="50" rx="10" fill="#f6f8fa" stroke="#c4cdd5" stroke-width="2"/>
<rect x="${c-78}" y="${b-70}" width="12" height="9" rx="3" fill="#dfe6ec"/><rect x="${c+66}" y="${b-70}" width="12" height="9" rx="3" fill="#dfe6ec"/>
<path d="M${c-62} ${b-52} H${c-36} L${c-40} ${b-42} H${c-62} Z" fill="#ffe9a8"/><path d="M${c+62} ${b-52} H${c+36} L${c+40} ${b-42} H${c+62} Z" fill="#ffe9a8"/>
<rect x="${c-30}" y="${b-52}" width="60" height="14" rx="5" fill="#2b3036"/><ellipse cx="${c}" cy="${b-45}" rx="9" ry="5" fill="#9fb3c8"/>
<rect x="${c-70}" y="${b-30}" width="140" height="14" rx="5" fill="#3a4148"/><rect x="${c-20}" y="${b-30}" width="40" height="13" rx="2" fill="#fff" stroke="#16303a" stroke-width="1.5"/><text x="${c}" y="${b-19}" text-anchor="middle" font-family="'Pixelify Sans',monospace" font-weight="700" font-size="11" fill="#16303a">W64</text>
</g>`}
function garageFront(night){
  const x=GX,w=GW,h=GH,y=BASE-h,dx=40,dy=-22,rh=h*.5,d0=x+22,d1=x+w-22,dt=y+30;
  return`<path d="M${x} ${y} H${x+w} V${BASE} H${d1} V${dt} H${d0} V${BASE} H${x} Z" fill="#f7f9f8"/><rect x="${d0-6}" y="${dt-6}" width="${d1-d0+12}" height="6" fill="#d9e2df"/><polygon points="${x+w/2},${y-rh} ${x+w/2+dx},${y-rh+dy} ${x+w+12+dx},${y+dy} ${x+w+12},${y}" fill="#206454"/><polygon points="${x-12},${y} ${x+w/2},${y-rh} ${x+w+12},${y}" fill="#2f8a78"/><rect x="${x-12}" y="${y-2}" width="${w+24}" height="6" fill="#000" opacity=".18"/><circle cx="${x+w/2}" cy="${y-rh*.45}" r="11" fill="${night?"#ffd77a":"#d5eef8"}" stroke="#fff" stroke-width="3"/><rect x="${x+w+6}" y="${y+24}" width="10" height="7" rx="2" fill="${night?"#ffd77a":"#9aa5ae"}"/>`;
}
let sceneKey="";
function drawScene(n){
  const m=minsOf(n),sk=sky(m/60),night=sk[2],snow=WX&&WX.snowNow;
  const k=sk[0]+todayKey+(snow?1:0)+DATA.jobs.length;
  if(k===sceneKey)return;sceneKey=k;
  const sunX=180+(m/60-6)/11*1240,sunY=70+Math.abs(m/60-12)*20;
  let g=`<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sk[0]}"/><stop offset="1" stop-color="${sk[1]}"/></linearGradient><linearGradient id="rd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4c565b"/><stop offset="1" stop-color="#30383c"/></linearGradient></defs><rect x="-700" width="3000" height="560" fill="url(#sk)"/>`;
  if(night){for(let i=0;i<40;i++){g+=`<circle cx="${(i*397)%2800-600}" cy="${20+(i*131)%200}" r="${1+i%3*.6}" fill="#fff" opacity=".7"/>`}g+=`<circle cx="1320" cy="96" r="34" fill="#f4f1d8"/><circle cx="1336" cy="86" r="30" fill="${sk[0]}"/>`}
  else g+=`<circle cx="${sunX}" cy="${sunY}" r="48" fill="#ffd257"/><circle cx="${sunX}" cy="${sunY}" r="66" fill="#ffd257" opacity=".2"/>`;
  g+=`<path d="M-700 320 Q-400 260 -200 300 T0 330 Q220 250 470 310 T930 300 T1360 285 T1600 310 T1900 300 T2300 290 V440 H-700Z" fill="${night?"#163a39":"#86c9a1"}" opacity=".7"/>`;
  g+=`<path d="M-700 380 Q-300 340 0 370 T680 372 T1600 360 T2300 370 V440 H-700Z" fill="${snow?"#e9f1f4":night?"#1c4a40":"#63b383"}"/>`;
  g+=`<rect x="-700" y="430" width="3000" height="16" fill="${night?"#6c7a7e":"#c9d1d3"}"/><rect x="-700" y="446" width="3000" height="114" fill="url(#rd)"/><rect x="-700" y="446" width="3000" height="5" fill="#252c30"/>`;
  for(let x=-680;x<2300;x+=100)g+=`<polygon points="${x},500 ${x+52},500 ${x+48},506 ${x-4},506" fill="#efe7c4" opacity=".75"/>`;
  [-560,-430,-300,-200,710,1630,1700,1780,1880,1990,2120].forEach((x,i)=>g+=tree(x,.7+(i%2)*.35,night));
  g+=house(200,270,170,["#f7f9f8","#cdd8d5","#2f8a78","#206454"],night);
  g+=`<rect x="265" y="206" width="140" height="30" rx="7" fill="#0b2222"/><text x="335" y="228" text-anchor="middle" font-family="'Pixelify Sans',monospace" font-weight="700" font-size="18" fill="#6fe3cf">PROSPECT HQ</text>`;
  g+=garage(night);
  today.forEach((j,i)=>{g+=house(j.x-95,180,124,PAL[i%PAL.length],night)});
  today.forEach((j,i)=>{const h=124;g+=`<g id="b${i}">${badge(j.x-5,BASE-h-h*.62-8,first(j.who),j.town+" · "+t12(j.sm),false)}</g>`});
  g+=agents()+`<g id="bubbles"></g>`+CAR+`<g id="garF">${garageFront(night)}</g>`;
  if(snow){for(let i=0;i<70;i++){g+=`<circle class="sn" style="animation-delay:-${(i*.37)%6}s" cx="${(i*173)%2800-600}" cy="140" r="${2+i%3}" fill="#fff" opacity=".85"/>`}}
  $("town").innerHTML=g;
}

/* ---------- live tick ---------- */
let lastActive=-1;
function tick(){
  const n=now();
  if(key(n)!==todayKey){buildRoute(n);sceneKey="";renderAll()}
  drawScene(n);
  const m=minsOf(n),st=state(m),f=Math.max(0,Math.min(1,(m-st.a)/((st.b-st.a)||1))),x=st.x0+(st.x1-st.x0)*f;
  let bl=1;if(st.x0===st.x1&&st.x0===HQX)bl=0;else if(st.x0===HQX&&st.x1!==HQX)bl=Math.min(1,f/.18);else if(st.x1===HQX&&st.x0!==HQX)bl=Math.min(1,(1-f)/.18);
  const PS=.62,sc=PS+(1-PS)*bl,ty=(432-538*PS)*(1-bl),car=$("car");
  if(car){car.setAttribute("transform","translate("+x.toFixed(1)+" "+ty.toFixed(1)+") scale("+sc.toFixed(3)+")");$("carIn").setAttribute("transform",st.x1<st.x0?"scale(-1 1)":"");$("carTag").style.display=bl<.3?"none":"";car.style.display=bl===0?"none":"";const cf=$("carF");if(cf)cf.style.display=bl===0?"":"none"}
  const b=$("bubbles");
  if(b){const act=st.k==="clean"?st.j:null;const id=act?act.d+act.s:"";
    if(b.getAttribute("data-k")!==id){b.setAttribute("data-k",id);b.innerHTML=act?[0,1,2,3,4].map(i=>`<circle class="bub" cx="${act.x-70+i*34}" cy="${250+(i%2)*26}" r="${10+(i%3)*4}" fill="#fff" opacity=".9" stroke="#6fe3cf" stroke-width="3" style="animation-delay:${i*.5}s"/>`).join(""):""}
    today.forEach((j,i)=>{const e=$("b"+i);if(e){const on=act===j;if(e.getAttribute("data-on")!==String(on)){e.setAttribute("data-on",String(on));e.innerHTML=badge(j.x-5,BASE-124-124*.62-8,first(j.who),j.town+" · "+t12(j.sm),on)}}});
  }
  const nx=today.filter(j=>j.sm>m)[0];
  const T={
    none:["No cleanings today",nextLine(n)],
    home0:["At HQ","First cleaning "+(today[0]?t12(today[0].sm)+" · "+first(today[0].who)+", "+today[0].town:"")],
    drive:["Driving to "+(st.j?st.j.town:""),st.j?first(st.j.who)+" · starts "+t12(st.j.sm):""],
    clean:["Cleaning at "+(st.j?first(st.j.who)+"'s":""),st.j?st.j.town+" · "+t12(st.j.sm,false)+"–"+t12(st.j.em)+" · "+Math.ceil(st.j.em-m)+" min left":""],
    wait:["Between cleanings",nx?"Next: "+t12(nx.sm)+" · "+first(nx.who)+", "+nx.town:""],
    back:["Heading back to HQ","All "+today.length+" cleanings done"],
    home1:["Back at HQ",today.length+" cleaning"+(today.length>1?"s":"")+" done today · "+money(sum(today))]
  };
  const P={none:"home",home0:"home",drive:"drive",clean:"",wait:"home",back:"drive",home1:"home"};
  const L={none:"Parked",home0:"Parked",drive:"Driving",clean:"Cleaning",wait:"Break",back:"Driving",home1:"Done"};
  const tt=T[st.k];
  const h=`<span class="pill ${P[st.k]}">${L[st.k]}</span> `+esc(tt[0]);
  if($("stTitle").innerHTML!==h)$("stTitle").innerHTML=h;
  $("stSub").textContent=tt[1];
  $("stBar").style.width=(st.k==="clean"||st.k==="drive"||st.k==="back"?f*100:0)+"%";
  let hh=n.getHours();
  $("time").textContent=(hh%12||12)+":"+pad(n.getMinutes());
  $("date").innerHTML=esc(LDAYS[n.getDay()])+"<small>"+esc(MONTHS[n.getMonth()]+" "+n.getDate()+(DEMO?" · demo":""))+"</small>";
  agentsTick(n,m);
  const mk=Math.floor(m);if(mk!==lastActive){lastActive=mk;if(tab==="today")renderView()}
}
function nextLine(n){const k=key(n);const nx=DATA.jobs.filter(j=>j.d>k).sort((a,b)=>(a.d+a.s<b.d+b.s?-1:1))[0];if(!nx)return"Nothing booked yet";const p=nx.d.split("-");const d=new Date(+p[0],+p[1]-1,+p[2]);return"Next: "+DAYS[d.getDay()]+" "+(d.getMonth()+1)+"/"+d.getDate()+" "+t12(hm(nx.s))+" · "+first(nx.who)}
function agentsTick(n,m){
  const on=m>=390&&m<1140, checking=on&&Math.floor(m)%60>=30&&Math.floor(m)%60<35;
  const sc=$("scout");if(!sc)return;
  const sx=checking?600+Math.min(1,(m%60-30)/1.5)*44:600;
  sc.setAttribute("transform","translate("+sx.toFixed(1)+" 0)");
  const sb=$("scoutBub");const st=checking?"Checking for leads…":on?"":"Zzz";
  if(sb.getAttribute("data-t")!==st){sb.setAttribute("data-t",st);sb.innerHTML=st?bubble(0,350,st):""}
  const postWait=(DATA.alerts||[]).some(a=>a.kind==="post"&&(DATA.skip||[]).indexOf(a.id)<0), making=isPostDay(n)&&m>=389&&m<415&&!postWait;
  const bb=$("botBub");const bt=making?(m<400?"Researching reels…":"Making today's post…"):postWait?"Post waiting on your OK":"";
  if(bb.getAttribute("data-t")!==bt){bb.setAttribute("data-t",bt);bb.innerHTML=bt?bubble(66,350,bt):""}
  const fl=$("flash");if(fl)fl.setAttribute("r",making&&Math.floor(Date.now()/700)%3===0?14:0);
}
function bubble(x,y,t){const w=t.length*10.5+30;return`<rect x="${x-w/2}" y="${y-36}" width="${w}" height="32" rx="10" fill="#fff"/><polygon points="${x-6},${y-4} ${x+6},${y-4} ${x},${y+6}" fill="#fff"/><text x="${x}" y="${y-14}" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="600" font-size="18" fill="#0b2222">${esc(t)}</text>`}

/* ---------- panels ---------- */
let tab="", touched=0;
function tabsFor(n){const d=n.getDay();if(d===0||d===6)return[["recap","Week recap"],["today","Today"],["week",d===0?"Next week":"This week"],["month","This month"]];return[["today","Today"],["week","This week"],["month","This month"]]}
function renderTabs(n){
  const ts=tabsFor(n);if(!ts.some(t=>t[0]===tab))tab=ts[0][0];if(renderTabs.day!==key(n)){renderTabs.day=key(n);tab=ts[0][0]}
  const up=DATA.updated?new Date(DATA.updated):null;
  $("tabs").innerHTML=ts.map(t=>`<button class="tab${t[0]===tab?" on":""}" data-t="${t[0]}">${t[1]}</button>`).join("")+`<span class="upd">${up&&!isNaN(up)?"ZenMaid synced "+DAYS[up.getDay()]+" "+t12(up.getHours()*60+up.getMinutes()):""}</span>`;
}
function jobStatus(j,m){if(m>=j.em)return["done","Done"];if(m>=j.sm)return["now","Cleaning now"];if(m>=j.sm-30)return["drv","On the way"];return["","Upcoming"]}
function viewToday(n){
  const m=minsOf(n);
  if(!today.length){const k=key(n),up=DATA.jobs.filter(j=>j.d>k).sort((a,b)=>(a.d+a.s<b.d+b.s?-1:1)).slice(0,4);return`<div class="empty">No cleanings today. W64 stays in the garage.</div>`+(up.length?`<div class="sub">Coming up</div><div class="tl">`+up.map(j=>{const p=j.d.split("-"),d=new Date(+p[0],+p[1]-1,+p[2]);return`<div class="tj"><span class="t">${DAYS[d.getDay()]} ${d.getDate()}</span><span class="w">${esc(j.who)}</span><span class="s">${t12(hm(j.s))}</span><span class="m">${esc(j.town)} · until ${t12(hm(j.e))} · ${money(j.price)}</span></div>`}).join("")+`</div>`:"")}
  return`<div class="tl">`+today.map(j=>{const s=jobStatus(j,m),p=s[0]==="now"?Math.round((m-j.sm)/(j.em-j.sm)*100):s[0]==="done"?100:0;
    return`<div class="tj ${s[0]}"><span class="t">${t12(j.sm,false)}</span><span class="w">${esc(j.who)}</span><span class="s">${s[1]}</span><span class="m">${esc(j.town)} · until ${t12(j.em)}${j.rec?" · recurring":" · one-time"} · ${money(j.price)}</span>${p?`<span class="pb"><i style="width:${p}%"></i></span>`:""}</div>`}).join("")+`</div>`;
}
function viewWeek(n){
  const mon=mondayOf(n.getDay()===0?addDays(n,1):n),tk=key(n);let h=`<div class="wk">`;
  for(let i=0;i<6;i++){const d=addDays(mon,i),k=key(d),js=jobsOn(k);
    h+=`<div class="wd${k===tk?" today":""}${k<tk?" past":""}"><h4>${DAYS[d.getDay()]} ${d.getDate()}<small>${js.length?money(sum(js)):""}</small></h4>`+(js.length?js.map(j=>`<div class="chip"><b>${t12(hm(j.s))}</b>${esc(first(j.who))}<br><span>${esc(j.town)}</span></div>`).join(""):`<span class="off">No cleanings</span>`)+`</div>`}
  return h+`</div>`;
}
function viewMonth(n){
  const y=n.getFullYear(),mo=n.getMonth(),tk=key(n),f=new Date(y,mo,1),l=new Date(y,mo+1,0);
  let d=mondayOf(f);let h=`<div class="mo" style="height:auto;margin-bottom:.4vh">`+["Mon","Tue","Wed","Thu","Fri","Sat"].map(x=>`<div class="mh">${x}</div>`).join("")+`</div><div class="mo" style="height:calc(100% - 1.6em)">`;
  while(d<=l){for(let i=0;i<6;i++){const dd=addDays(d,i),k=key(dd),js=jobsOn(k),out=dd.getMonth()!==mo;
      h+=`<div class="md${k===tk?" today":""}${k<tk&&!out?" past":""}${out?" out":""}"><b>${dd.getDate()}</b>${js.length?`<span class="cnt">${js.length} · ${money(sum(js))}</span><div class="nm">${esc(js.map(j=>first(j.who)).join(", "))}</div>`:""}</div>`}
    d=addDays(d,7)}
  return h+`</div>`;
}
function viewRecap(n){
  const mon=mondayOf(n.getDay()===0?addDays(n,-1):n),js=weekJobs(mon),done=js.filter(j=>jobEnd(j)<=n);
  const hrs=done.reduce((s,j)=>s+(hm(j.e)-hm(j.s))/60,0),towns=[];done.forEach(j=>{if(towns.indexOf(j.town)<0)towns.push(j.town)});
  const by={};done.forEach(j=>{by[j.d]=(by[j.d]||0)+1});let bk="",bc=0;Object.keys(by).forEach(k=>{if(by[k]>bc){bc=by[k];bk=k}});
  const nmon=addDays(mon,7),nj=weekJobs(nmon);
  if(!js.length)return`<div class="empty">Quiet week: no cleanings were booked Mon ${mon.getMonth()+1}/${mon.getDate()} – Sat.</div><div class="rline">Next week: <b>${nj.length} cleaning${nj.length===1?"":"s"}</b> booked · ${money(sum(nj))}</div>`;
  let bd="";if(bk){const p=bk.split("-");bd=LDAYS[new Date(+p[0],+p[1]-1,+p[2]).getDay()]}
  return`<div class="recap"><div class="big"><b>${done.length}</b><span>cleanings done</span></div><div class="big"><b>${money(sum(done))}</b><span>earned (booked price)</span></div><div class="big"><b>${hrs.toFixed(1)}</b><span>hours cleaning</span></div><div class="big"><b>${towns.length}</b><span>towns visited</span></div></div>
  <div class="rline">${bd?`Busiest day: <b>${bd}</b> with ${bc} cleanings.<br>`:""}Towns: ${esc(towns.join(", "))}.<br>Next week: <b>${nj.length} cleaning${nj.length===1?"":"s"}</b> booked · ${money(sum(nj))}.</div>`;
}
function renderView(){const n=now();const v={today:viewToday,week:viewWeek,month:viewMonth,recap:viewRecap}[tab];$("view").innerHTML=v(n)}
function renderNums(n){
  const wk=n.getDay()===0||n.getDay()===6;
  const mon=mondayOf(n.getDay()===0?addDays(n,1):n),js=weekJobs(mon),done=js.filter(j=>jobEnd(j)<=n);
  const mk=key(n).slice(0,7),mj=DATA.jobs.filter(j=>j.d.slice(0,7)===mk);
  $("numsTitle").textContent=wk&&n.getDay()===0?"Next week":"This week";
  const made=sum(mj.filter(j=>jobEnd(j)<=n)),tot=sum(mj),pct=tot?Math.round(made/tot*100):0;
  $("nums").innerHTML=`<div class="n"><b>${n.getDay()===0?js.length:done.length+" / "+js.length}</b><span>${n.getDay()===0?"cleanings booked":"cleanings done"}</span></div><div class="n"><b>${money(sum(js))}</b><span>booked this week</span></div><div class="n earn"><b>${money(made)} <small>of ${money(tot)}</small></b><span>made in ${MONTHS[n.getMonth()]} so far</span><i class="eb"><i style="width:${pct}%"></i></i></div>`;
}
function renderCrew(n){
  const m=minsOf(n),sk=DATA.skip||[],A=(DATA.alerts||[]).filter(a=>sk.indexOf(a.id)<0),leads=A.filter(a=>a.kind==="lead").length,posts=A.filter(a=>a.kind==="post").length,on=m>=390&&m<1140;
  const up=DATA.updated?new Date(DATA.updated):null;
  const rows=[
    [leads?"wait":on?"on":"","Lead scout",leads?leads+" lead"+(leads>1?"s":"")+" need your OK":on?"Checks every hour at :30":"Off until 6:30 AM"],
    [posts?"wait":"on","Post bot",posts?"Post needs your OK":postLine(n)],
    ["on","Schedule keeper",up&&!isNaN(up)?"Synced "+DAYS[up.getDay()]+" "+t12(up.getHours()*60+up.getMinutes()):"Copies ZenMaid each morning"]
  ];
  $("crew").innerHTML=rows.map(r=>`<div class="ag"><i class="${r[0]}"></i><div><b>${r[1]}</b><br><span>${esc(r[2])}</span></div></div>`).join("");
}
function isPostDay(d){const k=key(d);if(["2026-12-10","2026-12-13","2026-12-15","2026-12-17","2026-12-20","2026-12-22","2026-12-24","2026-12-26","2026-12-29","2026-12-31"].indexOf(k)>=0)return true;if(k<"2027-01-02")return false;return Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate())-new Date(2027,0,2))/864e5)%2===0}
function postLine(n){const m=minsOf(n);if(isPostDay(n))return m<389?"Starts 6:30 today":m<415?"Making today's post (ready ~6:50)":"Posting today";for(let i=1;i<14;i++){const d=addDays(n,i);if(isPostDay(d))return i===1?"Next post tomorrow":"Next post "+DAYS[d.getDay()]+" "+(d.getMonth()+1)+"/"+d.getDate()}return"No post scheduled"}
function dismissed(){try{return JSON.parse(localStorage.getItem("pcs-ok")||"[]")}catch(e){return[]}}
function renderToasts(){
  const dz=dismissed().concat(DATA.skip||[]),A=(DATA.alerts||[]).filter(a=>dz.indexOf(String(a.id))<0).slice(0,3);
  $("toasts").className=A.length?"toasts":"toasts calm";$("toasts").innerHTML=!A.length?`<span><b>All clear.</b> Nothing needs your OK right now.</span>`:A.map(a=>`<div class="toast ${a.kind==="post"?"post":""}"><span class="ic">${a.kind==="post"?"POST":a.kind==="lead"?"LEAD":"NOTE"}</span><div class="tx"><b>${esc(a.title)}</b><span>${esc(a.detail||"")}</span></div><button data-ok="${esc(a.id)}">OK</button></div>`).join("");
}
function renderAll(){const n=now();renderTabs(n);renderView();renderNums(n);renderCrew(n);renderToasts()}

document.addEventListener("click",e=>{
  const t=e.target.closest?e.target.closest("[data-t],[data-ok]"):null;if(!t)return;
  if(t.getAttribute("data-t")){tab=t.getAttribute("data-t");touched=Date.now();renderTabs(now());renderView()}
  if(t.getAttribute("data-ok")){const dz=dismissed();dz.push(t.getAttribute("data-ok"));try{localStorage.setItem("pcs-ok",JSON.stringify(dz.slice(-80)))}catch(err){}renderToasts()}
});
function rotate(){if(Date.now()-touched<180000)return;const ts=tabsFor(now()).map(t=>t[0]);tab=ts[(ts.indexOf(tab)+1)%ts.length];renderTabs(now());renderView()}

/* ---------- weather ---------- */
function wxType(c){if(c===0)return"sun";if(c<=2)return"partly";if(c<=48)return"cloud";if((c>=71&&c<=77)||c===85||c===86)return"snow";if(c>=51)return"rain";return"cloud"}
const WXT={sun:"Sunny",partly:"Partly cloudy",cloud:"Cloudy",snow:"Snow",rain:"Rain"};
const ICON={sun:`<circle cx="32" cy="32" r="14" fill="#ffd257"/><circle cx="32" cy="32" r="21" fill="#ffd257" opacity=".25"/>`,
  cloud:`<ellipse cx="34" cy="38" rx="22" ry="12" fill="#d6e7e3"/><circle cx="26" cy="31" r="12" fill="#d6e7e3"/><circle cx="40" cy="29" r="9" fill="#d6e7e3"/>`,
  partly:`<circle cx="24" cy="24" r="12" fill="#ffd257"/><ellipse cx="38" cy="40" rx="20" ry="11" fill="#d6e7e3"/><circle cx="32" cy="34" r="9" fill="#d6e7e3"/>`,
  snow:`<ellipse cx="34" cy="28" rx="22" ry="12" fill="#d6e7e3"/>`+[16,30,44].map(x=>`<circle cx="${x+3}" cy="51" r="4" fill="#fff"/>`).join(""),
  rain:`<ellipse cx="34" cy="28" rx="22" ry="12" fill="#9fb6c2"/>`+[18,32,46].map(x=>`<rect x="${x}" y="45" width="4" height="13" rx="2" fill="#6fe3cf"/>`).join("")};
function loadWx(){
  fetch(`https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=fahrenheit&timezone=America%2FNew_York&forecast_days=6`)
  .then(r=>r.json()).then(w=>{
    const c=wxType(w.current.weather_code);WX={snowNow:c==="snow"};sceneKey="";
    $("wxnow").innerHTML=`<div class="tp"><svg viewBox="0 0 64 64" width="60" height="60">${ICON[c]}</svg><b>${Math.round(w.current.temperature_2m)}°</b></div><div class="c">${WXT[c]}</div>`;
    $("wxd").innerHTML=w.daily.time.map((t,i)=>{const p=t.split("-"),d=new Date(+p[0],+p[1]-1,+p[2]),ty=wxType(w.daily.weather_code[i]),pp=w.daily.precipitation_probability_max?w.daily.precipitation_probability_max[i]:null;
      return`<div><div class="dn">${i?DAYS[d.getDay()]:"Today"}</div><svg viewBox="0 0 64 64">${ICON[ty]}</svg><div class="hi">${Math.round(w.daily.temperature_2m_max[i])}°</div><div class="lo">${Math.round(w.daily.temperature_2m_min[i])}°</div></div>`}).join("");
  }).catch(()=>{$("wxnow").innerHTML=`<span class="empty">Weather unavailable right now</span>`});
}

/* ---------- data ---------- */
const b64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
function getPass(){try{return localStorage.getItem("pcs-pass")||""}catch(e){return""}}
function decrypt(env,pass){const te=new TextEncoder();
  return crypto.subtle.importKey("raw",te.encode(pass),"PBKDF2",false,["deriveKey"]).then(k=>crypto.subtle.deriveKey({name:"PBKDF2",salt:b64(env.salt),iterations:env.iter||150000,hash:"SHA-256"},k,{name:"AES-GCM",length:256},false,["decrypt"])).then(key=>crypto.subtle.decrypt({name:"AES-GCM",iv:b64(env.iv)},key,b64(env.ct))).then(buf=>JSON.parse(new TextDecoder().decode(buf)))}
let ENV=null;
function showLock(msg){$("lock").hidden=false;$("lockMsg").textContent=msg||"";setTimeout(()=>{try{$("lockIn").focus()}catch(e){}},50)}
function loadData(){
  return fetch("data.enc.json?t="+Date.now(),{cache:"no-store"}).then(r=>r.json()).then(env=>{ENV=env;const p=getPass();if(!p){showLock("");return}
    return decrypt(env,p).then(d=>{DATA=d;DATA.jobs=DATA.jobs||[];todayKey="";sceneKey="";$("lock").hidden=true}).catch(()=>showLock("That password didn't work. Try again."))}).catch(()=>{});
}
document.addEventListener("submit",e=>{if(e.target.id!=="lockForm")return;e.preventDefault();const p=$("lockIn").value.trim();if(!p||!ENV)return;$("lockMsg").textContent="Checking…";
  decrypt(ENV,p).then(d=>{try{localStorage.setItem("pcs-pass",p)}catch(err){}DATA=d;DATA.jobs=DATA.jobs||[];todayKey="";sceneKey="";$("lock").hidden=true;buildRoute(now());renderAll()}).catch(()=>{$("lockMsg").textContent="That password didn't work. Try again."})});
loadData().then(()=>{buildRoute(now());renderAll();tick();setInterval(tick,DEMO?100:1000)});
loadWx();
setInterval(()=>loadData().then(()=>{buildRoute(now());renderAll()}),5*60000);
setInterval(loadWx,30*60000);
setInterval(rotate,45000);
setInterval(()=>{const n=now();renderNums(n);renderCrew(n)},60000);
setTimeout(()=>location.reload(),4*3600000);
window.addEventListener("hashchange",()=>location.reload());
}

{
/* ===== Data: sample now, replaced by ZenMaid / Zapier updates later ===== */
const DATA={
  jobs:[
    {start:"9:00",end:"11:30",client:"Hartwell home",town:"Acton",detail:"3 bd / 2 ba · deep clean",crew:"Crew A",house:0},
    {start:"12:30",end:"15:00",client:"Chen home",town:"Stow",detail:"4 bd / 2.5 ba · biweekly",crew:"Crew A",house:1},
    {start:"15:30",end:"17:30",client:"Morales home",town:"Littleton",detail:"2 bd / 1 ba · move-out",crew:"Crew A",house:2}
  ],
  week:{1:["9:00 Patel","1:00 Rivera"],2:["10:00 O'Neil"],3:["9:00 Brooks","12:30 Kim","3:30 Duffy"],5:["9:30 Grant","1:00 Lowell"],6:["10:00 Sato"]},
  stats:[
    {v:"11",l:"Cleanings done",d:"+2 vs last week"},
    {v:"$2,140",l:"Revenue booked",d:"+12%"},
    {v:"6",l:"New leads",d:"2 waiting on you"},
    {v:"4.9★",l:"Google rating",d:"38 reviews"}
  ],
  weather:[
    {t:"snow",hi:31,lo:19},{t:"cloud",hi:35,lo:24},{t:"sun",hi:38,lo:22},{t:"partly",hi:41,lo:29},{t:"rain",hi:44,lo:33}
  ],
  wxNow:{temp:29,text:"Light snow"},
  feed:[
    ["7:42","Lead scout: new website lead from Acton, 3 bd / 2 ba. Suggested $185, waiting for your OK"],
    ["7:43","Text alert sent to your phone for the Acton lead"],
    ["8:10","Schedule keeper: ZenMaid synced, 3 cleanings today"],
    ["6:00","Morning brief ready: 3 jobs, light snow, leave 10 min early"],
    ["Yesterday","Post bot: Instagram reel drafted, waiting for approval"]
  ]
};
const HQX=250, HOUSES=[620,980,1360];

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toMin=s=>{let [h,m]=s.split(":").map(Number);if(h<7)h+=12;return h*60+m};
const fmt=m=>{let h=Math.floor(m/60),mm=String(Math.floor(m%60)).padStart(2,"0");const ap=h>=12?"pm":"am";h=h%12||12;return h+":"+mm+" "+ap};
const DEMO=location.hash==="#demo";
const t0=Date.now();
function nowMin(){
  if(DEMO){return 330+((Date.now()-t0)/1000*6.75)%(19*60-330)}
  const d=new Date();return d.getHours()*60+d.getMinutes()+d.getSeconds()/60;
}

/* ===== Timeline of the car ===== */
const jobs=DATA.jobs.map(j=>Object.assign({},j,{s:toMin(j.start),e:toMin(j.end),x:HOUSES[j.house]}));
const tl=[];let px=HQX,pt=0;
jobs.forEach((j,i)=>{
  const ds=j.s-30;
  tl.push({a:pt,b:ds,x0:px,x1:px,k:i?"wait":"home",j:i?jobs[i-1]:null});
  tl.push({a:ds,b:j.s,x0:px,x1:j.x,k:"drive",j:j});
  tl.push({a:j.s,b:j.e,x0:j.x,x1:j.x,k:"clean",j:j});
  px=j.x;pt=j.e;
});
const last=jobs[jobs.length-1];
if(last){tl.push({a:pt,b:pt+30,x0:px,x1:HQX,k:"back",j:last});tl.push({a:pt+30,b:1440,x0:HQX,x1:HQX,k:"home",j:null})}
const state=m=>tl.find(s=>m>=s.a&&m<s.b)||{a:0,b:1440,x0:HQX,x1:HQX,k:"home"};

/* ===== Scene ===== */
function sky(h){
  if(h<6.5||h>=18.5)return["#0b1636","#1d2d5a",true];
  if(h<8)return["#f6a37a","#ffd9a0",false];
  if(h>=16.3)return["#4a3a7a","#f08a6a",false];
  return["#5fb6ea","#bfe6f7",false];
}
function house(x,w,h,body,roof,lit,label){
  const y=430-h;let g=`<g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${body}"/>`+
  `<rect x="${x+w*.72}" y="${y}" width="${w*.28}" height="${h}" fill="#000" opacity=".16"/>`+
  `<polygon points="${x-14},${y} ${x+w/2},${y-h*.55} ${x+w+14},${y}" fill="${roof}"/>`+
  `<polygon points="${x+w/2},${y-h*.55} ${x+w+14},${y} ${x+w/2},${y}" fill="#000" opacity=".18"/>`+
  `<rect x="${x+w*.42}" y="${430-h*.42}" width="${w*.18}" height="${h*.42}" fill="#5a3a2a"/>`;
  [[.12,.28],[.66,.28]].forEach(([a,b])=>g+=`<rect x="${x+w*a}" y="${y+h*b}" width="${w*.2}" height="${h*.2}" fill="${lit?"#ffd77a":"#cfeaf5"}" stroke="#fff" stroke-width="3"/>`);
  if(label)g+=`<text x="${x+w/2}" y="${y-h*.55-14}" text-anchor="middle" class="px" font-size="22" fill="#fff" style="paint-order:stroke;stroke:#0c2424;stroke-width:5px">${esc(label)}</text>`;
  return g+"</g>";
}
function tree(x,s){return`<rect x="${x-5}" y="${430-30*s}" width="10" height="${30*s}" fill="#4a3324"/><polygon points="${x-28*s},${432-28*s} ${x},${430-110*s} ${x+28*s},${432-28*s}" fill="#24664a"/><polygon points="${x},${430-110*s} ${x+28*s},${432-28*s} ${x},${432-28*s}" fill="#000" opacity=".15"/>`}
const car=`<g id="car"><g id="carIn"><ellipse cx="0" cy="474" rx="70" ry="7" fill="#000" opacity=".3"/>
<rect x="-66" y="420" width="132" height="44" rx="10" fill="#3f8f5e"/>
<path d="M-46 420 L-36 384 H34 L52 420 Z" fill="#3f8f5e"/>
<path d="M-38 418 L-30 390 H-4 V418 Z M4 418 V390 H30 L44 418 Z" fill="#cfeaf5"/>
<rect x="-46" y="378" width="84" height="6" rx="3" fill="#2b2b2b"/>
<rect x="-66" y="440" width="132" height="8" fill="#000" opacity=".18"/>
<rect x="58" y="430" width="10" height="8" fill="#ffe08a"/>
<circle cx="-38" cy="466" r="15" fill="#1d1d1d"/><circle cx="-38" cy="466" r="6" fill="#999"/>
<circle cx="40" cy="466" r="15" fill="#1d1d1d"/><circle cx="40" cy="466" r="6" fill="#999"/>
</g></g>`;
let lastSkyKey="";
function drawScene(m){
  const h=m/60,sk=sky(h),s1=sk[0],s2=sk[1],night=sk[2],key=s1+Math.floor(m/30);
  if(key===lastSkyKey)return;lastSkyKey=key;
  const sunX=200+(h-6)/13*1200,sunY=60+Math.abs(h-12.5)*22;
  let g=`<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></linearGradient></defs>
  <rect width="1600" height="520" fill="url(#sk)"/>
  <circle cx="${night?1300:sunX}" cy="${night?90:sunY}" r="${night?34:46}" fill="${night?"#f4f1d8":"#ffcf4a"}"/>
  <path d="M0 360 Q200 280 420 340 T860 330 T1300 320 T1600 340 V430 H0Z" fill="${night?"#173a3a":"#7cc39a"}" opacity=".75"/>
  <path d="M0 400 Q300 350 640 390 T1600 380 V430 H0Z" fill="${night?"#1e4a40":"#5fae7e"}"/>`;
  [40,470,800,1180,1530].forEach((x,i)=>g+=tree(x,.8+(i%2)*.35));
  g+=house(120,250,150,"#f4f6f2","#2f7d6d",night,"Prospect HQ");
  g+=`<rect x="180" y="300" width="130" height="34" rx="4" fill="#0c2424"/><text x="245" y="324" text-anchor="middle" class="px" font-size="18" fill="#7fe0d0">CLEANING</text>`;
  const cols=[["#f2c9a0","#8a4b3a"],["#bcd4ef","#3e4f7a"],["#f5e3a1","#7a5a3a"]];
  HOUSES.forEach((x,i)=>{const j=jobs.find(q=>q.house===i);g+=house(x-110,190,120,cols[i][0],cols[i][1],night,j?j.town:"")});
  g+=`<rect y="430" width="1600" height="90" fill="#3a4448"/><rect y="430" width="1600" height="6" fill="#596569"/>`;
  for(let x=20;x<1600;x+=90)g+=`<rect x="${x}" y="478" width="46" height="5" fill="#e9e3c9" opacity=".7"/>`;
  g+=`<g class="bob"><rect x="70" y="392" width="16" height="22" fill="#ff7a59"/><rect x="72" y="378" width="12" height="12" fill="#f2c9a0"/><rect x="88" y="396" width="16" height="11" fill="#fff"/></g>
  <text x="86" y="370" text-anchor="middle" class="px" font-size="15" fill="#fff" style="paint-order:stroke;stroke:#0c2424;stroke-width:4px">lead scout</text>
  <g class="bob" style="animation-delay:.7s"><rect x="395" y="392" width="16" height="22" fill="#7fe0d0"/><rect x="397" y="378" width="12" height="12" fill="#c99a78"/><rect x="413" y="388" width="14" height="18" fill="#ffcf4a"/></g>
  <text x="408" y="370" text-anchor="middle" class="px" font-size="15" fill="#fff" style="paint-order:stroke;stroke:#0c2424;stroke-width:4px">post bot</text>
  <g id="bubbles"></g>${car}`;
  $("town").innerHTML=g;
}

function tick(){
  const m=nowMin(),st=state(m),hNow=m/60;
  drawScene(m);
  const f=Math.max(0,Math.min(1,(m-st.a)/((st.b-st.a)||1)));
  const x=st.x0+(st.x1-st.x0)*f;
  const carG=$("car"),carIn=$("carIn");
  if(carG){carG.setAttribute("transform","translate("+x+" 0)");carIn.setAttribute("transform",st.x1<st.x0?"scale(-1 1)":"")}
  const bub=$("bubbles");
  if(bub){bub.innerHTML=st.k==="clean"?[0,1,2,3].map(i=>`<circle class="bub" cx="${st.j.x-60+i*38}" cy="${330+(i%2)*20}" r="${9+(i%3)*3}" fill="#fff" opacity=".85" stroke="#7fe0d0" stroke-width="3" style="animation-delay:${i*.6}s"/>`).join(""):""}
  const T={home:["At HQ","Parked at home base"],wait:["Parked between jobs","Finished at "+(st.j&&st.j.client)],drive:["On the way to "+(st.j&&st.j.town),"Arriving "+(st.j&&fmt(st.j.s))+" · "+(st.j&&st.j.client)],clean:["Job in progress",st.j?`${st.j.client}, ${st.j.town} · ${fmt(st.j.s)}–${fmt(st.j.e)} · ${st.j.crew}`:""],back:["Heading back to HQ","Last job done"]};
  const pill={home:'<span class="pill home">Home</span> ',wait:'<span class="pill home">Break</span> ',drive:'<span class="pill drive">Driving</span> ',clean:'<span class="pill">Cleaning</span> ',back:'<span class="pill drive">Driving</span> '};
  $("stTitle").innerHTML=pill[st.k]+esc(T[st.k][0]);
  $("stSub").textContent=T[st.k][1]||"";
  $("stBar").style.width=(st.k==="home"?0:f*100)+"%";
  const d=new Date();
  let hh=Math.floor(hNow),mm=Math.floor(m%60);
  $("time").textContent=(hh%12||12)+":"+String(mm).padStart(2,"0");
  $("date").textContent=(hh<12?"Good morning · ":hh<17?"Good afternoon · ":"Good evening · ")+d.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})+(DEMO?" · demo day":"");
  $("jobs").innerHTML=jobs.map(j=>{const c=m>=j.e?"done":m>=j.s?"now":"";const s=c==="done"?"Done":c==="now"?"In progress":(m>=j.s-30?"Driving":"Upcoming");return`<div class="job ${c}"><span class="t">${esc(j.start)}</span><span class="who">${esc(j.client)}, ${esc(j.town)}</span><span class="st">${s}</span><small>${esc(j.detail)} · ${esc(j.crew)}</small></div>`}).join("")+`<div class="sample">Sample jobs until ZenMaid is connected</div>`;
}

/* ===== Static panels ===== */
function panels(){
  const d=new Date(),dow=(d.getDay()+6)%7,mon=new Date(d);mon.setDate(d.getDate()-dow);
  const names=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  $("week").innerHTML=names.map((n,i)=>{const day=new Date(mon);day.setDate(mon.getDate()+i);
    const ev=i===dow?DATA.jobs.map(j=>j.start+" "+j.client.replace(" home","")):(DATA.week[i]||[]);
    return`<div class="day ${i===dow?"today":""}"><b>${n} ${day.getDate()}</b>${ev.length?ev.map(e=>`<div class="e">${esc(e)}</div>`).join(""):'<span class="off">'+(i===6?"Closed":"Open")+"</span>"}</div>`}).join("");
  $("nums").innerHTML=DATA.stats.map(s=>`<div class="num"><b>${esc(s.v)}</b><span>${esc(s.l)}</span><div class="up">${esc(s.d)}</div></div>`).join("");
  const icon={
    sun:`<circle cx="32" cy="32" r="14" fill="#ffcf4a"/>`,
    cloud:`<ellipse cx="34" cy="36" rx="22" ry="12" fill="#cfe3df"/><circle cx="26" cy="30" r="11" fill="#cfe3df"/>`,
    partly:`<circle cx="24" cy="24" r="12" fill="#ffcf4a"/><ellipse cx="38" cy="40" rx="20" ry="11" fill="#cfe3df"/>`,
    snow:`<ellipse cx="34" cy="28" rx="22" ry="12" fill="#cfe3df"/>`+[16,30,44].map(x=>`<rect x="${x}" y="48" width="6" height="6" fill="#fff"/>`).join(""),
    rain:`<ellipse cx="34" cy="28" rx="22" ry="12" fill="#9fb6c2"/>`+[18,32,46].map(x=>`<rect x="${x}" y="46" width="4" height="12" fill="#7fe0d0"/>`).join("")
  };
  $("wxnow").innerHTML=`<b>${DATA.wxNow.temp}°</b><span>${esc(DATA.wxNow.text)}</span>`;
  $("wx").innerHTML=DATA.weather.map((w,i)=>{const day=new Date(d);day.setDate(d.getDate()+i);
    return`<div><b>${i?names[(day.getDay()+6)%7]:"Today"}</b><svg viewBox="0 0 64 64" aria-label="${w.t}">${icon[w.t]}</svg><div class="hi">${w.hi}°</div><div class="lo">${w.lo}°</div></div>`}).join("");
}

let fi=0;
function feed(){
  const it=DATA.feed[fi%DATA.feed.length],el=$("feedTxt");
  el.style.opacity=0;
  setTimeout(()=>{el.innerHTML=`<span class="ft">${esc(it[0])}</span>${esc(it[1])}`;el.style.opacity=1;$("feedN").textContent=(fi%DATA.feed.length+1)+" / "+DATA.feed.length+" · sample";fi++},500);
}

panels();tick();feed();
setInterval(tick,DEMO?200:1000);
setInterval(feed,7000);
setInterval(panels,10*60*1000);
setTimeout(()=>location.reload(),30*60*1000);
window.addEventListener("hashchange",()=>location.reload());
}

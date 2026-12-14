{
/* Prospect Cleaning HQ: TV display. Top: a little town where every bot lives. Data: data.enc.json (schedule from ZenMaid, alerts), weather from Open-Meteo. */
const LAT=42.49, LON=-71.52;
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

/* ---------- today's route (for W64) ---------- */
let today=[], tl=[], todayKey="";
function buildRoute(n){
  todayKey=key(n);today=jobsOn(todayKey);
  today.forEach(j=>{j.sm=hm(j.s);j.em=hm(j.e)});
  tl=[];let pt=0;
  today.forEach((j,i)=>{
    const gap=i?j.sm-pt:999, ds=j.sm-Math.min(30,Math.max(0,gap));
    tl.push({a:pt,b:ds,k:i?"wait":"home0",j:j});
    tl.push({a:ds,b:j.sm,k:"drive",j:j});
    tl.push({a:j.sm,b:j.em,k:"clean",j:j});
    pt=j.em;
  });
  if(today.length){tl.push({a:pt,b:pt+30,k:"back"});tl.push({a:pt+30,b:1441,k:"home1"})}
}
function state(m){for(let i=0;i<tl.length;i++){if(m>=tl[i].a&&m<tl[i].b)return tl[i]}return{a:0,b:1441,k:"none"}}

/* ---------- bot schedules (match the scheduled tasks) ---------- */
const OWN_REELS=["2026-12-13","2026-12-15","2026-12-29","2027-01-03","2027-01-07"];
function isPostDay(d){const k=key(d);
  if(["2026-12-14","2026-12-16","2026-12-18","2026-12-20","2026-12-22","2026-12-24","2026-12-26","2026-12-31","2027-01-02","2027-01-05","2027-01-09"].indexOf(k)>=0)return true;
  if(k<"2027-01-11")return false;
  return Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate())-new Date(2027,0,11))/864e5)%2===0&&OWN_REELS.indexOf(k)<0}
function dayLabel(n,d){const a=key(n),b=key(d);if(a===b)return"Today";if(key(addDays(n,1))===b)return"Tomorrow";return DAYS[d.getDay()]+" "+(d.getMonth()+1)+"/"+d.getDate()}
function nextHourly(n,min,h0,h1){/* next run at :min between h0 and h1 */
  for(let i=0;i<48;i++){const d=new Date(n.getFullYear(),n.getMonth(),n.getDate(),n.getHours()+i,min);if(d>n&&d.getHours()>=h0&&d.getHours()<=h1)return d}return null}
function nextWeekly(n,dow,h,mi){for(let i=0;i<8;i++){const d=addDays(new Date(n.getFullYear(),n.getMonth(),n.getDate()),i);d.setHours(h,mi);if(d.getDay()===dow&&d>n)return d}return null}
function nextPost(n){for(let i=0;i<20;i++){const d=addDays(new Date(n.getFullYear(),n.getMonth(),n.getDate()),i);d.setHours(6,29);if(isPostDay(d)&&d>n)return d}return null}
const tShort=d=>t12(d.getHours()*60+d.getMinutes());

/* each bot: state = work | on | wait | idle | sleep, plus a short line */
function botStates(n){
  const m=minsOf(n),dow=n.getDay(),mm=Math.floor(m)%60,hr=n.getHours(),night=m<390||m>=1320;
  const sk=DATA.skip||[],A=(DATA.alerts||[]).filter(a=>sk.indexOf(a.id)<0);
  const leads=A.filter(a=>a.kind==="lead").length, posts=A.filter(a=>a.kind==="post").length;
  const S={};
  S.ava=["on","Answers calls 24/7"];
  S.ross=hr>=8&&hr<22?["on","Ready till 10 PM"]:["sleep","Off till 8 AM"];
  if(hr>=8&&hr<=21&&mm<3)S.fup=["work","Checking calls…"];
  else{const d=nextHourly(n,0,8,21);S.fup=[hr>=8&&hr<22?"on":"sleep",d?(key(d)===key(n)?"Next check "+t12(d.getHours()*60+d.getMinutes(),false):"Back at 8 AM"):""]}
  if(leads)S.mail=["wait",leads+" lead"+(leads>1?"s":"")+" need OK"];
  else if(m>=450&&m<1300&&mm>=30&&mm<33)S.mail=["work","Checking email…"];
  else{const d=nextHourly(n,30,7,21);S.mail=[m>=450&&m<1291?"on":"sleep",d?(key(d)===key(n)?"Next check "+t12(d.getHours()*60+d.getMinutes(),false):"Back 7:30 AM"):""]}
  if(dow===1&&m>=915&&m<925)S.recap=["work","Calling you now"];
  else{const d=nextWeekly(n,1,15,15);S.recap=[night?"sleep":"idle",dayLabel(n,d)+" "+tShort(d)]}
  if(dow===2&&m>=973&&m<990)S.realtor=["work","Writing emails…"];
  else{const d=nextWeekly(n,2,16,13);S.realtor=[night?"sleep":"idle",dayLabel(n,d)+" "+tShort(d)]}
  if(posts)S.reel=["wait","Post needs OK"];
  else if(isPostDay(n)&&m>=389&&m<412)S.reel=["work","Making post…"];
  else if(OWN_REELS.indexOf(key(n))>=0&&!night)S.reel=["idle","Your reel today"];
  else if(isPostDay(n)&&m>=412&&!night)S.reel=["on","Today's post done"];
  else{const d=nextPost(n);S.reel=[night?"sleep":"idle",d?"Next "+dayLabel(n,d):"Nothing planned"]}
  return S;
}

/* ---------- scene: the bot town ---------- */
const GB=330;               /* ground line */
const BOTS=[
  {id:"ava",   name:"Ava",          col:"#ff6fa8",dark:"#b8306d",wall:"#ffe3ee",roof:"#e0528f",prop:"headset"},
  {id:"ross",  name:"Ross",         col:"#5b8def",dark:"#2c4f9e",wall:"#dfe9fb",roof:"#3e6ac4",prop:"phone"},
  {id:"fup",   name:"Ava follow-up",col:"#f59a3c",dark:"#a85d12",wall:"#fde9d2",roof:"#d97a1e",prop:"letter"},
  {id:"mail",  name:"Email check",  col:"#3fc6b0",dark:"#1d7c6d",wall:"#d9f5ef",roof:"#26a08c",prop:"glass"},
  {id:"recap", name:"Monday recap", col:"#a77bff",dark:"#6440c4",wall:"#ece3ff",roof:"#7d55e0",prop:"clip"},
  {id:"realtor",name:"Realtors",    col:"#e8c13f",dark:"#9c7e12",wall:"#fbf2cf",roof:"#c9a124",prop:"sign"},
  {id:"reel",  name:"Reel bot",     col:"#ff7a59",dark:"#b5432a",wall:"#ffe5dc",roof:"#e45b3a",prop:"cam"}
];
const SLOT0=455, SLOTW=205, BW=166, HEIGHTS=[146,132,124,138,128,130,140];
const GX=50, GW=150, HQX0=218, HQW=210;
function sky(h){
  if(h<6.4||h>=17.2)return["#0a1433","#22305e",1];
  if(h<7.6)return["#f3a27c","#ffd8a3",0];
  if(h>=15.8)return["#4b3b7c","#f2906c",0];
  return["#62b8ec","#c4e8f8",0];
}
/* 3/4 view box building: front face + side + pitched roof */
function bld(x,w,h,wall,side,roof,roofD,lit,opt){
  opt=opt||{};const y=GB-h,dx=34,dy=-18,rh=opt.flat?0:h*.42;
  let g=`<ellipse cx="${x+w/2+18}" cy="${GB+3}" rx="${w*.66}" ry="8" fill="#000" opacity=".18"/>`;
  g+=`<polygon points="${x+w},${y} ${x+w+dx},${y+dy} ${x+w+dx},${GB+dy} ${x+w},${GB}" fill="${side}"/>`;
  g+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${wall}"/>`;
  if(opt.flat){g+=`<polygon points="${x-6},${y} ${x+w+6},${y} ${x+w+6+dx},${y+dy} ${x-6+dx},${y+dy}" fill="${roofD}"/><rect x="${x-6}" y="${y-8}" width="${w+12}" height="10" fill="${roof}"/>`}
  else{g+=`<polygon points="${x+w/2},${y-rh} ${x+w/2+dx},${y-rh+dy} ${x+w+10+dx},${y+dy} ${x+w+10},${y}" fill="${roofD}"/><polygon points="${x-10},${y} ${x+w/2},${y-rh} ${x+w+10},${y}" fill="${roof}"/>`}
  g+=`<rect x="${x-10}" y="${y-2}" width="${w+20}" height="5" fill="#000" opacity=".15"/>`;
  if(!opt.nodoor)g+=`<rect x="${x+w*.38}" y="${GB-h*.4}" width="${w*.24}" height="${h*.4}" rx="3" fill="#6a4630"/><circle cx="${x+w*.56}" cy="${GB-h*.2}" r="3" fill="#f4d27a"/>`;
  const win=lit?"#ffd77a":"#d5eef8";
  if(!opt.nowin)[.08,.7].forEach(a=>{g+=`<rect x="${x+w*a}" y="${y+h*.2}" width="${w*.22}" height="${h*.24}" fill="${win}" stroke="#fff" stroke-width="3"/>`});
  return g;
}
function tree(x,s,night){const g1=night?"#1d4a3b":"#2f7d57",g2=night?"#143528":"#215c40";
  return`<ellipse cx="${x+8}" cy="${GB+2}" rx="${26*s}" ry="6" fill="#000" opacity=".18"/><rect x="${x-5*s}" y="${GB-30*s}" width="${10*s}" height="${30*s}" fill="#5a3b26"/><polygon points="${x-32*s},${GB-22*s} ${x},${GB-126*s} ${x+32*s},${GB-22*s}" fill="${g1}"/><polygon points="${x},${GB-126*s} ${x+32*s},${GB-22*s} ${x},${GB-22*s}" fill="${g2}"/>`}
/* per-bot building extras */
function extra(b,x,w,h,st,night){
  const y=GB-h,cx=x+w/2,live=st==="work"||st==="wait";
  switch(b.id){
    case"ava":return`<rect x="${cx-3}" y="${y-h*.42-18}" width="6" height="18" fill="#5c6670"/><circle cx="${cx}" cy="${y-h*.42-22}" r="8" fill="${b.col}"/>`+[1,2,3].map(i=>`<path class="wave" style="animation-delay:${i*.4}s" d="M${cx+10+i*9} ${y-h*.42-36} q8 14 0 28" fill="none" stroke="${b.col}" stroke-width="4" stroke-linecap="round"/>`).join("")+`<rect x="${x+16}" y="${y+12}" width="${w-32}" height="22" rx="6" fill="${b.dark}"/><text x="${cx}" y="${y+29}" text-anchor="middle" font-family="'Pixelify Sans',monospace" font-weight="700" font-size="16" fill="#fff">CALL CENTER</text>`;
    case"ross":{const tx=x+w+6;return`<g><polygon points="${tx},${GB} ${tx+18},${y-90} ${tx+36},${GB}" fill="none" stroke="#5c6670" stroke-width="5"/><line x1="${tx+6}" y1="${GB-80}" x2="${tx+30}" y2="${GB-80}" stroke="#5c6670" stroke-width="4"/><line x1="${tx+11}" y1="${GB-160}" x2="${tx+25}" y2="${GB-160}" stroke="#5c6670" stroke-width="4"/><circle cx="${tx+18}" cy="${y-94}" r="7" fill="${st==="sleep"?"#6b7680":"#ff5a4a"}" ${st==="sleep"?"":'class="blink"'}/></g>`}
    case"fup":return`<rect x="${cx-30}" y="${y-h*.42+16}" width="60" height="38" rx="4" fill="#fff" stroke="${b.dark}" stroke-width="3"/><path d="M${cx-30} ${y-h*.42+16} L${cx} ${y-h*.42+40} L${cx+30} ${y-h*.42+16}" fill="none" stroke="${b.dark}" stroke-width="3"/>`;
    case"mail":return`<g><rect x="${x+w+38}" y="${GB-52}" width="7" height="52" fill="#5a3b26"/><rect x="${x+w+24}" y="${GB-78}" width="40" height="28" rx="12" fill="#3b6fb6"/><rect x="${x+w+60}" y="${GB-92}" width="5" height="18" fill="${live?"#ff7a59":"#9aa5ae"}"/></g><text x="${cx}" y="${y-h*.42+60}" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="800" font-size="44" fill="#fff">@</text>`;
    case"recap":{const cy=y-30;const ang=(minsOf(now())%60)/60*360,ha=((minsOf(now())/60)%12)/12*360;return`<rect x="${cx-26}" y="${cy-12}" width="52" height="44" fill="${b.wall}"/><polygon points="${cx-32},${cy-10} ${cx},${cy-46} ${cx+32},${cy-10}" fill="${b.roof}"/><circle cx="${cx}" cy="${cy+16}" r="19" fill="#fff" stroke="${b.dark}" stroke-width="4"/><line x1="${cx}" y1="${cy+16}" x2="${cx}" y2="${cy+2}" stroke="#222" stroke-width="3" transform="rotate(${ang} ${cx} ${cy+16})"/><line x1="${cx}" y1="${cy+16}" x2="${cx}" y2="${cy+6}" stroke="#222" stroke-width="4" transform="rotate(${ha} ${cx} ${cy+16})"/><rect x="${x+20}" y="${y+h*.5}" width="10" height="${h*.5}" fill="#fff" opacity=".7"/><rect x="${x+w-30}" y="${y+h*.5}" width="10" height="${h*.5}" fill="#fff" opacity=".7"/>`}
    case"realtor":return`<g><rect x="${x+w+30}" y="${GB-70}" width="6" height="70" fill="#5a3b26"/><rect x="${x+w+30}" y="${GB-70}" width="52" height="6" fill="#5a3b26"/><rect x="${x+w+46}" y="${GB-60}" width="40" height="26" fill="#fff" stroke="#c0392b" stroke-width="3"/><text x="${x+w+66}" y="${GB-41}" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="800" font-size="12" fill="#c0392b">SOLD</text></g><polygon points="${cx-22},${y-h*.42+48} ${cx},${y-h*.42+28} ${cx+22},${y-h*.42+48} ${cx+22},${y-h*.42+66} ${cx-22},${y-h*.42+66}" fill="#fff" opacity=".9"/>`;
    case"reel":return`<rect x="${x+14}" y="${y+12}" width="${w-28}" height="22" rx="6" fill="#16181a"/><circle cx="${x+30}" cy="${y+23}" r="6" fill="${live?"#ff3b30":"#5c1d16"}" ${live?'class="blink"':""}/><text x="${cx+10}" y="${y+29}" text-anchor="middle" font-family="'Pixelify Sans',monospace" font-weight="700" font-size="16" fill="#fff">STUDIO</text>`;
  }return"";
}
/* the bots themselves: little robots, feet at (0,0) */
function botSprite(b,st){
  const sl=st==="sleep",c=sl?"#7c8b93":b.col,d=sl?"#55626a":b.dark;
  let eyes=sl?`<line x1="-11" y1="-66" x2="-4" y2="-66" stroke="#9fe" stroke-width="3"/><line x1="4" y1="-66" x2="11" y2="-66" stroke="#9fe" stroke-width="3"/>`:`<circle cx="-7" cy="-66" r="4" fill="#6fe3cf"/><circle cx="7" cy="-66" r="4" fill="#6fe3cf"/>`;
  let p="";
  switch(b.prop){
    case"headset":p=`<path d="M-21 -66 Q-21 -92 0 -92 Q21 -92 21 -66" fill="none" stroke="#2b2f35" stroke-width="5"/><rect x="-26" y="-72" width="9" height="14" rx="3" fill="#2b2f35"/><rect x="17" y="-72" width="9" height="14" rx="3" fill="#2b2f35"/><path d="M-22 -60 Q-20 -50 -8 -52" fill="none" stroke="#2b2f35" stroke-width="3"/>`;break;
    case"phone":p=`<rect x="24" y="-52" width="12" height="22" rx="3" fill="#2b2f35"/><rect x="26" y="-49" width="8" height="12" fill="#9fd5ff"/>`;break;
    case"letter":p=`<rect x="20" y="-44" width="26" height="18" fill="#fff" stroke="#333" stroke-width="1.5"/><path d="M20 -44 L33 -34 L46 -44" fill="none" stroke="#333" stroke-width="1.5"/>`;break;
    case"glass":p=`<circle cx="36" cy="-50" r="10" fill="#d5eef8" stroke="#2b2f35" stroke-width="4"/><line x1="29" y1="-43" x2="22" y2="-34" stroke="#2b2f35" stroke-width="5"/>`;break;
    case"clip":p=`<rect x="22" y="-52" width="20" height="26" rx="2" fill="#c49a6c"/><rect x="25" y="-48" width="14" height="19" fill="#fff"/><rect x="28" y="-55" width="8" height="5" fill="#555"/>`;break;
    case"sign":p=`<rect x="26" y="-62" width="4" height="34" fill="#5a3b26"/><rect x="22" y="-70" width="30" height="16" fill="#fff" stroke="#c0392b" stroke-width="2"/>`;break;
    case"cam":p=`<rect x="20" y="-54" width="28" height="20" rx="3" fill="#2b2f35"/><circle cx="34" cy="-44" r="6" fill="#9fd5ff"/><rect x="26" y="-59" width="10" height="5" fill="#2b2f35"/>`;break;
  }
  const glow=st==="work"?`<ellipse cx="0" cy="2" rx="40" ry="9" fill="#6fe3cf" opacity=".55"/>`:st==="wait"?`<ellipse cx="0" cy="2" rx="40" ry="9" fill="#ff7a59" opacity=".6"/>`:`<ellipse cx="0" cy="2" rx="28" ry="6" fill="#000" opacity=".25"/>`;
  return glow+`<g class="${st==="work"?"bob":st==="wait"?"bob2":""}"><rect x="-4" y="-98" width="4" height="12" fill="${d}"/><circle cx="-2" cy="-100" r="5" fill="${sl?"#888":"#ffd257"}"/><rect x="-20" y="-88" width="40" height="34" rx="9" fill="${c}"/><rect x="-14" y="-78" width="28" height="17" rx="5" fill="#0b2222"/>${eyes}<rect x="-18" y="-52" width="36" height="34" rx="7" fill="${c}"/><rect x="-10" y="-44" width="20" height="10" rx="3" fill="${d}"/><rect x="-26" y="-48" width="8" height="22" rx="4" fill="${d}"/><rect x="18" y="-48" width="8" height="22" rx="4" fill="${d}"/><rect x="-13" y="-18" width="9" height="18" fill="${d}"/><rect x="4" y="-18" width="9" height="18" fill="${d}"/>${p}</g>`
  +(sl?`<text class="zz" x="18" y="-100" font-family="'Pixelify Sans',monospace" font-weight="700" font-size="24" fill="#cfe">z</text><text class="zz" style="animation-delay:1s" x="30" y="-118" font-family="'Pixelify Sans',monospace" font-weight="700" font-size="18" fill="#cfe">z</text>`:"")
  +(st==="work"?`<g>${[0,1,2].map(i=>`<circle class="spark" style="animation-delay:${i*.45}s" cx="${-24+i*24}" cy="-112" r="6" fill="#fff" stroke="#6fe3cf" stroke-width="3"/>`).join("")}</g>`:"");
}
function label(x,b,s){
  const st=s[0],bg=st==="work"?"#6fe3cf":st==="wait"?"#ff7a59":"#0b2222",fg=st==="work"||st==="wait"?"#082020":"#fff",sub=st==="work"||st==="wait"?"#0b3a33":st==="sleep"?"#7f9e98":"#a9cbc4";
  const w=Math.min(204,Math.max(b.name.length*15,s[1].length*11.2)+28);
  return`<g><rect x="${x-w/2}" y="12" width="${w}" height="72" rx="14" fill="${bg}" opacity=".95"/><polygon points="${x-9},84 ${x+9},84 ${x},95" fill="${bg}" opacity=".95"/><text x="${x}" y="44" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="800" font-size="27" fill="${fg}">${esc(b.name)}</text><text x="${x}" y="72" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="600" font-size="20" fill="${sub}">${esc(s[1])}</text></g>`;
}
function hq(night){
  let g=bld(HQX0,HQW,150,"#f7f9f8","#cdd8d5","#2f8a78","#206454",night);
  g+=`<rect x="${HQX0+HQW/2-74}" y="${GB-150-50}" width="148" height="30" rx="7" fill="#0b2222"/><text x="${HQX0+HQW/2}" y="${GB-150-28}" text-anchor="middle" font-family="'Pixelify Sans',monospace" font-weight="700" font-size="19" fill="#6fe3cf">PROSPECT HQ</text>`;
  g+=`<rect x="${HQX0+HQW/2-4}" y="${GB-150-84}" width="4" height="34" fill="#5c6670"/><polygon points="${HQX0+HQW/2},${GB-150-84} ${HQX0+HQW/2+30},${GB-150-76} ${HQX0+HQW/2},${GB-150-68}" fill="#ff7a59"/>`;
  return g;
}
function garage(night,parked){
  const x=GX,w=GW,h=110,y=GB-h,d0=x+18,d1=x+w-18,dt=y+26;
  let g=bld(x,w,h,"#f7f9f8","#cdd8d5","#2f8a78","#206454",night,{nodoor:1,nowin:1});
  g+=`<rect x="${d0}" y="${dt}" width="${d1-d0}" height="${GB-dt}" fill="${night?"#0d1416":"#1f282b"}"/>`;
  if(parked)g+=carFront((d0+d1)/2);
  else g+=`<rect x="${d0}" y="${dt}" width="${d1-d0}" height="${GB-dt}" fill="#9fb0b4"/>`+[0,1,2,3,4].map(i=>`<rect x="${d0}" y="${dt+8+i*15}" width="${d1-d0}" height="3" fill="#7f9196"/>`).join("");
  g+=`<rect x="${d0-5}" y="${dt-5}" width="${d1-d0+10}" height="5" fill="#d9e2df"/>`;
  return g;
}
function carFront(c){const b=GB,s=.78;
  return`<g transform="translate(${c} ${b}) scale(${s}) translate(${-c} ${-b})"><ellipse cx="${c}" cy="${b+2}" rx="80" ry="6" fill="#000" opacity=".35"/>
<rect x="${c-66}" y="${b-16}" width="22" height="18" rx="4" fill="#16181a"/><rect x="${c+44}" y="${b-16}" width="22" height="18" rx="4" fill="#16181a"/>
<path d="M${c-52} ${b-58} L${c-44} ${b-96} Q${c-42} ${b-100} ${c-36} ${b-100} H${c+36} Q${c+42} ${b-100} ${c+44} ${b-96} L${c+52} ${b-58} Z" fill="#eef2f5"/>
<path d="M${c-44} ${b-60} L${c-37} ${b-92} H${c+37} L${c+44} ${b-60} Z" fill="#253848"/>
<rect x="${c-70}" y="${b-62}" width="140" height="50" rx="10" fill="#f6f8fa" stroke="#c4cdd5" stroke-width="2"/>
<path d="M${c-62} ${b-52} H${c-36} L${c-40} ${b-42} H${c-62} Z" fill="#ffe9a8"/><path d="M${c+62} ${b-52} H${c+36} L${c+40} ${b-42} H${c+62} Z" fill="#ffe9a8"/>
<rect x="${c-30}" y="${b-52}" width="60" height="14" rx="5" fill="#2b3036"/>
<rect x="${c-70}" y="${b-30}" width="140" height="14" rx="5" fill="#3a4148"/><rect x="${c-22}" y="${b-31}" width="44" height="15" rx="2" fill="#fff" stroke="#16303a" stroke-width="1.5"/><text x="${c}" y="${b-19}" text-anchor="middle" font-family="'Pixelify Sans',monospace" font-weight="700" font-size="12" fill="#16303a">W64</text></g>`}
const CAR=`<g id="car" style="display:none"><g id="carIn"><ellipse cx="4" cy="537" rx="122" ry="11" fill="#000" opacity=".32"/>
<polygon points="-58,404 60,404 74,392 -44,392" fill="#dfe6ec"/><rect x="-50" y="396" width="106" height="6" rx="3" fill="#3a4148"/>
<path d="M-110 514 L-110 470 Q-108 457 -95 454 L-76 452 L-58 404 L60 404 Q68 404 74 412 L95 452 Q108 456 110 470 L110 514 Z" fill="#f6f8fa" stroke="#bcc6cf" stroke-width="2"/>
<rect x="-110" y="492" width="220" height="22" fill="#dde3e9"/>
<path d="M-68 448 L-53 412 L-7 412 L-7 448 Z M2 448 L2 412 L52 412 Q58 412 62 418 L81 448 Z" fill="#253848"/>
<text x="28" y="488" text-anchor="middle" font-family="'Pixelify Sans',monospace" font-size="15" fill="#8a96a0">W64</text>
<polygon points="96,460 112,462 112,474 94,470" fill="#ffe9a8"/><rect x="-112" y="458" width="7" height="16" fill="#e04a3a"/>
<path d="M-98 514 A32 32 0 0 1 -34 514 Z M34 514 A32 32 0 0 1 98 514 Z" fill="#2b3036"/>
<circle cx="-66" cy="514" r="24" fill="#191b1d"/><circle cx="-66" cy="514" r="11" fill="#a3acb4"/>
<circle cx="66" cy="514" r="24" fill="#191b1d"/><circle cx="66" cy="514" r="11" fill="#a3acb4"/></g></g>`;

let sceneKey="";
function drawScene(n){
  const m=minsOf(n),sk=sky(m/60),night=sk[2],snow=WX&&WX.snowNow,S=botStates(n),st=state(m);
  const parked=!(st.k==="drive"||st.k==="clean"||st.k==="wait"&&st.j||st.k==="back");
  const k=sk[0]+todayKey+(snow?1:0)+JSON.stringify(S)+parked+Math.floor(m/5);
  if(k===sceneKey)return;sceneKey=k;
  const sunX=160+(m/60-6)/11*1680,sunY=120+Math.abs(m/60-12)*14;
  let g=`<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sk[0]}"/><stop offset="1" stop-color="${sk[1]}"/></linearGradient><linearGradient id="rd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4c565b"/><stop offset="1" stop-color="#30383c"/></linearGradient></defs><rect x="-200" y="-50" width="2400" height="500" fill="url(#sk)"/>`;
  if(night){for(let i=0;i<46;i++)g+=`<circle cx="${(i*397)%2100-50}" cy="${100+(i*131)%140}" r="${1+i%3*.6}" fill="#fff" opacity=".7"/>`;g+=`<circle cx="1760" cy="150" r="28" fill="#f4f1d8"/><circle cx="1774" cy="142" r="25" fill="${sk[0]}"/>`}
  else g+=`<circle cx="${sunX}" cy="${sunY}" r="34" fill="#ffd257"/><circle cx="${sunX}" cy="${sunY}" r="50" fill="#ffd257" opacity=".2"/>`;
  g+=`<path d="M-200 250 Q100 200 300 236 T700 240 Q1000 196 1300 236 T1800 232 T2200 236 V340 H-200Z" fill="${night?"#163a39":"#86c9a1"}" opacity=".7"/>`;
  g+=`<path d="M-200 300 Q200 276 600 296 T1400 290 T2200 296 V340 H-200Z" fill="${snow?"#e9f1f4":night?"#1c4a40":"#63b383"}"/>`;
  g+=`<rect x="-200" y="${GB}" width="2400" height="16" fill="${night?"#6c7a7e":"#c9d1d3"}"/><rect x="-200" y="${GB+16}" width="2400" height="80" fill="url(#rd)"/><rect x="-200" y="${GB+16}" width="2400" height="4" fill="#252c30"/>`;
  for(let x=-180;x<2200;x+=90)g+=`<rect x="${x}" y="${GB+52}" width="46" height="5" rx="2" fill="#efe7c4" opacity=".7"/>`;
  [12,448,1950,1990].forEach((x,i)=>g+=tree(x,.62+(i%2)*.25,night));
  g+=garage(night,parked)+hq(night);
  if(!parked&&st.j)g+=`<g><rect x="${GX+4}" y="${GB-196}" width="${GW-8}" height="56" rx="10" fill="#ffd257"/><polygon points="${GX+GW/2-8},${GB-140} ${GX+GW/2+8},${GB-140} ${GX+GW/2},${GB-131}" fill="#ffd257"/><text x="${GX+GW/2}" y="${GB-173}" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="800" font-size="19" fill="#2a1d00">W64 is out</text><text x="${GX+GW/2}" y="${GB-150}" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="600" font-size="17" fill="#5a4300">${esc(st.j.town.length>14?st.j.town.slice(0,13)+'…':st.j.town)}</text></g>`;
  BOTS.forEach((b,i)=>{const x=SLOT0+i*SLOTW,h=HEIGHTS[i],s=S[b.id][0];
    g+=bld(x,BW,h,b.wall,shade(b.wall),b.roof,b.dark,night&&s!=="sleep"||s==="work",{flat:b.id==="recap"});
    g+=extra(b,x,BW,h,s,night);});
  BOTS.forEach((b,i)=>{const x=SLOT0+i*SLOTW,s=S[b.id];g+=`<g transform="translate(${x+BW/2+(b.id==="ross"?-34:0)} ${GB+12})">${botSprite(b,s[0])}</g>`;g+=label(x+BW/2,b,s)});
  g+=CAR;
  if(snow){for(let i=0;i<60;i++)g+=`<circle class="sn" style="animation-delay:-${(i*.37)%6}s" cx="${(i*173)%2100-50}" cy="-20" r="${2+i%3}" fill="#fff" opacity=".85"/>`}
  $("town").innerHTML=g;
}
function shade(hex){const n=parseInt(hex.slice(1),16),f=.82;return"#"+[n>>16,(n>>8)&255,n&255].map(v=>pad2(Math.round(v*f).toString(16))).join("")}
const pad2=s=>s.length<2?"0"+s:s;

/* ---------- live tick ---------- */
let lastActive=-1;
function tick(){
  const n=now();
  if(key(n)!==todayKey){buildRoute(n);sceneKey="";renderAll()}
  drawScene(n);
  const m=minsOf(n),st=state(m),f=Math.max(0,Math.min(1,(m-st.a)/((st.b-st.a)||1)));
  const car=$("car");
  if(car){const s=.5,y=GB+64-538*s;let x=null,flip=false;
    if(st.k==="drive"){x=GX+GW/2+f*2100}            /* pulls out and heads off to the client */
    else if(st.k==="back"){x=2200-f*(2200-GX-GW/2);flip=true}
    if(x===null||x>2150)car.style.display="none";
    else{car.style.display="";car.setAttribute("transform","translate("+x.toFixed(1)+" "+y.toFixed(1)+") scale("+s+")");$("carIn").setAttribute("transform",flip?"scale(-1 1)":"")}}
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
  $("time").textContent=(n.getHours()%12||12)+":"+pad(n.getMinutes());
  $("date").innerHTML=esc(LDAYS[n.getDay()])+"<small>"+esc(MONTHS[n.getMonth()]+" "+n.getDate()+(DEMO?" · demo":""))+"</small>";
  const mk=Math.floor(m);if(mk!==lastActive){lastActive=mk;if(tab==="today")renderView();renderCrew(n)}
}
function nextLine(n){const k=key(n);const nx=DATA.jobs.filter(j=>j.d>k).sort((a,b)=>(a.d+a.s<b.d+b.s?-1:1))[0];if(!nx)return"Nothing booked yet";const p=nx.d.split("-");const d=new Date(+p[0],+p[1]-1,+p[2]);return"Next: "+DAYS[d.getDay()]+" "+(d.getMonth()+1)+"/"+d.getDate()+" "+t12(hm(nx.s))+" · "+first(nx.who)}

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
  if(!today.length){const k=key(n),up=DATA.jobs.filter(j=>j.d>k).sort((a,b)=>(a.d+a.s<b.d+b.s?-1:1)).slice(0,3);return`<div class="empty">No cleanings today. W64 stays in the garage.</div>`+(up.length?`<div class="sub">Coming up</div><div class="tl">`+up.map(j=>{const p=j.d.split("-"),d=new Date(+p[0],+p[1]-1,+p[2]);return`<div class="tj"><span class="t">${DAYS[d.getDay()]} ${d.getDate()}</span><span class="w">${esc(j.who)}</span><span class="s">${t12(hm(j.s))}</span><span class="m">${esc(j.town)} · until ${t12(hm(j.e))} · ${money(j.price)}</span></div>`}).join("")+`</div>`:"")}
  return`<div class="tl${today.length>3?" many":""}">`+today.map(j=>{const s=jobStatus(j,m),p=s[0]==="now"?Math.round((m-j.sm)/(j.em-j.sm)*100):s[0]==="done"?100:0;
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
  /* next few bot runs, one per bot, soonest first */
  const R=[["Email lead check",nextHourly(n,30,7,21)],["Ava follow-up",nextHourly(n,0,8,21)],["Monday recap call",nextWeekly(n,1,15,15)],["Realtor emails",nextWeekly(n,2,16,13)],["Reel / post",nextPost(n)]].filter(r=>r[1]).sort((a,b)=>a[1]-b[1]).slice(0,3);
  const S=botStates(n),busy=BOTS.filter(b=>S[b.id][0]==="work"||S[b.id][0]==="wait");
  $("crew").innerHTML=R.map(r=>`<div class="ag"><i class="on"></i><div><b>${esc(dayLabel(n,r[1])==="Today"?tShort(r[1]):dayLabel(n,r[1])+" "+tShort(r[1]))}</b><br><span>${esc(r[0])}</span></div></div>`).join("");
  $("crewTitle").textContent=busy.length?busy.map(b=>b.name+": "+S[b.id][1]).join(" · "):"Bots: next up";
}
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

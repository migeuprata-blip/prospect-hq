/* Prospect Cleaning HQ: everything company-specific. Engine = app.js (shared with Prospect Painting HQ).
   Schedules per Maple's display spec 2026-12-16. All times America/New_York.
   ZenMaid sync is plumbing (hourly): only the "ZenMaid synced" stamp top-right, not a bot. */
window.HQ=function(h){
  const {nextDaily,nextEvery,inWin,everyActive,dow,everyOther}=h;
  const designerDay=everyOther("2026-12-16",["2027-01-03","2027-01-07"]);
  return {
    brand:"Prospect Cleaning HQ",
    store:"pcs",
    car:"W64",
    showReviews:true,
    avaJob:"Press 1 · cleaning calls",
    avaText:"Answering cleaning calls 24/7",
    words:{one:"cleaning",plural:"cleanings",now:"Cleaning now",out:"Out cleaning",noneToday:"No cleanings today. W64 stays parked.",noneDay:"No cleanings",synced:"ZenMaid synced"},
    alertKind:{b1:"lead",b2:"post",b6:"review"},
    runs:[
      {bot:"b1",name:"Lead Alert",job:"Checks new leads",next:n=>nextEvery(n,15,8,21),act:n=>everyActive(n,15,8,21,2),doing:"Checking new leads…"},
      {bot:"b2",name:"Designer",job:"Reel/post draft",next:n=>nextDaily(n,6,30,designerDay),act:n=>inWin(n,6,30,20,designerDay),doing:"Designing today's post…"},
      {bot:"b3",name:"Partner Outreach",job:"Weekly partner drafts",next:n=>nextDaily(n,16,0,dow([2])),act:n=>inWin(n,16,0,20,dow([2])),doing:"Writing partner drafts…"},
      {bot:"b4",name:"Quote Follow-Ups",job:"Chases old quotes",next:n=>nextDaily(n,9,0),act:n=>inWin(n,9,0,10),doing:"Checking old quotes…"},
      {bot:"b5",name:"Review Seeker",job:"Asks for reviews",next:n=>nextDaily(n,10,0,dow([2,6])),act:n=>inWin(n,10,0,15,dow([2,6])),doing:"Drafting review asks…"},
      {bot:"b6",name:"Google Page Tracker",job:"Posts + review watch",next:n=>{const a=nextDaily(n,10,0,dow([2,5])),b=nextEvery(n,60,8,21,50);return a&&b?(a<b?a:b):a||b},
        act:n=>inWin(n,10,0,15,dow([2,5]))||everyActive(n,60,8,21,2,50),doing:n=>inWin(n,10,0,15,dow([2,5]))?"Drafting Google post…":"Watching for new reviews…"},
      {bot:"b7",name:"Invoice Manager",job:"ZenMaid invoices",next:n=>nextDaily(n,17,15),act:n=>inWin(n,17,15,10),doing:"Checking invoices…"},
      {bot:"maple",name:"Recap",job:"Week's numbers",next:n=>nextDaily(n,15,15,dow([5])),act:n=>inWin(n,15,15,15,dow([5])),doing:"Writing weekly recap…"}
    ],
    cast:[
      {id:"miguel",name:"Miguel",kind:"human",col:"#0b3b5c",dark:"#062338",acc:"#ffd257",skin:"#c98d5f",hair:"#22160e"},
      {id:"maple",name:"Maple",kind:"bot",col:"#d9472b",dark:"#8f2814",acc:"#ffb347"},
      {id:"claude",name:"Claude",kind:"bot",col:"#d97757",dark:"#94452b",acc:"#ffe0c2"},
      {id:"ava",name:"Ava",kind:"bot",col:"#ff6fa8",dark:"#b8306d",acc:"#ffe3ee"},
      {id:"b1",name:"Lead Alert",short:"Leads",kind:"bot",col:"#f5a524",dark:"#a8690a",acc:"#fff1c9"},
      {id:"b2",name:"Designer",kind:"bot",col:"#ff6b57",dark:"#b33a28",acc:"#ffe1db"},
      {id:"b3",name:"Partner Outreach",short:"Outreach",kind:"bot",col:"#e8c13f",dark:"#9c7e12",acc:"#fff6d6"},
      {id:"b4",name:"Quote Follow-Ups",short:"Follow-Ups",kind:"bot",col:"#3fc6b0",dark:"#1d7c6d",acc:"#d9f5ef"},
      {id:"b5",name:"Review Seeker",short:"Reviews",kind:"bot",col:"#a77bff",dark:"#6440c4",acc:"#ece3ff"},
      {id:"b6",name:"Google Page Tracker",short:"Google",kind:"bot",col:"#4285f4",dark:"#1f56b3",acc:"#dbe7fd"},
      {id:"b7",name:"Invoice Manager",short:"Invoices",kind:"bot",style:"inv",col:"#5fb86a",dark:"#2f7a3a",acc:"#e2f6e4"}
    ],
    rooms:[
      {id:"corner",x0:0,x1:6,y0:0,y1:4.2,who:"miguel",label:"Miguel"},{id:"hq",x0:6,x1:10.5,y0:0,y1:4.2,who:"maple",label:"HQ · Maple"},
      {id:"workshop",x0:10.5,x1:15,y0:0,y1:4.2,who:"claude",label:"Workshop"},{id:"call",x0:15,x1:19.5,y0:0,y1:4.2,who:"ava",label:"Call center"},
      {id:"studio",x0:19.5,x1:24,y0:0,y1:4.2,who:"b2",label:"Studio"},{id:"garage",x0:24,x1:30,y0:0,y1:4.2,label:"W64 parking"},
      {id:"r1",x0:0,x1:3.5,y0:5.4,y1:10,who:"b1",label:"Lead Alert"},{id:"r3",x0:3.5,x1:7,y0:5.4,y1:10,who:"b3",label:"Outreach"},
      {id:"r4",x0:7,x1:10.5,y0:5.4,y1:10,who:"b4",label:"Follow-Ups"},{id:"r5",x0:10.5,x1:14,y0:5.4,y1:10,who:"b5",label:"Reviews"},
      {id:"r6",x0:14,x1:17.5,y0:5.4,y1:10,who:"b6",label:"Google"},{id:"r7",x0:17.5,x1:21,y0:5.4,y1:10,who:"b7",label:"Invoices"},
      {id:"kitchen",x0:21,x1:25.5,y0:5.4,y1:10,label:"Kitchen"},{id:"lounge",x0:25.5,x1:30,y0:5.4,y1:10,label:"Lounge"}
    ],
    spots:{coffee:{x:22.1,y:6.5},printer:{x:24.1,y:6.5},plant:{x:14.4,y:4.8},water:{x:9.9,y:4.5},mdoor:{x:4.5,y:4.5},sofa:{x:27.2,y:7.6},tree:{x:26.3,y:6.6}},
    plants:[[.6,1.5],[10.1,1.5],[14.6,1.5],[3.2,6.4],[20.7,6.4],[14.4,4.5],[29.5,9.4]]
  };
};

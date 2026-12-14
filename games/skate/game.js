"use strict";
(() => {
  const {rect:r,line:l,disk,layer,blit,text,spark}=Pixels;
  const dark="#17132d",cream="#fff4d8",yellow="#ffdc50",pink="#ff5480",mint="#6df5cf";
  const $=id=>document.getElementById(id);
  const logo=layer(374,130,()=>{
    const letters=[
      ["00111111110","01111111111","11111111111","11110000111","11110000000","11111111100","01111111110","00111111111","00000001111","11100001111","11111111111","11111111110","01111111100"],
      ["11110001111","11110011111","11110111110","11111111100","11111111000","11111110000","11111111000","11111111100","11111011110","11110011110","11110001111","11110001111","11110001111"],
      ["00011111000","00111111100","01111111110","01111011110","11110001111","11110001111","11110001111","11111111111","11111111111","11111111111","11110001111","11110001111","11110001111"],
      ["111111111111","111111111111","111111111111","000011110000","000011110000","000011110000","000011110000","000011110000","000011110000","000011110000","000011110000","000011110000","000011110000","000011110000"],
      ["11111111111","11111111111","11111111111","11110000000","11110000000","11111111100","11111111100","11111111100","11110000000","11110000000","11111111111","11111111111","11111111111"]
    ];
    const blocks=[];
    let offset=0;
    for(const letter of letters) {
      letter.forEach((row,j)=>[...row].forEach((on,i)=>{
        if(on==="1")blocks.push([offset+5*i,j*5]);
      }));
      offset+=letter[0].length*5+5;
    }
    function stamp(size,dy,dx,col){
      for(const [a,b] of blocks) {
        const x=45+a-2*Math.floor(b/8)+dx,y=31+b-Math.round(a/15)+dy;
        r(x-size,y-size,5+2*size,5+2*size,typeof col==="function"?col(a,b):col);
      }
    }
    for(const [x,y,w] of [[11,49,82],[22,40,52],[0,71,55],[14,81,75],[24,95,85],[269,28,90],[308,41,61],[286,59,61]]){
      r(x,y,w,5,dark);r(x+6,y-2,w-12,2,"#f85555");
    }
    stamp(6,15,-5,dark);stamp(6,10,-3,dark);stamp(6,5,-1,dark);stamp(5,0,0,dark);
    stamp(1,12,-4,"#be2853");stamp(1,9,-3,"#ff4c3b");stamp(1,5,-1,"#ff9b38");
    stamp(0,0,0,(_,b)=>b===60?"#ffcd72":b>=45?"#ffe09b":b>=30?"#ffedbe":"#fff8df");
    for(let i=0;i<277;i+=3) {
      const h=Math.round(Math.sin(Math.PI*i/277)*4);
      const y=114-Math.round(i*.109);
      r(27+i,y,3,h+2,dark);r(27+i,y-1,3,h,"#ff5448");
    }
  });
  const pad=n=>String(n).padStart(6,"0");
  let state="start",beforeHelp="start",now=0,crash=0,record=0,newRecord=false;
  let startArea=0;
  try {startArea=Math.max(0,Number(SkatePlatform.storage.getItem("skate.start"))|0)%Skate.places.length;}catch{}
  const profile=Shop.profile;
  let storage;
  try{storage=SkatePlatform.storage;}catch{}
  const prefs=Settings.create(storage);
  Sound.levels(prefs.values.music,prefs.values.effects);
  let last=performance.now(),acc=0,game=new Skate.Game(Math.random,event,startArea);
  const recordKey="skate.v4.record";
  let manualHeld=false,shiftHeld=false;
  let slow=0,popup=null,particles=[],shake=0,sparks=0,classic=0,version2=0,version3=0,previous=null,bank=null;
  try{
    record=Number(SkatePlatform.storage.getItem(recordKey))||0;
    version3=Number(SkatePlatform.storage.getItem("skate.v3.record"))||0;
    version2=Number(SkatePlatform.storage.getItem("skate.v2.record"))||0;
    classic=Number(SkatePlatform.storage.getItem("skate.record"))||0;
  }catch{}
  function best(g){
    if(g.mode==="daily")return profile.results.days[g.day]?.best||0;
    return g.mode==="endless"?record:profile.results[g.mode]?.best||0;
  }
  function save(){
    if(!game.started||game.recorded||game.practice)return;
    if(!game.finished&&game.mode!=="endless"){profile.save();return;}
    newRecord=game.score>best(game);
    game.medalBonus=profile.finish(game);
    game.earned+=game.medalBonus;
    if(newRecord&&!game.course){
      game.reward(50);
      if(game.mode==="endless"){
        record=game.score;
        try{SkatePlatform.storage.setItem(recordKey,record);}catch{}
      }
    }
  }
  function burst(count,type,g=game) {
    const fx=Gear.resolve(Collection.items,profile.current()),key=type==="spark"?"sparks":"dust";
    if(fx.item(key).name==="Off")return;
    const pose=g.grindPose;
    for(let i=0;i<count;i++){
      const spark=type==="spark";
      const truck=pose.lean<0?-14:Math.min(16,pose.tilt*50);
      const dx=spark?(truck||((i%2?1:-1)*10*Math.cos(pose.turn)))+Math.random()*4-2:(Math.random()-.5)*32;
      const slope=g.rail?g.rail.drop/g.rail.w:0;
      particles.push({x:g.x+dx,y:g.y+dx*slope-1,
        vx:spark?-Math.random()*80:(Math.random()-.5)*100,vy:-Math.random()*(spark?95:52),
        variant:fx.item(key).id,life:.1+Math.random()*(spark ? .12 : .22),color:fx.color(key,spark?(i%2?fx.deck.wheel:fx.deck.base):"#ffe0ac"),spark});
    }
  }
  function event(id,value) {
    if(["secured","meter","area","ramp","perfect","crash"].includes(id)){
      if(!game.practice)game.earned+=profile.record(id,value);
      if(["meter","area","secured"].includes(id))return;
    }
    if(id==="finish"){
      popup=bank=null;
      save();Sound.effect("combo");setState("over");return;
    }
    if(id==="overtime")Sound.effect("perfect");
    if(id==="route"){
      Sound.effect("combo");
      popup=null;
    }
    if(id==="coins"&&!game.practice)profile.earn(value);
    Sound.effect(id,game.impact);
    if(id==="flip"||id==="pop")popup={label:value||"Ollie",life:.65};
    if(id==="ramp"||id==="perfect")popup=null;
    if(id==="wall"){burst(8,"dust");popup=null;}
    if(id==="grind"||id==="switch"){
      popup=null;
      burst(7,"spark");
    }
    if(id==="land"||id==="box"){
      burst(Math.round(5+10*game.impact),"dust");
      if(prefs.values.shake&&game.impact>.9)shake=.115;
      popup=null;
    }
    if(id==="bank"){
      const big=value>=750;
      if(big){game.comboFlash=game.t;Sound.effect("combo");}
      if(value>=10000&&prefs.values.slow&&game.mode!=="time")slow=.32;
      bank={value,big,life:big?1:.64};
    }
    if(id==="crash"){
      burst(22,"dust");popup=null;bank=null;
      if(!game.finished)return setState("retry");
      save();setState("over");
    }
  }
  let pauseIndex=0;
  function setState(next) {
    Shop.clear();
    state=next;
    SkatePlatform.change(state,game);
    $("sound").hidden=$("help").hidden=["shop","journal","options","retry"].includes(state);
    $("home").hidden=!["pause","over"].includes(state);
    $("journal").hidden=$("shop").hidden=state!=="over";
    const play=$("play");
    play.hidden=!["pause","over","help"].includes(state);
    play.className=state==="pause"?"resume":"lower";
    Lang.label(play,({over:"Prøv igen",help:"Tilbage",pause:"Fortsæt"})[state]||"Spil");
    $("pause").hidden=state!=="run";
    Lang.label($("help"),state==="help"?"Luk":"Sådan spiller du");
    if(state==="start"||state==="options")menu.controls();
    if(state==="over")Shop.button("careerResults",493,81,138,152,"Åbn karriere",()=>{setState("start");menu.career();});
    if(state==="over"&&game.mode==="daily")Shop.button("resultsCalendar",122,15,125,28,"Kalender",calendar);
    if(state==="pause"){
      pauseIndex=0;
      Shop.button("pauseSettings",122,15,118,28,"Indstillinger",options);
      if(game.practice)Shop.button("pauseTracks",248,15,130,28,"Skift træningsbane",tracks);
    }
    if(state!=="run")game.clearInput();
    else {
      game.manualHeld=manualHeld;game.shift=shiftHeld;
      const down=[...held].map(k=>prefs.action(k));
      if(game.grab&&!down.includes(game.grab.code))game.release(game.grab.code);
      game.wallHeld=down.includes("KeyE");
      const spin=game.spinDir>0?"ArrowRight":"ArrowLeft";
      if(game.spin&&down.includes(spin))game.spinKey=spin;
    }
    previous=null;
    acc=0;
  }
  function clean(){
    newRecord=false;
    popup=bank=null;particles=[];slow=crash=shake=sparks=0;
  }
  function home(){
    if(state==="pause")save();
    game=new Skate.Game(Math.random,event,startArea);
    clean();setState("start");menu.open();
  }
  function options(){
    setState("options");menu.open(true);
  }
  function calendar(){
    setState("start");menu.calendar();
  }
  function tracks(){
    setState("start");menu.configure();
  }
  function journal(initial=0){
    const back=state;
    setState("journal");
    Journal.open(()=>setState(back),initial);
  }
  function shop(owned=false,setup){
    Sound.unlock();
    const back=state;
    setState("shop");
    Shop.open(()=>setState(back),owned,setup);
  }
  function startGame(area,practice,mode="endless"){
    Sound.unlock();
    if(!practice&&mode==="endless"){
      startArea=area;
      try{SkatePlatform.storage.setItem("skate.start",startArea);}catch{}
    }
    game=new Skate.Game(Math.random,event,area,practice,mode);
    game.started=true;
    if(!practice)profile.begin(game);
    clean();Sound.effect("start");setState("run");
  }
  function repeat(){
    if(game.practice)game=game.repeat();
    else game.recover();
    clean();setState("run");
  }
  function activate(){
    if(state==="help")return setState(beforeHelp);
    if(state==="pause")return pause();
    if(state==="over")startGame(game.contract??game.start,null,game.mode);
  }
  function pause(){
    if(state==="run"||state==="retry")setState("pause");
    else if(state==="pause")setState(game.dead?"retry":"run");
  }
  function help(){
    if(state==="help")return setState(beforeHelp);
    beforeHelp=state;setState("help");
  }
  function sound(){
    Sound.toggle();
    Lang.label($("sound"),Sound.muted?"Slå lyd til":"Slå lyd fra");
  }
  const menu=Menu.create(logo,prefs,{
    start:startGame,shop,journal,mute:sound,help,pause:()=>setState("pause"),
    area:()=>startArea,record:()=>pad(record),
    history:()=>[["3.0",version3],["2.0",version2],["1.0",classic]]
      .filter(([,n])=>n).map(([v,n])=>Lang.t("Rekord")+" "+v+"  "+n).join("      ")
  });
  setState("start");
  if(Sound.muted)Lang.label($("sound"),"Slå lyd til");
  for(const [name,fn] of Object.entries({play:activate,help,sound,pause,home,shop,journal})){
    $(name).onclick=()=>{$(name).blur();fn();};
  }
  const held=new Set();
  function updateHeld(){
    manualHeld=[...held].some(code=>prefs.action(code)==="KeyF");
    shiftHeld=[...held].some(code=>prefs.action(code)==="ShiftLeft");
    if(state==="run")game.shift=shiftHeld;
  }
  window.addEventListener("keydown",e=>{
    if(e.target.tagName==="INPUT"||e.ctrlKey||e.altKey||e.metaKey)return;
    const raw=e.code;
    const inMenu=state==="start"||state==="options";
    if(e.target.tagName==="BUTTON"&&(raw==="Space"||raw==="Enter")&&!(inMenu&&menu.capture))return;
    if(inMenu||state==="shop"||state==="journal"){
      if(raw==="Space"||raw==="Enter"||raw.startsWith("Arrow"))e.preventDefault();
      if(!e.repeat)(inMenu?menu:state==="shop"?Shop:Journal).key(inMenu&&!menu.capture&&e.key==="+"?"Equal":raw);
      return;
    }
    const k=prefs.action(raw);
    if(e.repeat){if(k||raw.startsWith("Arrow"))e.preventDefault();return;}
    if(k||raw==="Space"||raw.startsWith("Arrow"))e.preventDefault();
    if(raw==="Escape"){
      if(state==="over")return home();
      if(state==="help")return help();
      return pause();
    }
    if(state==="pause"){
      const actions=game.practice?[pause,options,tracks,home]:[pause,options,home];
      const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}[raw];
      if(step){pauseIndex=(pauseIndex+step+actions.length)%actions.length;return;}
      if(raw==="Enter"||raw==="Space")return actions[pauseIndex]();
    }
    if(state==="over"&&game.mode==="daily"&&raw==="KeyK")return calendar();
    if(state==="over"&&raw==="KeyB")return shop();
    if(state==="over"&&raw==="KeyC")return journal();
    if(state!=="run"&&state!=="retry"&&(raw==="Space"||raw==="Enter"))return activate();
    if(!k)return;
    if(k==="KeyM")return sound();
    if(k==="KeyP")return pause();
    if(k==="KeyH"&&state!=="retry")return help();
    if(state!=="run"&&state!=="retry")return;
    if(k==="KeyR"&&game.practice)return repeat();
    held.add(raw);
    updateHeld();
    if(state==="run")game.press(k);
  });
  window.addEventListener("keyup",e=>{
    held.delete(e.code);
    updateHeld();
    const action=prefs.action(e.code);
    if(action&&state==="run"&&![...held].some(k=>prefs.action(k)===action))game.release(action);
  });
  function blur(){
    held.clear();shiftHeld=game.shift=manualHeld=game.manualHeld=false;
    if(state==="run"||state==="retry")pause();
    if(state==="help"&&beforeHelp==="run")beforeHelp="pause";
    Sound.update(false,game);
  }
  if(profile.tools)profile.tools.register(profile,()=>{
    if(state==="shop")Shop.refresh();
    if(state==="start"){Shop.clear();menu.controls();}
  });
  window.addEventListener("blur",blur);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)blur();});
  window.addEventListener("pagehide",save);
  function plate(x,y,w,h,fill=dark,border="#65517f"){
    r(x+2,y,w-4,h,dark);r(x,y+2,w,h-4,dark);
    r(x+2,y+2,w-4,h-4,border);r(x+3,y+3,w-6,h-6,fill);
  }
  function trophy(x,y) {
    r(x,y+1,19,6,yellow);r(x+2,y+3,15,3,dark);
    r(x+2,y+7,15,2,"#f5a831");
    r(x+4,y,11,8,yellow);r(x+5,y+7,9,3,yellow);r(x+7,y+9,5,2,"#ffb32c");
    r(x+8,y+10,3,4,yellow);r(x+5,y+13,9,2,yellow);r(x+4,y+15,11,2,"#ea8330");
    r(x+5,y+1,2,5,cream);r(x+12,y+1,2,6,"#ffb525");
  }
  function icons(){
    const hov=id=>$(id).matches(":hover")?"#574583":"#292143";
    plate(594,15,28,28,hov("sound"));
    r(600,26,4,7,cream);
    for(let i=0;i<5;i++)r(603+i,26-i,1,7+i*2,cream);
    if(Sound.muted){
      l(611,26,617,32,pink,2);l(617,26,611,32,pink,2);
    }else{
      r(610,27,2,5,cream);r(613,24,2,3,cream);r(615,27,2,5,cream);r(613,32,2,3,cream);
    }
    plate(560,15,28,28,hov("help"));
    text(state==="help"?"X":"?",574,22,cream,2,"center",1);
    if(state==="run"){
      plate(526,15,28,28,hov("pause"));
      r(535,23,4,12,cream);r(542,23,4,12,cream);
    }
  }
  function legend(){
    r(0,324,640,36,"#141127");r(0,324,640,1,"#51406a");r(0,325,640,1,"#241c3d");
    const rail=game.rail||(game.air&&!game.trick&&game.approachingRail());
    const advanced=shiftHeld;
    const selected=game.rail?game.grindCode:game.nextGrind?.code||game.trick?.code;
    const keys=[[prefs.name("Space"),game.ramp?"Pop":rail?"Hop":"Ollie","Space"],
      ...Object.keys(Skate.tricks).map(code=>{
        const grind=rail&&advanced?"Shift"+code:code;
        return [prefs.name(code),(rail?Skate.grinds:advanced?Skate.advanced:Skate.tricks)[grind].name,grind];
      }),
      [prefs.name("KeyF"),game.manual?(game.nose?"Nose manual":"Manual"):shiftHeld?"Nose manual":"Manual","KeyF"]];
    if(keys.reduce((n,[a,b])=>n+Math.max(17,6*a.length+10)+7+b.length*6,0)>617){
      for(const row of keys)row[0]=prefs.name(row[2].replace("ShiftKey","Key"),true);
    }
    if(state==="run"){
      const key=id=>prefs.name(id,true);
      const hints=game.wall?[[key("Space")+"  Hop fra muren",true],[key("KeyE")+"  Slip for at falde",false]]:
        rail?[[key("ShiftLeft")+" + "+Object.keys(Skate.tricks).map(key).join(" ")+"   Flere grinds",advanced]]:
        [...Object.entries(Skate.grabs).map(([id,v])=>[key(id)+" "+v.name,game.grab?.code===id]),
          [key("ArrowLeft")+" "+key("ArrowRight")+"  Rotér",!!game.spin],[key("KeyE")+" Wallride",game.wallHeld]];
      for(const hint of hints)hint[0]=Lang.t(hint[0]);
      const width=hints.reduce((w,[s])=>w+6*s.length+15,0);
      let u=320-width/2;
      r(u-2,302,width+4,17,"#17132df2");
      for(const [s,on] of hints){text(s,u+7,307,on?yellow:mint);u+=6*s.length+15;}
    }
    for(const row of keys)row[1]=Lang.t(row[1]);
    const widths=keys.map(([a,b])=>Math.max(17,6*a.length+10)+7+b.length*6);
    const gap=Math.floor((640-widths.reduce((a,b)=>a+b,0))/7);
    let x=gap;
    keys.forEach(([a,b,k],i)=>{
      const w=Math.max(17,a.length*6+10);
      const active=state==="run"&&(k===selected||
        (k==="Space"&&(game.popReady||game.air&&!game.trick&&!rail))||(k==="KeyF"&&game.manualHeld));
      r(x,335,w,16,active?"#ce7a36":"#8a7fa9");
      r(x,334,w,14,active?(k==="KeyF"?mint:yellow):"#eee4f8");
      text(a,x+w/2,338,dark,1,"center");
      text(b,x+w+7,339,active?yellow:"#eee5ff");
      x+=widths[i]+gap;
    });
  }
  function button(label,y,arrow=true) {
    const hover=$("play").matches(":hover")||state==="pause"&&pauseIndex===0;
    const x=201,w=238;
    r(x+4,y,w-8,39,dark);r(x,y+4,w,31,dark);
    r(x+3,y+4,w-6,29,"#ec762c");r(x+5,y+32,w-10,4,"#ec762c");
    r(x+3,y+5,w-6,25,hover?"#ffed77":yellow);r(x+5,y+3,w-10,3,"#fff69f");
    const start=320-(label.length*13-2+(arrow?22:0))/2;
    if(arrow)for(let i=0;i<=7;i++)r(start+i*1.5,y+9+i,2,15-2*i,dark);
    text(label,arrow?331:320,y+10,dark,2,"center",1);
  }
  function wallet(){
    plate(272,15,102,28,$("journal").matches(":hover")?cream:yellow,"#d98225");
    r(280,21,6,9,"#d34a6c");r(288,21,6,9,"#812a58");
    disk(287,31,7,dark);disk(287,31,5,"#fc9441");spark(287,31,3,cream);
    text("C  Profil",302,26,dark,1,"left",1);
    plate(378,15,70,28,"#292143");
    Shop.coin(392,29);text(profile.coinLabel,441,26,yellow,1,"right",1);
    plate(450,15,104,28,$("shop").matches(":hover")?cream:mint,"#47bdaf");
    // Small storefront with a striped awning.
    r(460,25,15,11,dark);r(462,29,5,5,mint);r(470,29,3,7,mint);
    for(let i=0;i<5;i++)r(460+i*3,22,3,5,i%2?"#45828c":dark);
    text("Skate shop",481,26,dark,1,"left",1);
  }
  function hud(){
    plate(18,15,144,41,"#292143");
    text("Point",27,22,yellow);text(pad(game.score),27,33,cream,game.score>=1e6?1:2,"left",1);
    const mult=game.multiplier;
    const size=mult>=4?3:2;
    text("X"+mult,154,40-Math.round(3.5*size),[cream,cream,mint,yellow,"#ff9742",pink][mult],size,"right",1);
    text(game.practice?"FREE SKATE":"REKORD "+pad(Math.max(game.score,best(game))),65,22,game.practice?mint:"#c6afeb");
    plate(367,15,153,28,"#292143");
    text(game.meters+" M",377,26,cream,1,"left",1);
    text(Math.round(game.speed/24*3.6)+" KM/T",511,26,yellow,1,"right",1);
    plate(277,15,83,28,"#292143");
    if(game.practice)text(prefs.name("KeyR",true)+" Gentag",318,26,mint,1,"center");
    else if(!["time","daily"].includes(game.mode)){Shop.coin(291,29);text("+"+game.earned,350,26,yellow,1,"right",1);}
    if(game.mode==="time"){
      const seconds=Math.ceil(game.remaining-1e-8);
      const color=game.overtime||seconds<=10?pink:seconds<=30?yellow:cream;
      plate(272,6,92,44,dark,color);
      const blink=game.overtime&&Math.floor(now*4)%2;
      text(game.overtime?"OVERTIME":"TIME ATTACK",318,12,blink?cream:color,1,"center",1);
      text(Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0"),318,25,color,2,"center",1);
    }
    if(game.course){
      const section=game.objects.find(o=>o.x+o.w>game.x)?.section??4;
      plate(480,51,142,21,dark,mint);
      text(Career.brands[game.contract].name+"   "+(section+1)+" / 5",551,58,mint,1,"center",1);
    }
    if(game.mode==="daily"){
      plate(275,10,87,36,dark,game.rule.color);
      text("DAILY RUN",318,16,game.rule.color,1,"center",1);
      text((1500-game.meters)+" M IGEN",318,30,cream,1,"center");
      r(0,320,640,4,dark);r(0,320,640*game.meters/1500,4,game.rule.color);
    }
    if(game.mode==="daily"||game.mode==="time"){
      const next=Modes.medals[Modes.rank(game.score)];
      const label=next?(next.score-game.score)+" til "+next.name:"Diamant";
      plate(480,80,142,18,dark,next?.color||mint);
      text(label,551,86,next?.color||mint,1,"center",1);
    }
    if(game.mode==="hard"){
      plate(487,80,135,18,"#711732",pink);text("HARDCORE   X1,5",554,86,cream,1,"center",1);
    }
    const age=(game.t+1e-8)%Skate.AREA_DURATION;
    if(game.practice||!game.course&&age<3.2){
      plate(474,51,148,21,dark);
      text(game.practice?Skate.training[game.practice.track].name:Skate.places[game.district],548,58,mint,1,"center",1);
    }
    if(game.previewStreak){
      plate(169,15,101,28,dark);
      text("STREAK "+game.previewStreak,177,26,mint,1,"left",1);
    }
    if(game.variation||game.routes){
      const extra=[game.variation?"Mix +"+game.variation+"%":"",game.routes?"Rute +"+game.routes*500:""].filter(Boolean).join("   ");
      plate(235,96,170,18,dark);text(extra,320,102,mint,1,"center");
    }
    if(game.combo||game.routes){
      const recent=game.names.slice(-5);
      while(recent.join(" + ").length>47)recent.shift();
      const label=recent.join(" + ");
      const w=Math.max(218,label.length*6+22,154+String(game.atRisk).length*13);
      plate(320-w/2,53,w,41,"#292143","#65bcac");
      text(game.trickCount+(game.trickCount===1?" TRICK":" TRICKS"),320-w/2+10,63,mint,1,"left",1);
      text("PÅ SPIL",329,63,cream,1,"right");
      text(game.atRisk,320+w/2-10,60,yellow,2,"right",1);
      text(label,320,80,cream,1,"center");
    }else if(bank){
      const w=bank.big?154:96;
      const y=bank.big?56:60;
      plate(320-w/2,y,w,bank.big?44:28,"#292143",bank.big?yellow:"#65bcac");
      if(bank.big){
        text("KOMBO",320,y+7,yellow,1,"center",1);
        for(const side of [-1,1])spark(320+side*(55+Math.round(9*(1-bank.life))),y+25,4,cream);
      }
      text("+"+bank.value,320,y+(bank.big?20:7),mint,2,"center",1);
    }
  }
  function panel(){
    r(0,0,640,324,"#140e29aa");
    if(state==="pause"||state==="over"){
      plate(18,15,96,28,$("home").matches(":hover")?"#594676":"#292143");
      text("< MENU",66,26,cream,1,"center",1);
    }
    const paused=state==="pause",title=paused?"Pause":state==="help"?"Styring":game.mode==="time"?"Time Attack":game.mode==="daily"?(game.completed?"I mål!":"Daily Run"):game.course?(game.completed?"I mål!":Career.brands[game.contract].name):game.mode==="hard"?"Hardcore":"Styrt!";
    const y=paused?83:42;
    plate(151,y,338,paused?183:253,"#221b3a","#9471a9");
    const size=title.length>9?3:4;
    text(title,320,y+19,"#a83752",size,"center",2);
    text(title,320,y+16,paused||state==="help"?cream:game.rule.color,size,"center",2);
    if(paused){
      plate(122,15,118,28,Shop.hot("pauseSettings")?"#594676":"#292143");
      text("Indstillinger",181,26,cream,1,"center",1);
      if(game.practice){
        plate(248,15,130,28,Shop.hot("pauseTracks")?"#594676":"#292143");
        text("Skift bane",313,26,mint,1,"center",1);
      }
      if(pauseIndex){
        const [x,w]=pauseIndex===1?[122,118]:game.practice&&pauseIndex===2?[248,130]:[18,96];
        r(x+3,40,w-6,3,yellow);
      }
      text(game.score+" POINT",320,146,cream,2,"center");
      text("Pile   Vælg     Enter   Åbn",320,169,"#ccb9ed",1,"center");
      text("Esc   Fortsæt",320,183,mint,1,"center");
      button("Fortsæt",198);
    }else if(state==="help"){
      const key=k=>prefs.name(k,true);
      const lines=[
        [prefs.name("Space"),"Hop fra gade, boks, mur eller rail"],
        [Object.keys(Skate.tricks).map(key).join(" "),"Flip i luften / skift grind på rail"],
        [prefs.name("ShiftLeft"),"Ekstra flips, grinds og nose manual"],
        [Object.keys(Skate.grabs).map(key).join(" "),"Hold grab. Slip før landing"],
        [key("ArrowLeft")+" / "+key("ArrowRight"),"Tryk for 180. Hold op til 720"],
        ["Hold "+key("KeyE"),"Hop ind på en markeret mur"],
        ["Hold "+key("KeyF"),"Land i manual. Slip for at få point"],
        [key("KeyP")+" / "+key("KeyM"),"Pause / lyd"],
        game.practice?[key("KeyR"),"Gentag sektion"]:["B / C","Shop / profil i menuen"]
      ];
      lines.forEach(([key,desc],i)=>{
        text(key,166,96+i*13,yellow);
        text(desc,245,96+i*13,cream);
      });
      text("Grind starter automatisk på rails.",320,217,mint,1,"center");
      text("Hop i rampens gule felt for Perfect Pop.",320,230,yellow,1,"center");
      button("Tilbage",246,false);
    }else{
      const reason=game.mode==="time"&&game.dead?(game.overtime?"Styrt i overtime":"Tiden er gået efter et styrt"):game.reason;
      text(reason,320,99,cream,1,"center",1);
      const items=[["Point",game.score],["Distance",game.meters+" m"],["Bedste streak",game.longest],["Bedste kombo",game.best],["Længste kombo",game.longestCombo+(game.longestCombo===1?" trick":" tricks")],[game.mode==="daily"?"Dagsrekord":"Rekord",best(game)],["Skate coins","+"+game.earned]];
      if(game.mode==="time")items[1]=["Styrt",game.crashes];
      if(game.mode==="daily"||game.mode==="time"){
        const medal=Modes.medals[Modes.rank(game.score)-1];
        items[4]=["Medalje",medal?Lang.t(medal.name)+(game.medalBonus?"  +"+game.medalBonus+" coins":""):"-"];
      }
      items.forEach(([a,b],i)=>{
        text(a,193,116+i*15,i===6?yellow:"#d4c3f6",1,"left",1);
        text(b,447,116+i*15,i===0||i===6?yellow:cream,1,"right",1);
      });
      if(game.lost)text("-"+game.lost+" I KOMBO",203,226,pink,1,"left");
      if(newRecord)text("Ny rekord!",437,226,mint,1,"right",1);
      const c=profile.career,rank=Career.rank(c.xp);
      plate(493,81,138,152,Shop.hot("careerResults")?"#382a55":dark,mint);
      text("KARRIERE  >",562,93,mint,1,"center",1);
      const award=c.xp-game.xpStart;
      text("+"+award+" XP",562,109,yellow,award<10000?2:1,"center");
      text("LV "+rank.level+"  "+rank.title,562,137,cream,1,"center");
      r(503,151,118,9,"#52426a");r(503,151,118*rank.ratio,9,mint);
      text(rank.next?rank.current+" / "+rank.next+" XP":"MAX LEVEL",562,167,cream,1,"center");
      const brand=Career.brands[c.active],row=c.contracts[c.active],goal=brand?.goals[row.step];
      text(brand?brand.name+"  "+row.step+"/5":"Sponsorer",562,190,brand?.color||yellow,1,"center",1);
      text(!brand?(!profile.sponsorsOpen?"Fra level 6":"Vælg i Karriere"):goal?Math.floor(row.value)+" / "+goal.target:"Klaret",562,207,cream,1,"center");
      button("Prøv igen",246);
    }
  }
  // Interpolate the moving world between the two latest 120 Hz physics steps.
  // Input, collision decisions and score always belong to the live game.
  function view(){
    const g=Object.create(game);
    if(previous&&state==="run"){
      const a=acc/Skate.DT;
      for(const field of ["x","y","camera","vy","t"]){
        g[field]=previous[field]+(game[field]-previous[field])*a;
      }
      if(game.trick)g.trick={...game.trick,time:Math.max(0,game.trick.time-(1-a)*Skate.DT)};
    }
    g.screenX=Skate.riderX(g.speed)-(game.mode==="hard"?20:0)
      -Math.round(15*Skate.smooth((g.floor(g.x)-g.y-75)/70));
    if(prefs.values.shake&&shake>0)g.camera+=Math.round(2*Math.sin(shake*116)*shake/.115);
    return g;
  }
  function render(dt) {
    if(state==="start"||state==="options"){
      menu.draw(now);
      if(state==="start")icons();
      if(state==="start"&&menu.page==="main")notice(dt);
      return;
    }
    const g=view(),x=g.screenX;
    const sc=g.x+136-x;
    const transition=Scenery.draw(g,sc,now);
    if(state==="shop"){Shop.draw(now);return;}
    if(state==="journal"){Journal.draw();return;}
    City.ground(g,transition);
    for(const o of g.objects)if(o.wallZone)City.wall(o.wallZone,g,prefs.name("KeyE",true));
    for(const o of g.objects)City.obstacle(o,g);
    const finishX=g.mode==="daily"?36000:g.finishX;
    if(finishX&&g.x>finishX-700){
      const u=Math.round(x+finishX-g.x),v=289+Math.round(g.floor(finishX)-g.camera);
      r(u-3,v-142,7,143,dark);r(u-1,v-142,2,142,cream);
      for(let j=0;j<4;j++)for(let k=0;k<8;k++)r(u+3+k*8,v-142+j*8,8,8,(k+j)%2?dark:cream);
      plate(u+1,v-110,66,23,dark,g.rule.color);text("MÅL",u+34,v-105,cream,2,"center");
    }
    const shadow=289+Math.round(g.floor(g.x)-g.camera);
    r(x-23,shadow,47,2,"#39203a9f");
    if(g.speed>205&&state==="run"){
      const intensity=Math.min(1.3,(g.speed-205)/105);
      for(let i=0;i<Math.floor(10*intensity);i++){
        const sx=640-(sc*1.6+i*197)%700;
        r(sx,122+(i*47)%144,9+intensity*19,1,"#fff4d85c");
      }
    }
    if((g.rail||g.wall)&&state==="run"){
      sparks+=dt*(g.rail?115+g.speed*.2:45);
      burst(Math.floor(sparks),g.wall?"dust":"spark",g);
      sparks%=1;
    }
    for(const p of particles){
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=245*dt;p.life-=dt;
      const px=x+p.x-g.x,py=289+p.y-g.camera;
      Rider.particle(px,py,p.spark,p.variant,p.color,p.life/.32);
    }
    particles=particles.filter(p=>p.life>0);
    Rider.draw(g,now,game.dead?crash:0,0,0,0,Gear.resolve(Collection.items,profile.current()));
    const release=g.grab&&!g.trick&&g.vy>145&&g.floor(g.x)-g.y<66;
    const aerial=release?Lang.t("Slip "+prefs.name(g.grab.code,true)):g.trick?.name||g.grab?.name;
    const airAction=[g.spin||g.halfTurns?g.spinName:"",aerial].filter(Boolean).join(" + ");
    const action=g.wall?"WALLRIDE":!g.air&&g.hill?.feature==="belt"?"BOOST":airAction?airAction:g.rail?Skate.grinds[g.grindCode].name:g.ramp?(g.boost?"KLAR!":g.popReady?"POP!":"RAMPE"):g.manual?(g.nose?"NOSE MANUAL":"MANUAL"):null;
    if(state==="run"&&(popup||action)){
      const label=Lang.t(action||popup.label);
      const w=label.length*6+12;
      const above=181+Math.round(g.y-g.camera+(action?8:popup.life*19));
      const y=Math.max(60,above);
      const labelX=Math.max(w/2+5,Math.min(x,above<100?165-w/2:x));
      r(labelX-w/2,y,w,15,release?"#84224d":dark);
      text(label,labelX,y+4,release?cream:g.manual||g.rail?mint:yellow,1,"center");
      if(g.trick)r(labelX-w/2,y+14,w*g.trick.time/g.trick.duration,2,mint);
      if(g.spin)r(labelX-w/2,y-2,w*(Math.abs(g.spinAngle)/Math.PI-g.halfTurns),2,yellow);
      if(popup&&(popup.life-=dt)<=0)popup=null;
    }
    if(state==="run"&&g.t-g.perfectAt<.68){
      const popY=134-Math.round((g.t-g.perfectAt)*20);
      r(265,popY,110,18,dark);
      text("PERFECT POP",320,popY+5,yellow,1,"center",1);
      for(const side of [-1,1])spark(320+side*47,popY+8,3,cream);
    }
    if(bank&&(bank.life-=dt)<=0)bank=null;
    shake=Math.max(0,shake-dt);
    if(state==="retry"){
      plate(205,58,230,41,dark);
      text(game.reason,320,66,pink,1,"center",1);
      text(game.mode==="time"?"-3 sek.    "+Math.ceil(game.remaining)+" sek. tilbage":"Prøv igen",320,83,cream,1,"center");
      legend();return;
    }
    if(state==="run")hud();
    else if(state!=="over"||!game.dead||crash>.54)panel();
    if(state==="over"){
      wallet();
      if(game.mode==="daily"){
        plate(122,15,125,28,Shop.hot("resultsCalendar")?"#654678":"#292143","#bf92ed");
        text("K  Kalender",184,26,cream,1,"center",1);
      }
    }
    legend();icons();
    if(state==="over"||state==="run"&&!game.practice)notice(dt);
  }
  function notice(dt){
    if(profile.notices.length){
      const n=profile.notices[0];
      if(!n.age)Sound.effect("purchase");
      n.age=(n.age||0)+dt;
      const title=Lang.t(n.title||(n.medal?"Medalje":"Mål klaret +100"));
      const item=n.medal?.slot?Collection.items[n.medal.slot][n.medal.index].name:null;
      const subtitle=Lang.t(n.label)+(item?" + "+Lang.t(item):"");
      const w=Math.max(138,title.length*7+18,subtitle.length*6+22);
      const x=state==="run"?627-w:state==="start"?450-w/2:320-w/2;
      const y=(state==="run"?(w>144||game.rule.interval||game.mode==="daily"?116:81):state==="start"?268:285)+Math.round(12*(1-Skate.smooth(n.age/.18)));
      plate(x,y,w,35,dark,yellow);
      text(title,x+w/2,y+7,yellow,1,"center",1);
      text(subtitle,x+w/2,y+20,cream,1,"center");
      spark(x+7,y+10,3+Math.round(Math.sin(n.age*9)),mint);
      if(n.age>2.2)profile.notices.shift();
    }
  }
  function frame(time){
    const dt=Math.max(0,Math.min(.08,(time-last)/1000));
    last=time;
    if(state==="run"){
      if(!prefs.values.slow)slow=0;
      const scale=1-.5*Skate.smooth(slow/.32);
      slow=Math.max(0,slow-dt);
      acc+=dt*scale;
      // Fractional browser timestamps can land a few nanoseconds below a full tick.
      while(acc+1e-8>=Skate.DT&&state==="run"){
        const {x,y,camera,vy,t}=game;
        previous={x,y,camera,vy,t};
        acc=Math.max(0,acc-Skate.DT);
        game.step();
      }
    }
    if(state==="over"||state==="retry")crash+=dt;
    if(state==="retry"&&crash>=.72)repeat();
    const tick=state==="pause"||state==="help"?0:dt;
    now+=tick;
    Sound.update(state==="run",game);
    render(tick);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

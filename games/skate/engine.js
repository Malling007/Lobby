"use strict";
const Skate = (() => {
  const modes=typeof module!=="undefined"?require("./modes.js"):Modes;
  const DT = 1/120, HANG = .85, GRAVITY = 8*85/HANG**2, WHEEL = 14;
  const BUFFER = .1, GRACE = .06, EPS = 1e-8;
  const tricks = {
    KeyA: { name: "Kickflip", points: 100, duration: .35 },
    KeyS: { name: "Heelflip", points: 125, duration: .4 },
    KeyD: { name: "Pop Shove-it", points: 150, duration: .3 },
    KeyW: { name: "360 Flip", points: 300, duration: .6 }
  };
  const advanced={
    KeyA:{name:"Double Kickflip",points:350,duration:.65},
    KeyS:{name:"Double Heelflip",points:400,duration:.70},
    KeyD:{name:"360 Shove-it",points:275,duration:.50},
    KeyW:{name:"Laser Flip",points:550,duration:.80}
  };
  const grabs={
    KeyJ:{name:"Indy Grab",hand:-1,reach:2,tilt:-.14},
    KeyK:{name:"Melon Grab",hand:1,reach:-5,tilt:.23},
    KeyL:{name:"Nosegrab",hand:1,reach:24,tilt:-.38},
    KeyI:{name:"Tailgrab",hand:-1,reach:-24,tilt:.38}
  };
  const SPIN_TIME=.24;
  const grinds = {
    KeyA:{name:"50-50",turn:0,tilt:0},
    KeyS:{name:"Boardslide",turn:Math.PI/2,tilt:0},
    KeyD:{name:"Nosegrind",turn:0,tilt:.32},
    KeyW:{name:"5-0 Grind",turn:0,tilt:-.32},
    ShiftKeyA:{name:"Crooked Grind",turn:-.65,tilt:.40,lean:6},
    ShiftKeyS:{name:"Smith Grind",turn:-.42,tilt:.24,lean:-12},
    ShiftKeyD:{name:"Feeble Grind",turn:.58,tilt:.28,lean:-8},
    ShiftKeyW:{name:"Noseblunt Slide",turn:1.08,tilt:.79,lean:9}
  };
  const places=["Downtown","Skatepark","Industrial","Beachfront","Neon City","Tokyo District","Venice Beach","Underground"];
  const AREA_DURATION=45;
  const district=(start,t)=>(start+Math.floor((t+1e-8)/AREA_DURATION))%places.length;
  const POP_WINDOW=.15;
  const clamp = f => Math.max(0,Math.min(1,f));
  const smooth = f => clamp(f)**2*(3-2*clamp(f));
  // World units are pixels at 24 pixels per metre. Half the speed gap closes every 30s.
  const speedAt = t => (46-18*2**(-t/30))/.15;
  const isRail = o => ["rail","longrail","downrail"].includes(o.kind);
  function topAt(o,x,t=0){
    const u=clamp((x-o.x)/o.w);
    return o.base-o.h+o.drop*u-(o.feature==="arch"?13*Math.sin(Math.PI*u):o.feature==="freight"?5*Math.sin(3*t):0);
  }
  function hillAt(o,x){
    const u=clamp((x-o.x)/o.w);
    return o.feature==="bowl"?36*Math.sin(u*Math.PI)**2:o.drop*u;
  }
  function dress(o,feature,pace){
    o.feature=feature;
    if(feature==="quarter"){o.curved=true;o.h=47;o.w=Math.round(pace*.66);}
    if(feature==="big")o.w=Math.round(pace*.98);
    if(feature==="bowl"||feature==="belt"){o.drop=0;o.w=Math.round(pace*(feature==="belt"?1.2:1.75));}
    if(feature==="freight"){o.w=Math.round(pace*.66);o.h=32;}
    if(feature==="taxi"){o.w=Math.round(pace*.44);o.h=35;}
    if(feature==="stop")o.h=46;
  }
  const riderX = speed => Math.round(136-26*smooth((speed-speedAt(0))/120));
  function obstacle(kind,x,base,speed) {
    if(kind==="gap")return {kind,x,base,w:Math.round(speed*.37),h:0,drop:0};
    if(kind==="hill")return {kind,x,base,w:Math.round(speed*1.25),h:0,drop:48};
    if(kind==="barrier")return {kind,x,base,w:42,h:30,drop:0};
    if(kind==="ramp")return {kind,x,base,w:Math.round(speed*.52),h:28,drop:0};
    if(kind==="curb")return {kind,x,base,w:Math.round(speed*.15),h:13,drop:0};
    const stairs = kind==="stairs" || kind==="downrail";
    const w = stairs ? Math.round(speed*.48/6)*6 :
      kind==="longrail" ? Math.round(speed*1.2) : kind==="rail" ? Math.round(speed*.4) :
      kind==="bench" ? 56 : Math.round(speed*.36);
    const h = kind==="bench" ? 30 : kind==="box" ? 23 : kind==="stairs" ? 0 : 25;
    return {kind,x,base,w,h,drop:stairs?48:0};
  }

  // Gaps from the previous obstacle's end, in seconds of travel.
  const sections = {
    skyline: [["box",0],["longrail",.54],["stairs",.12]],
    plaza: [["rail",0],["box",.6],["bench",.30]],
    descent: [["stairs",0],["longrail",1.58]],
    double: [["box",0],["box",.6],["downrail",.54]],
    launch: [["ramp",0],["longrail",.9],["stairs",.12]],
    runway: [["box",0],["ramp",1.48]],
    transfer: [["longrail",0],["longrail",2.05]],
    hurdles: [["ramp",0],["curb",.25],["curb",.25]],
    valley: [["stairs",0],["ramp",1.5],["rail",.92]],
    rooftop: [["ramp",0],["box",.92],["rail",.58],["stairs",.12]]
  };
  // Every district combines two familiar lines with six local ones.
  const localLines=[
    {
      arcade:[["bench",0],["rail",1.58],["box",.6]],
      court:[["box",0],["bench",.3],["barrier",1.56]],
      underpass:[["longrail",0],["stairs",.15]],
      square:[["barrier",0],["box",1.55],["rail",.58]],
      subway:[["downrail",0],["bench",1.35]],
      alley:[["hill",0],["bench",.95],["stairs",1.33]]
    },{
      flyout:[["ramp",0],["gap",.32]],
      snake:[["rail",0],["rail",.58],["longrail",.58]],
      coping:[["box",0],["downrail",.56]],
      pyramid:[["ramp",0],["box",.91],["bench",.30]],
      spine:[["box",0],["gap",.28],["ramp",1.53]],
      dropin:[["hill",0],["ramp",.85],["longrail",.91]]
    },{
      cargo:[["box",0],["longrail",.56],["box",.58]],
      yard:[["barrier",0],["barrier",1.42],["rail",1.55]],
      foundry:[["rail",0],["box",.6],["box",.59]],
      loading:[["box",0],["barrier",.31],["downrail",1.6]],
      furnace:[["ramp",0],["rail",.92],["box",.58]],
      depot:[["hill",0],["box",1.32],["box",.6]]
    },{
      pier:[["gap",0],["longrail",1.48],["bench",.31]],
      surf:[["ramp",0],["longrail",.91],["box",.6]],
      tide:[["bench",0],["ramp",1.47],["gap",.31]],
      breakwater:[["barrier",0],["downrail",1.65],["gap",1.23]],
      marina:[["longrail",0],["gap",.27],["box",1.58]],
      dunes:[["hill",0],["barrier",.77],["ramp",1.52]]
    },{
      towers:[["gap",0],["box",1.51],["gap",.28]],
      skylineRun:[["longrail",0],["downrail",.56]],
      circuit:[["ramp",0],["box",.93],["longrail",.53]],
      overpass:[["barrier",0],["gap",1.27],["rail",1.58]],
      antenna:[["rail",0],["longrail",.54],["stairs",.12]],
      express:[["hill",0],["gap",.92],["downrail",1.6]]
    }
  ];
  // Features share the same collision families as the original street obstacles.
  const extensions=[
    {
      rush:[["box",0,"taxi"],["rail",.61],["stairs",.15]],
      station:[["box",0,"stop"],["longrail",.57,"arch"]],
      boulevard:[["longrail",0,"arch"],["box",.61,"taxi"]],
      nightBus:[["box",0,"taxi"],["box",.62,"stop"],["rail",.57],["downrail",.55]]
    },{
      snakepit:[["hill",0,"bowl"],["longrail",1.24,"arch"]],
      vert:[["ramp",0,"quarter"],["gap",.21,"big"]],
      session:[["hill",0,"bowl"],["ramp",.42,"quarter"]],
      spineRun:[["ramp",0,"quarter"],["gap",.23,"big"],["ramp",1.16,"quarter"],["gap",.18,"big"]]
    },{
      belt:[["hill",0,"belt"],["box",1.26,"freight"]],
      freight:[["box",0,"freight"],["longrail",.6,"arch"]],
      loadingBay:[["box",0,"freight"],["box",.58],["stairs",.14]],
      expressLine:[["hill",0,"belt"],["box",1.23,"freight"],["longrail",.61],["box",.6,"freight"]]
    },{
      boardwalk:[["longrail",0,"arch"],["bench",.33]],
      breakers:[["ramp",0,"quarter"],["gap",.25,"big"]],
      sandbar:[["hill",0,"bowl"],["box",1.18],["longrail",.58]],
      seabreeze:[["ramp",0,"quarter"],["gap",.2,"big"],["longrail",1.46,"arch"],["stairs",.12]]
    },{
      skyway:[["longrail",0,"arch"],["longrail",.59,"arch"]],
      metro:[["hill",0,"belt"],["ramp",.63]],
      laser:[["ramp",0,"quarter"],["gap",.19,"big"]],
      nightShift:[["box",0,"stop"],["rail",.54],["longrail",.62,"arch"],["downrail",.61]]
    },{
      sakura:[["rail",0],["box",.58],["rail",.62]],
      shibuya:[["box",0,"taxi"],["box",.61],["rail",.59]],
      lanterns:[["longrail",0,"arch"],["rail",.61],["box",.56]],
      crossing:[["bench",0],["box",1.44,"taxi"]],
      trainYard:[["box",0,"freight"],["downrail",.63]],
      blossom:[["ramp",0],["rail",.93],["downrail",.62]],
      tower:[["box",0,"stop"],["box",.54],["stairs",.15]],
      shrine:[["stairs",0],["rail",1.59],["longrail",.6]],
      alleyPop:[["ramp",0,"quarter"],["gap",.22,"big"]],
      bamboo:[["hill",0,"bowl"],["downrail",1.48]],
      arc:[["rail",0],["longrail",.54,"arch"]],
      bullet:[["box",0,"freight"],["rail",.58],["longrail",.6,"arch"],["downrail",.56]]
    },{
      sunset:[["hill",0,"bowl"],["ramp",.6,"quarter"],["gap",.19,"big"]],
      halfpipe:[["hill",0,"bowl"],["hill",.21,"bowl"]],
      waves:[["ramp",0,"quarter"],["gap",.18,"big"]],
      palms:[["longrail",0,"arch"],["box",.58],["bench",.33]],
      ocean:[["ramp",0],["gap",.36],["bench",1.45]],
      cabana:[["box",0,"stop"],["longrail",.59]],
      beachfront:[["bench",0],["hill",1.48,"bowl"]],
      vertPark:[["ramp",0,"quarter"],["gap",.21,"big"],["ramp",.94,"quarter"]],
      drop:[["downrail",0],["ramp",1.58,"quarter"]],
      deck:[["longrail",0,"arch"],["stairs",.14]],
      lip:[["box",0],["longrail",.63,"arch"]],
      pacific:[["hill",0,"bowl"],["ramp",.43,"quarter"],["gap",.24,"big"],["ramp",1.12,"quarter"]]
    },{
      tunnel:[["longrail",0,"arch"],["box",.6,"freight"]],
      subwayCar:[["box",0,"freight"],["rail",.58]],
      transferHall:[["hill",0,"belt"],["longrail",1.21]],
      platform:[["box",0,"stop"],["downrail",.6]],
      thirdRail:[["longrail",0],["longrail",.58,"arch"]],
      viaduct:[["rail",0],["rail",.63],["downrail",.59]],
      power:[["hill",0,"belt"],["ramp",.6,"quarter"],["gap",.22,"big"]],
      expressTrain:[["box",0,"freight"],["box",.61,"freight"]],
      depotRun:[["barrier",0],["longrail",1.59,"arch"]],
      stairsRun:[["stairs",0],["box",1.56],["rail",.6]],
      intercity:[["ramp",0],["rail",.92],["box",.56]],
      midnight:[["longrail",0,"arch"],["box",.56,"freight"],["rail",.57],["longrail",.55]]
    }
  ];
  extensions.forEach((lines,i)=>Object.assign(localLines[i]??={},lines));
  const specials=extensions.map(lines=>Object.keys(lines).at(-1));
  const courses=[
    {area:7,lines:["transferHall","tunnel","thirdRail","viaduct","midnight"]},
    {area:6,lines:["waves","sunset","vertPark","drop","pacific"]},
    {area:5,lines:["sakura","lanterns","blossom","arc","bullet"]},
    {area:0,lines:["rush","plaza","court","boulevard","nightBus"]}
  ];
  const pools=localLines.map((lines,i)=>[
    ...([["skyline","plaza"],["launch","double"],["transfer","descent"],["runway","hurdles"],["valley","rooftop"]][i]||[]),
    ...Object.keys(lines)
  ]);
  Object.assign(sections,...localLines);
  // Upper lines list the height above the street. Negative entries are rails.
  const routes=[
    [[91,-104],[-90,106,-87],[97,109,-96,84]],
    [[-94,-106],[89,-102,96],[-100,91,-106,-89]],
    [[99,111],[-95,109,92],[92,-106,112,-97]],
    [[90,-86],[88,102,-91],[-93,106,94,83]],
    [[-104,-90],[96,-110,-92],[102,-112,96,-88]],
    [[-98,105],[96,-104,91],[-100,102,-104,94]],
    [[92,-96],[-100,106,92],[93,-102,108,-94]],
    [[-97,-104],[95,-96,-105],[-95,103,-101,-94]]
  ];
  // Three extra linked lines in each environment, with tighter transfers.
  const hardLines=[
    [["rail","box","rail","stairs"],["box","rail","box","rail"],["longrail","box","downrail"]],
    [["ramp","rail","rail","box"],["box","longrail","rail"],["rail","longrail","downrail"]],
    [["box","box","longrail","box"],["longrail","rail","box","stairs"],["ramp","box","longrail","downrail"]],
    [["ramp","rail","box","rail"],["rail","box","gap"],["ramp","box","rail","gap"]],
    [["longrail","box","longrail"],["box","rail","longrail","gap"],["rail","rail","box","downrail"]],
    [["rail","box","downrail"],["box","rail","box","stairs"],["longrail","rail","box","gap"]],
    [["ramp","box","rail","stairs"],["rail","longrail","box"],["box","rail","longrail","downrail"]],
    [["longrail","box","downrail"],["rail","box","longrail"],["box","longrail","rail","stairs"]]
  ].map((area,i)=>Object.fromEntries(area.map((kinds,j)=>[
    "pro"+i+j,kinds.map((kind,k)=>[kind,!k?0:kinds[k-1]==="ramp"?.91:kind==="stairs"?.14:kind==="gap"?.28:.63])
  ])));
  const firstLongRail = 8;
  // Wall lengths in seconds. Use the section number to keep daily runs repeatable.
  function wallDuration(index,track){
    if(track===6)return [2.2,2.4,2][index%3];
    if(track===5)return [0,6].includes(index%training[track].lines.length)?2.2:0;
    if(track!=null||index===0||index%6!==0)return 0;
    return [2,2.2,2.4][(index/6-1)%3];
  }
  function placeWall(o,duration,time,pace){
    // Leave enough flight time to touch down on a rail or clear a full stair set.
    const exit=["stairs","bench","barrier","gap"].includes(o.kind)?.39:.73;
    const right=o.x-Math.round(exit*pace(time-exit/2));
    const w=Math.round(duration*pace(time-exit-duration/2));
    o.wallZone={x:right-w,w,base:o.base};
  }
  function branch(o,variant,time,pace){
    const heights=routes[o.area][variant];
    const route={path:null,landed:0,count:heights.length};
    const group=[o];
    o.route=route;
    let x=o.x+o.w;
    time+=o.w/pace(time);
    const add=(kind,pos,path)=>{
      const part=obstacle(kind,Math.round(pos),o.base,pace(time));
      Object.assign(part,{area:o.area,section:o.section,line:o.line,route,path});
      group.push(part);
      return part;
    };
    add("curb",x+.37*pace(time),"street");
    const street=add(["bench","barrier","rail"][variant],x+2.35*pace(time+1.175),"street");
    if(street.kind==="bench")street.w=Math.min(street.w,Math.round(pace(time)*.33));
    heights.forEach((height,i)=>{
      const delay=i===0?.89:.57;
      x+=delay*pace(time+delay/2);
      time+=delay;
      const part=add(height<0?"rail":"box",x,"high");
      part.h=Math.abs(height);
      part.stage=i;
      const length=i===0?.85:height<0?.94:.72;
      part.w=Math.round(length*pace(time+length/2));
      x=part.x+part.w;
      time+=length;
    });
    return group.sort((a,b)=>a.x-b.x);
  }
  function active(o){return !o.path||o.path===(o.route.path||"street");}
  const training=[
    {name:"Flatground",hint:"Fri asfalt til tricks og manuals",lines:[]},
    {name:"Rail Park",hint:"Korte, lange og skrå rails",lines:["rail","longrail","downrail","transfer","snake"]},
    {name:"Big Air",hint:"Ramper, perfect pops og lange hop",lines:["ramp","hurdles","flyout","launch","pyramid"]},
    {name:"Technical",hint:"Bokse, trapper og hurtige skift",lines:["box","stairs","double","skyline","court","cargo"]},
    {name:"Rooftops",hint:"Høje ruter, hustage og gaps",lines:["high0","towers","high1","rooftop","high2"]},
    {name:"Mixed",hint:"En blanding af alle forhindringer",lines:["plaza","hurdles","alley","snake","high0","court","double","tide","high1","towers","high2"]},
    {name:"Wallride",hint:"Hop, hold E ved muren og hop ud til railen",lines:["rail","longrail","box","ramp","downrail"]},
    {name:"Spot Tour",hint:"Prøv nye forhindringer og miljøets specialsektion",lines:["vert","snakepit","rush","belt","tower","skyway","special"]}
  ];
  const speeds=[20,28,35,40,46];
  class Game {
    constructor(random=Math.random,emit=()=>{},start=0,practice=null,mode="endless",day=modes.today()) {
      this.mode=practice?"free":mode;
      if(mode==="sponsor"){
        this.contract=start;
        this.course=courses[start];
        start=this.course.area;
      }
      const rule=this.rule=modes.byId[this.mode];
      if(mode==="daily"){
        const course=modes.daily(day);
        start=course.start;random=course.random;this.day=day;
      }
      this.buffer=rule.buffer??BUFFER;
      this.grace=rule.grace??GRACE;
      this.popWindow=rule.pop??POP_WINDOW;
      this.crashes=this.scaledCoins=0;
      this.finished=this.completed=this.overtime=false;
      this.practice=practice;
      this.pace=practice?()=>practice.kph/.15:rule.pace||speedAt;
      this.checkpoint=practice?.section||0;
      this.start=start;
      this.earned=0;
      this.random=random;
      this.emit=emit;
      this.x=this.y=this.vy=this.t=this.camera=0;
      this.speed=this.pace(0);
      this.air=this.dead=this.manual=false;
      this.ramp=this.flight=null;
      this.gravity=GRAVITY;
      this.manualAt=this.manualExit=this.perfectAt=-Infinity;
      this.wall=null;
      this.wallAt=this.wallExit=this.grabExit=-Infinity;
      this.resetAir();
      this.grindCode="KeyA";
      this.switchAt=-Infinity;
      this.fromGrind=grinds.KeyA;
      this.trick=this.rail=this.ignored=this.box=null;
      this.points=this.streak=this.longest=this.best=this.longestCombo=0;
      this.lost=0;
      this.reason="";
      this.resetCombo();
      this.clearInput();
      this.graceEnd=this.popAt=this.touchAt=this.grindAt=this.railExit=-Infinity;
      this.impact=this.lastSlope=0;
      this.startBase=0;this.sectionCount=this.checkpoint;
      this.recent=[];
      this.objects=[];
      this.generate();
    }
    get district(){return this.practice||this.course?this.start:district(this.start,this.t);}
    repeat(){
      if(!this.practice)return this;
      return new Game(this.random,this.emit,this.start,{...this.practice,section:this.checkpoint});
    }
    get remaining(){
      return Math.max(0,(this.overtime?105:90)-this.t-3*this.crashes);
    }
    recover(){
      if(this.mode!=="time"||!this.dead||this.finished)return;
      // Keep time, the distance and secured points. Give a clear run-up after the fall.
      this.dead=this.air=this.jumpActive=false;
      this.wall=null;
      this.wallAt=this.wallExit=this.grabExit=-Infinity;
      this.resetAir();
      this.reason="";
      this.startBase=this.y=this.camera=this.vy=this.streak=this.chainStreak=0;
      this.route=this.trick=this.ignored=this.ramp=this.flight=this.rail=this.box=this.hill=null;
      this.gravity=GRAVITY;
      this.manualAt=this.manualExit=this.perfectAt=this.railExit=this.grindAt=this.touchAt=this.popAt=this.graceEnd=-Infinity;
      this.speed=this.pace(this.t);
      this.objects=[];
      this.generate();
    }
    finish(reason,completed=false){
      if(this.finished)return;
      this.finished=true;
      this.completed=completed;
      this.reason=reason;
      this.lost=this.atRisk;
      this.endManual();
      this.resetCombo();
      this.clearInput();
      this.emit("finish");
    }
    reward(n) {
      if(this.practice)return;
      if(this.mode==="hard"){
        const old=this.scaledCoins;
        this.scaledCoins+=n*1.5;
        n=Math.round(this.scaledCoins)-Math.round(old);
      }
      this.earned+=n;
      this.emit("coins",n);
    }
    get meters() {return Math.floor(this.x/24);}
    get score() {return this.points+this.meters;}
    get previewStreak() {return this.chainStreak+(this.jumpActive&&this.didTrick?1:0);}
    get multiplier() {return Math.max(1,Math.min(5,this.previewStreak));}
    get variation(){return Math.max(0,Math.min(20,(Object.keys(this.flips).length-1)*5));}
    get combo() {return this.pending+Math.round(this.pending*this.variation/100)+Math.round(200*this.grindTime+50*this.manualTime+250*this.wallTime+300*this.grabTime)+this.spinPoints;}
    get atRisk() {return this.combo*this.multiplier+500*this.routes;}
    resetCombo() {
      this.spinPoints=this.wallTime=this.grabTime=0;
      this.pending=this.grindTime=this.manualTime=this.trickCount=0;
      this.flips={};
      this.styles=new Set();
      this.railsUsed=new Set();
      this.walls=this.grabs=this.pops=this.air720=this.advancedCount=0;
      this.jumps=this.manuals=this.routes=0;
      this.ollie=false;
      this.names=[];
      this.chainStreak=this.streak;
      this.jumpActive=this.didTrick=false;
    }
    countTrick(name) {
      this.trickCount++;
      this.names.push(name);
      if(this.names.length>5){
        this.names.shift();
        if(this.spinIndex!=null)this.spinIndex--;
      }
    }
    clearInput() {
      this.shift=this.manualHeld=this.wallHeld=false;
      this.spinKey=this.earlyGrab=this.earlySpin=null;
      this.nextGrind=null;
      this.boost=false;
      this.jumpUntil=-Infinity;
      this.nextTrick=null;
    }
    addSection() {
      const index=this.sectionCount++;
      const speedAt=this.pace;
      const lines=this.course?.lines||(this.practice&&training[this.practice.track].lines);
      const chosen=lines&&lines[index%lines.length];
      const drill=chosen==="special"?specials[this.start]:chosen;
      const last=this.objects.at(-1);
      // A street obstacle can start after the last rooftop but end before it.
      const end=last?this.objects.reduce((x,o)=>Math.max(x,o.x+o.w),0):this.x;
      const eta=this.t+(end-this.x)/this.speed;
      let gap=index===0?1.52:index<=firstLongRail?1.56:1.75+this.random()*.38;
      if(this.rule.interval)gap=!last?1.62:this.mode==="hard"?1.43+.16*this.random():1.65+.2*this.random();
      if(this.practice)gap=last?2.1:1.75;
      const wall=wallDuration(index,this.practice?.track);
      if(wall)gap=wall+.73+(last ? .58 : .21);
      if(last?.kind==="ramp")gap+=1.17;
      if(last?.kind==="curb")gap+=.37;
      const area=this.practice||this.course?this.start:district(this.start,eta+gap);
      const fork=this.rule.interval?index%this.rule.interval===2:index>firstLongRail&&(index-firstLongRail)%5===0;
      if(drill?drill.startsWith("high"):fork){
        const variant=drill?Number(drill.at(-1)):Math.floor(this.random()*3);
        const x=Math.round(end+gap*speedAt(eta+gap/2));
        const o=obstacle("ramp",x,last?last.base+last.drop:this.startBase,speedAt(eta+gap));
        Object.assign(o,{area,section:index,line:"high"+area+"-"+variant,curved:area===3});
        if(wall)placeWall(o,wall,eta+gap,speedAt);
        this.objects.push(...branch(o,variant,eta+gap,speedAt));
        this.recent=[...this.recent.slice(-3),o.line];
        return;
      }
      let name;
      if(drill)name=drill;
      else if(this.rule.interval){
        const pool=this.mode==="hard"?Object.keys(hardLines[area]):pools[area];
        const choices=(this.mode==="hard"&&index%3===1?pools[area]:pool)
          .filter(k=>!this.recent.includes(k));
        name=choices[Math.floor(this.random()*choices.length)];
      }
      else if(index<2)name=["rail","box"][index];
      else if(index===3)name=["hurdles","vert","belt","breakers","laser","alleyPop","sunset","power"][area];
      else if(index===firstLongRail)name="longrail";
      else {
        const early=["bench","box","rail"];
        if(index>=5)early.push("stairs","hill");
        if(area===2||area===0)early.push("barrier");
        if(area===3||area===4)early.push("gap");
        const choices=index<firstLongRail
          ? early.filter(k=>k!==last.kind)
          : pools[area].filter(k=>!this.recent.includes(k));
        name=choices[Math.floor(this.random()*choices.length)];
      }
      const line=hardLines[area][name]||sections[name] || [[name,0]];
      this.recent=[...this.recent.slice(-3),name];
      let time=eta+gap;
      let x=Math.round(end+gap*speedAt(eta+gap/2));
      let base=last?last.base+last.drop:this.startBase;
      const first=this.objects.length;
      for(const [kind,delay,feature] of line){
        x+=Math.round(delay*speedAt(time+delay/2));
        time+=delay;
        const o=obstacle(kind,x,base,speedAt(time));
        // Both normal and boosted arcs need room to settle before the next pop.
        o.area=area;
        if(kind==="gap"&&this.mode==="hard")o.w=Math.round(speedAt(time)*.45);
        if(this.objects.at(-1)?.kind==="ramp"){
          if(kind==="box")o.w=Math.round(speedAt(time)*.78);
          if(kind==="rail")o.w=Math.round(speedAt(time)*.72);
        }
        if(kind==="bench"&&this.practice)o.w=Math.min(o.w,Math.round(this.speed*.33));
        if(kind==="box"&&area===2)o.h=32;
        if(kind==="ramp"&&area===3)o.curved=true;
        if(feature)dress(o,feature,speedAt(time));
        else if(!drill&&!this.rule.interval&&index===1){
          const intro=["taxi",null,"freight","stop","stop","taxi",null,"freight"][area];
          if(intro)dress(o,intro,speedAt(time));
        }
        if(this.objects.length===first&&name===specials[area])o.special=true;
        if(wall&&this.objects.length===first)placeWall(o,wall,time,speedAt);
        o.section=index;
        o.line=name;
        this.objects.push(o);
        base+=o.drop;
        x+=o.w;
        time+=o.w/speedAt(time);
      }
      if(this.course&&index+1===lines.length){
        this.courseEnd=true;
        this.finishX=x+Math.round(2.15*speedAt(time));
      }
    }
    generate() {
      if(this.practice&&!training[this.practice.track].lines.length)return;
      while(!this.courseEnd&&(!this.objects.length||this.objects.at(-1).x<this.x+820)){
        const n=this.objects.length;
        this.addSection();
        if(this.mode==="daily"&&this.objects.slice(n).some(o=>o.x+o.w>36000-480)){
          this.objects.length=n;
          this.courseEnd=true;
        }
      }
      while(this.objects.length&&this.objects[0].x+this.objects[0].w<this.x-210){
        const old=this.objects.shift();
        this.startBase=old.base+old.drop;
        if(this.ignored===old)this.ignored=null;
      }
    }
    floor(x) {
      let y=this.startBase;
      for(const o of this.objects){
        if(x<o.x)break;
        if(o.kind==="hill")y+=hillAt(o,x);
        else if(o.drop)y+=8*Math.floor(6*clamp((x-o.x)/o.w));
      }
      return y;
    }
    cameraY() {
      let y=this.startBase;
      for(const o of this.objects){
        if(o.feature==="bowl"){
          // Reveal the lip before the rider enters, keeping the deck clear of the HUD.
          const lead=smooth((this.x-o.x+390)/280);
          const exit=1-smooth((this.x-o.x-o.w+65)/180);
          y+=lead*exit*27+hillAt(o,this.x)*.22;
        }
        if(!o.drop)continue;
        if(o.kind==="hill"){
          y+=48*smooth((this.x-o.x+120)/(o.w+160));
          continue;
        }
        y+=24*smooth((this.x-o.x+420)/310)+24*smooth((this.x-o.x+28)/(o.w+56));
      }
      const height=y-this.y;
      return y-45*smooth((height-73)/83)-41*smooth((height-128)/72);
    }
    get popReady() {
      return !!this.ramp && this.ramp.x+this.ramp.w-this.x<=this.speed*this.popWindow+EPS;
    }
    get grindPose() {
      const dst=grinds[this.grindCode],a=smooth((this.t-this.switchAt)/.1);
      const mix=k=>(this.fromGrind[k]||0)*(1-a)+(dst[k]||0)*a;
      return {turn:mix("turn"),tilt:mix("tilt"),lean:mix("lean")};
    }
    selectGrind(code) {
      if(code===this.grindCode)return;
      this.fromGrind=this.grindPose;
      this.switchAt=this.t;
      this.grindCode=code;
      this.styles.add(code);
      this.names[this.names.length-1]=grinds[code].name;
      this.emit("switch",grinds[code].name);
    }
    // Predict only the final 100 ms. A key elsewhere still requests an aerial.
    approachingRail() {
      if(this.vy<=0)return null;
      let x=this.x,y=this.y,vy=this.vy;
      for(let i=1;i<=Math.round(this.buffer/DT);i++){
        const px=x,py=y;
        x+=this.pace(this.t+i*DT)*DT;
        y+=vy*DT+.5*this.gravity*DT*DT;
        vy+=this.gravity*DT;
        for(const o of this.objects){
          if(!active(o)||o===this.ignored||x+WHEEL<o.x||x-WHEEL>o.x+o.w)continue;
          if(isRail(o)&&y>=topAt(o,x))return py<=topAt(o,px)?o:null;
          if(!o.drop&&!isRail(o)&&y>=topAt(o,x,this.t+i*DT))return null;
        }
        if(y>=this.floor(x))return null;
      }
      return null;
    }
    resetAir(){
      this.grab=null;
      this.spin=null;
      this.peakY=this.y;
      this.spinIndex=this.spinKey=null;
      this.halfTurns=0;
      this.spinDir=0;
      this.grabScored=false;
    }
    takeOff(){
      this.resetAir();
      this.air=this.jumpActive=true;
      this.didTrick=false;
      this.jumpUntil=this.graceEnd=-Infinity;
      this.popAt=this.t;
      for(const early of [this.earlyGrab,this.earlySpin]){
        if(early&&early.until+EPS>=this.t)this.press(early.code);
      }
      this.earlyGrab=this.earlySpin=null;
    }
    get spinAngle(){
      const fraction=this.spin?this.spin.time/SPIN_TIME:0;
      return Math.PI*this.spinDir*(this.halfTurns+fraction);
    }
    get spinName(){
      return (this.spinDir>0?"FS ":"BS ")+180*(this.halfTurns+Number(!!this.spin));
    }
    startSpin(code){
      if(this.spin||this.halfTurns>=4)return;
      const dir=code==="ArrowRight"?1:-1;
      if(this.spinDir&&this.spinDir!==dir)return;
      this.spinDir=dir;
      this.spinKey=code;
      this.spin={time:0};
    }
    updateAir(){
      if(this.grab&&!this.trick){
        this.grab.time+=DT;
        if(this.grab.time+EPS>=.1){
          this.grabTime+=this.grab.credited?DT:this.grab.time;
          this.grab.credited=true;
        }
        if(!this.grabScored&&this.grab.time+EPS>=.1){
          this.grabScored=this.didTrick=true;
          this.grabs++;
          this.countTrick(this.grab.name);
        }
      }
      if(!this.spin)return;
      this.spin.time+=DT;
      if(this.spin.time+EPS<SPIN_TIME)return;
      this.halfTurns++;
      this.spinPoints+=125*this.halfTurns;
      this.didTrick=true;
      this.spin=null;
      if(this.halfTurns===1){
        this.countTrick(this.spinName);
        this.spinIndex=this.names.length-1;
      }else this.names[this.spinIndex]=this.spinName;
      if(this.spinKey)this.startSpin(this.spinKey);
    }
    readyToLand(){
      if(this.trick)this.crash("Tricket var ikke færdigt");
      else if(this.grab)this.crash("Slip dit grab før landing");
      else if(this.spin)this.crash("Rotationen var ikke færdig");
      if(this.dead)return false;
      if(this.grabScored&&this.halfTurns===4)this.air720++;
      const drop=Math.max(0,this.y-this.peakY);
      this.impact=clamp(.65*Math.sqrt(drop/142)+.35*Math.abs(this.vy)/510);
      this.resetAir();
      this.touchAt=this.t;
      return true;
    }
    ride(zone){
      this.wall=zone;
      this.wallTime+=DT;
      this.wallAt=this.t;
      this.wallY=this.y;
      this.air=this.jumpActive=false;
      this.vy=0;
      this.gravity=GRAVITY;
      this.flight=this.nextGrind=null;
      this.chainStreak++;
      this.jumps++;
      this.walls++;
      this.countTrick("Wallride");
      this.emit("wall");
      if(this.jumpUntil+EPS>=this.t)this.jump();
    }
    dropWall(){
      this.wallExit=this.t;
      this.wall=null;
      this.peakY=this.y;
      this.air=true;
      this.vy=52;
      this.popAt=-Infinity;
      this.graceEnd=this.t+this.grace;
    }
    release(code) {
      if(this.earlyGrab?.code===code)this.earlyGrab=null;
      if(this.earlySpin?.code===code)this.earlySpin=null;
      if(code===this.spinKey)this.spinKey=null;
      if(code==="KeyE"){
        this.wallHeld=false;
        if(this.wall)this.dropWall();
      }
      if(this.grab?.code===code){
        this.grabExit=this.t;
        this.lastGrab=this.grab;
        this.grab=null;
      }
      if(code==="ShiftLeft"||code==="ShiftRight")this.shift=false;
      if(code!=="KeyF"||this.dead||this.finished)return;
      this.manualHeld=false;
      if(this.manual){
        this.endManual();
        this.bank();
      }
    }
    endManual() {
      if(this.manual)this.manualExit=this.t;
      this.manual=false;
    }
    press(code,shift=this.shift) {
      if(this.dead||this.finished)return;
      if(code==="ShiftLeft"||code==="ShiftRight")this.shift=true;
      if(code==="KeyF")this.manualHeld=true;
      const grind=shift?"Shift"+code:code;
      if(code==="KeyE")this.wallHeld=true;
      const rotate=code==="ArrowLeft"||code==="ArrowRight";
      if(!this.air&&(rotate||grabs[code])){
        this[rotate?"earlySpin":"earlyGrab"]={code,until:this.t+this.buffer};
        return;
      }
      if(this.air&&grabs[code]&&!this.grab){
        this.grab={...grabs[code],code,time:0};
        if(!this.trick)this.emit("grab",this.grab.name);
      }
      if(rotate)this.startSpin(code);
      if(code==="Space"){
        if(this.ramp){
          if(this.popReady)this.boost=true;
          return;
        }
        if(!this.air || (this.t<=this.graceEnd+EPS && !this.trick && !this.spin && !this.grab)) this.jump();
        else this.jumpUntil=this.t+this.buffer;
      }else if(this.rail&&grinds[code]){
        this.selectGrind(grind);
      }else if(this.air && tricks[code]){
        if(!this.trick){
          const rail=this.approachingRail();
          if(rail)this.nextGrind={rail,code:grind};
          else this.startTrick(code,shift);
        }
        else if(this.trick.duration-this.trick.time<=this.buffer+EPS)this.nextTrick={code,shift};
      }
    }
    jump() {
      if(this.wall)this.dropWall();
      this.endManual();
      this.ollie=true;
      if(this.rail)this.railExit=this.t;
      // If the player pops early on a long rail, they must catch it again.
      this.ignored=this.rail?.kind==="longrail"?null:this.rail||this.box||this.ignored;
      this.box=this.rail=null;
      this.takeOff();
      this.vy=-GRAVITY*HANG/2;
      this.emit("pop");
    }
    launch() {
      const {h,base}=this.ramp;
      const quarter=this.ramp.feature==="quarter";
      const peak=quarter?(this.boost?180:146):(this.boost?142:112);
      const duration=quarter?(this.boost?1.68:1.43):(this.boost?1.40:1.12);
      // Solve the parabola from the lip to street level, including ramp height.
      this.gravity=2*((Math.sqrt(peak-h)+Math.sqrt(peak))/duration)**2;
      this.vy=-Math.sqrt(2*this.gravity*(peak-h));
      this.y=base-h;
      if(this.ramp.route){
        this.ramp.route.changedAt=this.t;
        this.ramp.route.path=this.boost?"high":"street";
        this.route=this.boost?this.ramp.route:null;
      }
      this.flight=this.ramp;
      this.ramp=null;
      this.endManual();
      this.takeOff();
      if(this.boost){this.perfectAt=this.t;this.pops++;}
      this.emit(this.boost?"perfect":"ramp");
      this.boost=false;
    }
    startTrick(code,shift) {
      this.trick={...(shift?advanced:tricks)[code],code,advanced:shift,time:0};
      this.nextTrick=null;
      this.emit("flip",this.trick.name);
    }
    crash(reason) {
      if(this.dead||this.finished)return;
      this.crashStyle=this.spin||this.grab||this.trick?"tumble":this.vy>240||reason.includes("hullet")?"slide":"trip";
      this.crashes++;
      this.dead=true;
      this.finished=!this.practice&&(this.mode!=="time"||this.overtime||this.remaining<=EPS);
      this.reason=reason;
      this.lost=this.atRisk;
      this.endManual();
      this.resetCombo();
      this.clearInput();
      this.emit("crash");
    }
    bank() {
      const award=this.atRisk||(this.ollie?10:0);
      this.streak=this.chainStreak;
      this.longest=Math.max(this.longest,this.streak);
      this.longestCombo=Math.max(this.longestCombo,this.trickCount);
      this.points+=award;
      if(this.trickCount>=5)this.reward(this.trickCount>=10?25:10);
      this.best=Math.max(this.best,award);
      const secured={walls:this.walls,grabs:this.grabs,pops:this.pops,air720:this.air720,
        advanced:this.advancedCount,rails:this.railsUsed.size,styles:this.styles.size,points:award,flips:this.flips,combo:this.trickCount,streak:this.streak,
        grind:this.grindTime,manual:this.manualTime,manuals:this.manuals,jumps:this.jumps,routes:this.routes};
      this.resetCombo();
      this.emit("secured",secured);
      if(award)this.emit("bank",award);
      if(this.overtime)this.finish("Kombo sikret i overtime",true);
    }
    contact(box=null,rail=null) {
      if(!this.readyToLand())return;
      this.air=false;
      this.vy=0;
      this.box=box;
      this.rail=rail;
      const landed=box||rail;
      if(this.route&&landed?.route===this.route&&landed.stage===this.route.landed){
        this.route.landed++;
        if(this.route.landed===this.route.count){
          this.routes++;
          this.emit("route");
          this.route=null;
        }
      }
      if(this.route&&!landed){
        this.route.path="missed";
        this.route.changedAt=this.t;
        this.route=null;
      }
      this.graceEnd=-Infinity;
      if(this.jumpActive){
        if(this.didTrick)this.jumps++;
        if(this.didTrick||rail)this.chainStreak++;
        else if(!this.flight)this.chainStreak=0;
        this.jumpActive=false;
      }
      this.gravity=GRAVITY;
      this.flight=null;
      if(rail){
        this.grindAt=this.t;
        this.switchAt=this.t;
        this.fromGrind=grinds.KeyA;
        this.grindCode=this.nextGrind?.rail===rail?this.nextGrind.code:"KeyA";
        this.lastSlope=rail.drop/rail.w;
        this.grindTime+=DT;
        this.railsUsed.add(rail);this.styles.add(this.grindCode);
        this.countTrick(grinds[this.grindCode].name);
        this.emit("grind",grinds[this.grindCode].name);
      }else if(box){
        this.emit("box");
      }else{
        this.emit("land");
        if(this.manualHeld){
          this.manual=true;
          this.manualAt=this.t;
          this.nose=this.shift;
          if(this.combo){
            this.manuals++;
            this.countTrick(this.nose?"Nose Manual":"Manual");
          }
        }else this.bank();
      }
      this.nextGrind=null;
      if(!this.finished&&this.jumpUntil+EPS>=this.t)this.jump();
    }
    leaveEdge() {
      if(this.rail)this.railExit=this.t;
      this.ignored=this.rail||this.box;
      this.rail=this.box=null;
      this.peakY=this.y;
      this.air=true;
      this.popAt=-Infinity;
      this.graceEnd=this.t+this.grace;
    }
    step() {
      if(this.dead||this.finished)return;
      this.move();
      if(this.finished||this.dead)return;
      if(this.mode==="time"&&this.remaining<=EPS){
        if(!this.overtime&&this.atRisk>0){
          this.overtime=true;
          this.emit("overtime");
        }else this.finish(this.overtime?"Overtime udløbet":"Tiden er gået",true);
      }
      if(this.course&&this.x>=this.finishX){
        if(this.manual)this.release("KeyF");
        this.finish("Sponsorbanen gennemført",true);
      }
      if(this.mode==="daily"&&this.x>=36000){
        this.x=36000;
        if(this.manual)this.release("KeyF");
        this.finish("1500 meter gennemført",true);
      }
    }
    move(){
      const prevX=this.x,prevY=this.y;
      const area=this.district;
      this.t+=DT;
      if(area!==this.district)this.emit("area",area);
      this.hill=this.objects.find(o=>o.kind==="hill"&&this.x>=o.x&&this.x<o.x+o.w);
      const belt=this.hill?.feature==="belt";
      const boost=this.hill?.w?(belt?.23:.12)*Math.sin(Math.PI*(this.x-this.hill.x)/this.hill.w):0;
      this.speed=this.pace(this.t)*(this.practice&&!belt?1:1+boost);
      this.x+=this.speed*DT;
      if(this.meters!==Math.floor(prevX/24))this.emit("meter",this.meters);
      if(Math.floor(this.x/2400)>Math.floor(prevX/2400))this.reward(5);
      this.generate();
      if(this.practice){
        for(const o of this.objects){
          if(o.wallZone?o.wallZone.x>this.x:o.x>this.x+this.speed*.95)break;
          this.checkpoint=o.section;
        }
      }
      // Ease into drops and high flights without changing collision coordinates.
      this.camera+=(this.cameraY()-this.camera)*(1-Math.exp(-DT*16));
      if(this.manual){
        if(!this.manualHeld)this.release("KeyF");
        else if(this.combo)this.manualTime+=DT;
      }
      if(this.wall){
        if(!this.wallHeld||this.x>=this.wall.x+this.wall.w)this.dropWall();
        else{
          const ride=this.t-this.wallAt;
          // Follow a shallow arc even on long walls or when catching one late.
          const progress=(this.x-this.wall.x)/this.wall.w;
          const target=this.wall.base-68+24*smooth((progress-.3)/.7);
          this.y=this.wallY+(target-this.wallY)*smooth(ride/.36);
          this.wallTime+=DT;
          return;
        }
      }
      if(this.air)this.updateAir();
      if(this.trick){
        this.trick.time+=DT;
        if(this.trick.time+EPS>=this.trick.duration){
          this.flips[this.trick.name]=(this.flips[this.trick.name]||0)+1;
          if(this.trick.advanced)this.advancedCount++;
          this.pending+=this.trick.points;
          this.countTrick(this.trick.name);
          this.didTrick=true;
          this.trick=null;
          if(this.nextTrick)this.startTrick(this.nextTrick.code,this.nextTrick.shift);
          else if(this.grab)this.emit("grab",this.grab.name);
        }
      }
      if(this.rail){
        if(this.x<this.rail.x+this.rail.w){
          this.grindTime+=DT;
          this.y=topAt(this.rail,this.x);
          this.lastSlope=topAt(this.rail,this.x+1)-this.y;
          return;
        }
        this.leaveEdge();
      }
      if(this.box&&this.x>this.box.x+this.box.w)this.leaveEdge();
      if(this.box)this.y=topAt(this.box,this.x,this.t);
      if(this.air){
        this.y+=this.vy*DT+.5*this.gravity*DT*DT;
        this.vy+=this.gravity*DT;
        this.peakY=Math.min(this.y,this.peakY);
        if(this.wallHeld&&this.popAt>this.wallExit&&!this.trick&&!this.spin&&!this.grab){
          const zone=this.objects.find(o=>o.wallZone&&this.x>=o.wallZone.x&&this.x<o.wallZone.x+o.wallZone.w)?.wallZone;
          if(zone&&this.y<=zone.base-28&&this.y>=zone.base-86){
            this.resetAir();
            return this.ride(zone);
          }
        }
      }
      for(const o of this.objects){
        if(!active(o)||this.x+WHEEL<o.x||this.x-WHEEL>o.x+o.w||o===this.box)continue;
        if(o.kind==="hill"){
          if(!this.air)this.y=this.floor(this.x);
          continue;
        }
        if(o.kind==="gap"){
          if(this.x>o.x&&this.x<o.x+o.w&&(!this.air||this.y>=o.base))return this.crash("Du ramte hullet");
          continue;
        }
        if(o.kind==="ramp"){
          if(this.ramp===o&&this.x>=o.x+o.w){this.launch();return;}
          if(this.x<o.x||this.x>=o.x+o.w)continue;
          const surface=o.base-o.h*((this.x-o.x)/o.w)**(o.curved?2:1);
          if(this.y<surface-EPS)continue;
          if(this.air){
            if(!this.readyToLand())return;
            if(this.didTrick){this.chainStreak++;this.jumps++;}
            else if(this.jumpActive&&!this.flight)this.chainStreak=0;
            this.air=this.jumpActive=false;
            this.vy=0;
            this.gravity=GRAVITY;
            this.flight=null;
          }
          this.ramp=o;
          this.y=surface;
          return;
        }
        if(o!==this.ignored && isRail(o) && this.y>=topAt(o,this.x)){
          if(prevY>topAt(o,prevX)||!this.air)return this.crash("Du ramte railen");
          this.y=topAt(o,this.x);
          return this.contact(null,o);
        }
        if(o.drop){
          if(this.x>=o.x&&this.x<o.x+o.w&&(!this.air||this.y>=this.floor(this.x)-.001)){
            return this.crash("Hop over trappen");
          }
        }else if(o!==this.ignored && !isRail(o) && this.y>=topAt(o,this.x,this.t)){
          if(o.kind==="box"&&this.air&&prevY<=topAt(o,prevX,this.t-DT)){
            this.y=topAt(o,this.x,this.t);
            return this.contact(o);
          }
          return this.crash(o.feature==="taxi"?"Du ramte taxaen":o.feature==="freight"?"Du ramte godsvognen":o.feature==="stop"?"Du ramte stoppestedet":o.kind==="box"?"Du ramte boksen":o.kind==="barrier"?"Du ramte spærringen":o.kind==="curb"?"Du ramte kanten":"Du ramte bænken");
        }
      }
      const floor=this.floor(this.x);
      if(this.air&&this.y>=floor-1e-7&&this.vy>=0){
        this.y=floor;
        this.contact();
      }
    }
  }
  return {Game,courses,specials,hardLines,DT,HANG,tricks,advanced,grabs,grinds,routes,active,training,speeds,obstacle,isRail,topAt,speedAt,riderX,smooth,sections,pools,district,places,AREA_DURATION,POP_WINDOW};
})();
if(typeof module!=="undefined")module.exports=Skate;

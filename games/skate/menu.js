"use strict";
const Menu=(()=>{
  const {rect:r,line:l,text,disk,spark,layer,drawInto,place}=Pixels;
  const {button,frame,profile,hot}=Shop;
  const ink="#17132d",cream="#fff5df",gold="#ffdb4f",mint="#6ffbd7",pink="#ff6585",dim="#d0c4e6";
  const main=["Spil","Skateshop","Min skater","Udfordringer","Statistik","Indstillinger","Karriere"];
  const settings=["Musik","Lydeffekter","Kamerarystelser","Fuldskærm","Tastatur","Nulstil taster","Slowmotion ved stor kombo"];
  const speeds=Skate.speeds;
  const wrap=(v,n)=>(v+n)%n;
  const demo=new Skate.Game(()=>.5,undefined,1,{track:0,kph:28});
  const sprite=layer(120,126,()=>{});
  const previews=Modes.list.map((_,mode)=>Skate.places.map((_,i)=>{
    const scene=layer(640,324,()=>{
      const g=new Skate.Game(()=>.3,undefined,i,{track:0,kph:28});
      g.screenX=249;
      Scenery.draw(g,40+mode*318,1.4);
      City.ground(g);
      const rail={...Skate.obstacle("longrail",mode?-70:260,0,234),area:i};
      for(const o of [rail,{...Skate.obstacle(mode?"ramp":"bench",mode?216:25,0,220),area:i}]){
        City.obstacle(o,g);
      }
      if(mode===2||mode===4){
        g.air=true;g.y=-68;g.popAt=-.47;g.trick={code:mode===2?"KeyD":"KeyS",time:.38,duration:1};
      }else if(mode){
        g.rail=rail;g.y=-25;g.grindAt=-1;g.grindCode="KeyW";
      }else{
        g.air=true;g.y=-69;g.popAt=-.38;g.trick={code:"KeyA",time:.36,duration:1};
      }
      if(mode===2||mode===3){
        if(mode===3)r(0,0,640,324,"#74033358");
        for(let j=0;j<20;j++)r(60+j*131%540,130+j*43%152,20+j%5*7,2,"#fffbea99");
      }
      if(mode===4){
        r(423,110,7,179,ink);
        for(let j=0;j<5;j++)for(let k=0;k<8;k++)r(430+k*11,110+j*11,11,11,(j+k)%2?ink:cream);
      }
      Rider.draw(g,0,0,mode,mode*3);
    });
    return layer(640,186,()=>Pixels.blit(scene,0,-116));
  }));
  function create(logo,prefs,events){
    const v=prefs.values;
    let page="main",index=0,mode=0,offset=0,area=events.area(),mainIndex=0;
    let capture=false,message="",backFromPause=false;
    const change=(name,n=0)=>{
      Shop.clear();
      page=name;index=n;capture=false;message="";
      controls();
    };
    function open(paused=false){
      backFromPause=paused;
      if(paused)change("settings");
      else {area=events.area();change("main",mainIndex);}
    }
    function back(){
      if(capture){capture=false;message="";return;}
      if(page==="bindings")return change("settings",4);
      if(page==="xp")return change("career",index);
      if(backFromPause)return events.pause();
      if(page==="calendar")return change("modes",4);
      if(page==="training")return change("modes",1);
      if(page!=="main")change("main",mainIndex);
    }
    function start(){
      if(page==="training")events.start(v.area,{track:v.track,kph:v.kph});
      else if(mode===1)change("training",v.track);
      else events.start(area,null,Modes.list[mode].id);
    }
    function configure(){
      backFromPause=false;mode=1;mainIndex=0;change("training",v.track);
    }
    function adjust(step){
      if(page==="modes"){
        if(mode===4)return;
        if(mode!==1)area=wrap(area+step,Skate.places.length);
        else v.area=wrap(v.area+step,Skate.places.length);
      }
      if(page==="training"){
        if(index===8)v.area=wrap(v.area+step,Skate.places.length);
        if(index===9)v.kph=speeds[wrap(speeds.indexOf(v.kph)+step,speeds.length)];
      }
      if(page==="settings"){
        if(index<2){
          const id=index?"effects":"music";
          v[id]=Math.min(100,Math.max(0,v[id]+step*10));
          Sound.unlock();Sound.levels(v.music,v.effects);
          if(index)Sound.effect("pop");
          else Sound.preview();
        }else if(index===6)v.slow=!v.slow;
        else if(index===2)v.shake=!v.shake;
        else if(index===3){
          try{
            const task=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
            task.catch(()=>{message="Fuldskærm er ikke tilgængelig her";});
          }catch{message="Fuldskærm er ikke tilgængelig her";}
        }
      }
      prefs.save();
    }
    function choose(i){
      index=i;message="";
      if(page==="main"){
        mainIndex=i;
        [()=>change("modes",mode),()=>events.shop(false),()=>events.shop(true),
          ()=>events.journal(0),()=>events.journal(2),()=>change("settings"),()=>change("career",profile.career.active??0)][i]();
      }else if(page==="modes"){
        if(i<5){mode=i;change("modes",i);}
        else start();
      }else if(page==="training"){
        if(i<8){v.track=i;prefs.save();}
        else if(i===10)start();
      }else if(page==="settings"){
        if(i===4)change("bindings");
        else if(i===5){prefs.reset();message="Standardtaster gendannet";}
        else adjust(1);
      }else if(page==="bindings")capture=true;
    }
    function row(id,i,x,y,w,h,label){
      button(id,x,y,w,h,label,()=>choose(i));
    }
    function arrows(id,i,x,y,w,h,label){
      for(const d of [-1,1]){
        button(id+(d<0?"Prev":"Next"),d<0?x:x+w-36,y,36,h,(d<0?"Forrige ":"Næste ")+label,()=>{
          index=i;adjust(d);
        });
      }
    }
    function controls(){
      if(page==="main"||page==="settings"){
        const x=page==="main"?307:476;
        button("language",x,15,68,28,"Dansk / English",toggleLanguage);
      }
      if(page==="main"){
        profile.setups.forEach((s,i)=>button("quick"+i,368+34*i,298,31,23,s?.name||"Setup "+(i+1),()=>quick(i)));
        main.forEach((s,i)=>row("main"+i,i,32,100+i*31,240,30,s));
        return;
      }
      button("menuBack",19,15,84,28,"Tilbage",back);
      if(page==="modes"){
        Modes.list.forEach(({id,name},i)=>row(id,i,22,59+49*i,232,44,name));
        if(mode===4)button("calendar",268,249,167,42,"Kalender",()=>{offset=0;change("calendar");});
        else arrows("modeArea",mode,268,249,167,42,"miljø");
        row("go",5,443,249,175,42,"Fortsæt");
      }
      if(page==="career"){
        button("xpGuide",419,15,133,28,"XP og statistik",()=>change("xp",index));
        Career.brands.forEach((b,i)=>button("brand"+i,23,117+i*45,185,43,b.name,()=>change("career",i)));
        button("sign",407,248,200,39,careerLabel(),careerAction,Career.rank(profile.career.xp).level<6);
      }
      if(page==="calendar"){
        for(let i=0;i<30;i++){
          button("day"+i,32+(29-i)%6*54,89+Math.floor((29-i)/6)*42,50,38,Modes.date(Modes.today()-i),()=>{offset=i;});
        }
        button("dailyStart",391,272,216,30,"Spil dagens bane",start);
      }
      if(page==="training"){
        Skate.training.forEach((t,i)=>row("track"+i,i,25+i%4*149,57+Math.floor(i/4)*75,143,70,t.name));
        arrows("area",8,25,224,210,39,"miljø");
        arrows("speed",9,242,224,156,39,"fart");
        row("train",10,406,224,208,39,"Start træning");
      }
      if(page==="settings"){
        settings.forEach((s,i)=>{
          const y=58+i*34;
          if(i<2){
            arrows("volume"+i,i,334,y,190,32,s);
            button("level"+i,370,y,118,32,s,e=>{
              const rect=e.currentTarget.getBoundingClientRect();
              const old=v[i?"effects":"music"];
              const target=e.detail?Math.round((e.clientX-rect.left)*10/rect.width):(old===100?9:old/10+1);
              index=i;adjust(target-old/10);
            });
          }else row("option"+i,i,113,y,414,32,s);
        });
      }
      if(page==="bindings")prefs.labels.forEach((s,i)=>row("bind"+i,i,25+Math.floor(i/6)*198,61+i%6*39,193,35,s));
    }
    function toggleLanguage(){Lang.toggle();change(page,index);}
    function quick(i){
      if(profile.loadSet(i)){Sound.effect("switch");message=profile.setups[i].name;}
      else events.shop(true,i);
    }
    function key(k){
      if(k==="Escape")return back();
      if(capture){
        if(prefs.bind(prefs.codes[index],k)){capture=false;message="Tast gemt";}
        else message="Vælg bogstav, tal, pil, Shift eller mellemrum";
        return;
      }
      if((page==="main"||page==="settings")&&k==="KeyL")return toggleLanguage();
      if(page==="main"&&/^Digit[1-5]$/.test(k))return quick(Number(k.at(-1))-1);
      if(!backFromPause&&k==="KeyB")return events.shop(false);
      if(!backFromPause&&k==="KeyC")return events.journal(0);
      if(k==="KeyM")return events.mute();
      if(!backFromPause&&k==="KeyH")return events.help();
      const side=k==="ArrowLeft"?-1:k==="ArrowRight"?1:0;
      const dir=k==="ArrowUp"?-1:k==="ArrowDown"?1:0;
      const ok=k==="Enter"||k==="Space";
      if(page==="modes"){
        if(side||dir)return choose(wrap(mode+(side||dir),5));
        if(k==="KeyQ"||k==="KeyE")adjust(k==="KeyQ"?-1:1);
        if(k==="KeyK"&&mode===4){offset=0;return change("calendar");}
        if(ok)start();
      }else if(page==="career"){
        if(k==="KeyX")return change("xp",index);
        if(side||dir)change("career",wrap(index+(side||dir),4));
        if(ok)careerAction();
      }else if(page==="xp"){
        if(ok||k==="KeyX")back();
      }else if(page==="calendar"){
        if(side||dir)offset=wrap(offset-side-dir*6,30);
        if(ok)start();
      }else if(page==="training"){
        if(dir)index=(dir===1?[4,5,6,7,8,9,10,10,0,1,2]:[8,9,10,10,0,1,2,3,4,5,6])[index];
        if(side){
          if(index===8||index===9)adjust(side);
          else if(index===10)index=8;
          else index=index<4?wrap(index+side,4):4+wrap(index-4+side,4);
        }
        if(index<8&&v.track!==index){v.track=index;prefs.save();}
        if(k==="KeyQ"||k==="KeyE"){index=8;adjust(k==="KeyQ"?-1:1);}
        if(k==="Minus"||k==="Equal"||k==="NumpadAdd"||k==="NumpadSubtract"){
          index=9;adjust(k==="Minus"||k==="NumpadSubtract"?-1:1);
        }
        if(ok)start();
      }else{
        const n=page==="bindings"?prefs.codes.length:page==="main"?main.length:settings.length;
        if(dir)index=wrap(index+dir,n);
        if(side&&page==="bindings")index=wrap(index+6*side,n);
        if(side&&page==="settings"&&(index<4||index===6))adjust(side);
        if(ok)choose(index);
      }
    }
    function icon(i,x,y,c){
      if(i===0){
        for(let j=0;j<9;j++)r(x-4+j,y-8+j,2,17-2*j,c);
      }else if(i===1){
        r(x-8,y-7,16,4,c);r(x-7,y,3,7,c);r(x+4,y,3,7,c);r(x-7,y+6,14,2,c);
        for(let j=0;j<5;j++)r(x-9+4*j,y-4,3,4,c);
      }else if(i===2){
        disk(x,y-4,5,c);r(x-5,y+2,11,6,c);r(x-8,y+4,17,4,c);
      }else if(i===3){
        r(x-7,y-8,5,7,c);r(x+3,y-8,5,7,c);disk(x,y+3,6,c);
      }else if(i===4){
        for(let j=0;j<3;j++)r(x-8+j*6,y+1-4*j,4,7+4*j,c);
      }else{
        for(let j=0;j<3;j++){
          r(x-8,y-6+6*j,17,2,c);
          r(x+(j===1?2:-5),y-8+6*j,4,6,c);
        }
      }
    }
    function home(t){
      Scenery.draw(demo,225+16*Math.sin(t*.25),t);
      r(0,262,640,64,"#6e6687");r(0,263,640,7,"#ffdda0");
      for(let j=0;j<15;j++)l(j*60-38,268,j*80-180,324,"#4d486b",2);
      r(0,291,640,2,"#a993a4");
      // A low concrete ledge and a separate animated preview of the equipped outfit.
      const x=449;
      r(306,256,303,45,ink);r(309,260,297,37,"#655880");
      r(309,260,297,4,"#fff0c1");r(309,265,297,4,"#df8382");
      for(let j=0;j<8;j++){
        r(317+j*36,278+j%3*3,13,3,"#514568");
        r(326+j*36,274+j%4*3,4,3,"#897597");
      }
      for(const u of [314,580])for(let j=0;j<3;j++)l(u+j*8,292,u+8+j*8,278,"#ffb255",4);
      const phase=t%5.2,air=phase>3.74&&phase<4.64,f=(phase-3.74)/.9;
      const lift=air?Math.sin(f*Math.PI):0;
      demo.camera=174;demo.screenX=60;demo.t=10+t;demo.air=air;
      demo.popAt=air?demo.t-.9*f:-Infinity;demo.touchAt=demo.t-(phase>=4.64?phase-4.64:phase+.56);
      demo.impact=.85;demo.y=-17*lift;demo.vy=air?-130*Math.cos(f*Math.PI):0;
      const code=["KeyA","KeyD","KeyS"][Math.floor(t/5.2)%3];
      demo.trick=air?{code,duration:1,time:f}:null;
      sprite.getContext("2d").clearRect(0,0,120,126);
      drawInto(sprite,()=>Rider.draw(demo,t,0,0,0,0,Gear.resolve(Collection.items,profile.current())));
      const rad=72-20*lift;
      r(x-rad,254,2*rad,5,"#30233e");
      place(sprite,x-132,1,2.2);
      const outfit=Collection.skins[profile.equipped("skin")].name+"  /  "+Collection.boards[profile.equipped("board")].name;
      const active=profile.current();
      const matches=s=>s&&JSON.stringify(active)===JSON.stringify(s.look);
      const caption=message||profile.setups.find(matches)?.name||outfit;
      frame(345,270,208,26,ink,"#514665");Pixels.raw(caption,449,280,cream,1,"center",caption.length>28?0:1);
      profile.setups.forEach((s,i)=>{
        const x=368+i*34,on=matches(s);
        frame(x,298,31,23,on?gold:hot("quick"+i)?"#644978":ink,on?cream:s?mint:"#73628d");
        text(i+1,x+15,306,on?ink:s?mint:dim,1,"center",1);
      });
      place(logo,8,7,.76);
      for(const [a,b] of [[53,31],[258,69],[292,127],[537,100]])spark(a,b,4+Math.round(Math.sin(t*4+a)),cream);
      main.forEach((s,i)=>{
        const id="main"+i,sel=index===i,hover=hot(id);
        const x=32+(sel?6:0),y=100+i*31,c=sel?ink:cream;
        for(let j=0;j<30;j++){
          const u=x-Math.floor(j*.25);
          r(u,y+j,236,1,ink);
          if(j>2&&j<27)r(u+3,y+j,230,1,sel?(j>=24?"#f69936":gold):hover?"#614c83":"#302747");
        }
        if(i===6){spark(x+15,y+15,8,sel?ink:gold);text("LV "+Career.rank(profile.career.xp).level,x+148,y+12,sel?ink:gold,1,"left",1);}
        else icon(i,x+15,y+15,sel?ink:mint);
        text(s,x+34,y+9,c,2,"left",1);
        text(">",x+214,y+9,sel?ink:hover?mint:"#877ba1",2,"center");
      });
      frame(379,15,109,28,"#292143","#65517f");
      text("REKORD",386,26,gold);text(events.record(),480,26,cream,1,"right",1);
      frame(491,15,64,28,"#292143","#65517f");
      Shop.coin(505,29);text(profile.coins,548,26,gold,1,"right");
    }
    function selector(x,y,w,h,label,active){
      frame(x,y,w,h,"#302747",active?gold:"#71608f");
      text("<",x+17,y+h/2-7,mint,2,"center");text(">",x+w-17,y+h/2-7,mint,2,"center");
      text(label,x+w/2,y+h/2-3,cream,1,"center",1);
    }
    function primary(id,x,y,w,h,label){
      frame(x,y,w,h,hot(id)?cream:gold,"#f78a35");
      text(label,x+w/2,y+h/2-7,ink,2,"center",1);
    }
    function modes(){
      const day=Modes.today(),daily=Modes.daily(day),m=Modes.list[mode];
      const scene=mode===4?daily.start:mode===1?v.area:area;
      const stats=mode===4?profile.results.days[day]||Modes.blank():profile.results[m.id];
      Modes.list.forEach(({id,name,color},i)=>{
        const y=59+49*i,on=mode===i;
        frame(22,y,232,44,on?color:hot(id)?"#483963":"#2d2545",on?cream:"#52466b");
        const c=on?ink:color;
        modeIcon(i,44,y+22,c);
        text(name,66,y+15,on?ink:cream,2,"left",1);
        text(">",235,y+15,c,2,"center");
      });
      frame(268,59,350,181,"#27213f",m.color);
      place(previews[mode][scene],274,65,.528);
      r(274,163,338,71,"#27213f");
      r(282,73,109,17,ink);text(Skate.places[scene],336,78,cream,1,"center",1);
      const label=mode===1?"8 baner":(mode===4?"I dag  ":"Rekord  ")+(mode===0?events.record():stats.best);
      r(448,133,156,18,ink);text(label,526,139,m.color,1,"center",1);
      text(m.desc[0],443,169,cream,1,"center",1);
      text(m.desc[1],443,186,dim,1,"center");
      r(282,203,322,1,"#544471");
      const summary=mode===1?"Træning uden coins og rekorder":mode===4?
        Modes.date(day)+"   /   "+stats.attempts+" forsøg   /   "+stats.completed+" i mål":
        stats.attempts+" ture   /   "+stats.crashes+" styrt   /   Bedste kombo "+stats.combo;
      text(summary,443,214,m.color,1,"center");
      if(mode===4){
        frame(268,249,167,42,hot("calendar")?"#654678":"#302747",m.color);
        text("K  Kalender",351,266,cream,1,"center",1);
      }else selector(268,249,167,42,Skate.places[scene],false);
      frame(443,249,175,42,hot("go")?cream:m.color,ink);
      text(mode===1?"Vælg bane":"Start",530,263,ink,2,"center",1);
      const tips=[events.history(),"R kan ændres under indstillinger","På spil ved 0 sek.   /   Fortsæt i op til 15 sek.","50 ms til tidlige tryk   /   80 ms til Perfect Pop","Se medaljer og belønninger i kalenderen"];
      text(tips[mode],320,307,dim,1,"center");
    }
    function modeIcon(i,x,y,c){
      if(i===0){
        for(const s of [-1,1]){disk(x+s*6,y,6,c);disk(x+s*6,y,3,mode===i?gold:"#302747");}
      }else if(i===1){
        l(x-10,y,x+10,y,c,3);l(x-10,y,x-13,y-4,c,3);l(x+10,y,x+13,y-4,c,3);
        disk(x-6,y+5,2,c);disk(x+6,y+5,2,c);
      }else if(i===2){
        disk(x,y+1,10,c);disk(x,y+1,7,mode===i?Modes.list[i].color:"#302747");
        r(x-4,y-12,9,3,c);l(x,y+1,x+4,y-4,c,2);
      }else if(i===3){
        l(x-8,y-8,x+8,y+8,c,5);l(x-8,y+8,x+8,y-8,c,5);
      }else{
        r(x-10,y-8,20,18,c);r(x-7,y-1,14,8,mode===i?Modes.list[i].color:ink);
        for(const a of [-6,4])r(x+a,y-11,3,5,c);
      }
    }
    function calendar(){
      const today=Modes.today(),day=today-offset;
      const result=profile.results;
      const current=result.days[day]||Modes.blank();
      frame(20,56,348,257,"#231e39","#594c78");
      text("Sidste 30 dage",37,70,cream,1,"left",1);
      text("Bedste række  "+result.longest,351,70,mint,1,"right",1);
      for(let i=0;i<30;i++){
        const d=today-i,x=32+(29-i)%6*54,y=89+Math.floor((29-i)/6)*42;
        const stats=result.days[d],rank=Modes.rank(stats?.best||0);
        const c=rank?Modes.medals[rank-1].color:stats?cream:"#9a8dbb";
        frame(x,y,50,38,i===offset?"#5b4576":"#322948",i===offset?gold:hot("day"+i)?cream:"#463a63");
        text(Modes.date(d).slice(0,5),x+25,y+9,c,1,"center");
        if(rank)disk(x+16,y+25,4,c);
        if(stats?.completed){l(x+27,y+25,x+30,y+28,mint,2);l(x+30,y+28,x+37,y+21,mint,2);}
        else if(stats&&!rank)r(x+22,y+24,6,2,dim);
      }
      frame(378,56,242,257,"#26203e","#a37cd4");
      text(offset?Modes.date(day):"I dag",499,69,cream,2,"center");
      text(offset?Skate.places[Modes.daily(day).start]:Modes.date(day),499,91,dim,1,"center");
      const rows=[["Bedste score",current.best],["Forsøg",current.attempts],["I mål",current.completed],
        ["Medalje",Modes.medals[Modes.rank(current.best)-1]?.name||"-"]];
      rows.forEach(([label,value],i)=>{
        text(label,393,111+i*16,dim);text(value,606,111+i*16,mint,1,"right",1);
      });
      r(393,177,212,1,"#594c78");
      text("Point",477,187,dim);text("Coins",605,187,dim,1,"right");
      Modes.medals.forEach((m,i)=>{
        const y=203+17*i;
        disk(397,y+3,4,m.color);text(m.name,408,y,m.color);
        text(m.score,477,y,cream);text("+"+m.coins,606,y,gold,1,"right");
        if(current.best>=m.score){l(554,y+3,557,y+7,mint,2);l(557,y+7,563,y,mint,2);}
      });
      frame(391,272,216,30,hot("dailyStart")?cream:"#ca97ff",ink);
      text("Spil dagens bane",499,283,ink,1,"center",1);
    }
    function course(i,x,y,c){
      const line=(a,b,d,e)=>l(x+a,y+b,x+d,y+e,c,2);
      if(i===0){line(-23,6,23,6);line(-13,-3,13,-3);line(-14,-3,-18,-7);line(14,-3,18,-7);disk(x-9,y,2,c);disk(x+9,y,2,c);}
      if(i===1||i===5){line(-23,-7,4,-7);line(4,-7,24,3);line(-19,-7,-19,7);line(4,-7,4,7);line(21,3,21,7);}
      if(i===2){line(-23,7,0,-6);line(0,-6,0,7);line(-23,7,0,7);line(6,-6,18,-13);line(12,-14,18,-13);line(18,-13,16,-7);}
      if(i===3){for(let j=0;j<4;j++)r(x-22+j*11,y-8+j*4,11,16-4*j,c);}
      if(i===7){line(-22,5,-12,-6);line(-12,-6,9,5);line(9,5,24,-8);}
      if(i===6){line(-23,6,-23,-10);line(-23,-10,23,-10);line(23,-10,23,6);line(-14,4,10,-4);line(3,-6,10,-4);line(10,-4,6,1);}
      if(i===4||i===5){for(let j=0;j<3;j++)r(x-23+j*18,y-2+j%2*4,12,10-j%2*4,c);}
    }
    function careerAction(){
      const c=profile.career;
      if(c.active!==index){
        if(profile.sign(index)){Sound.effect("purchase");change("career",index);}
      }else if(c.contracts[index].step>=4)events.start(index,null,"sponsor");
      else events.start(Skate.courses[index].area,null,"endless");
    }
    function careerLabel(){
      const c=profile.career;
      if(Career.rank(c.xp).level<6)return "Åbner ved level 6";
      if(c.active!==index)return "Vælg "+Career.brands[index].name;
      return c.contracts[index].step>=4?"Spil sponsorbane":"Kør Endless";
    }
    function xp(){
      const c=profile.career,s=profile.progress.stats,rank=Career.rank(c.xp);
      const tasks=c.contracts.reduce((sum,row)=>sum+row.step,0);
      const table=(x,title,rows,color)=>{
        frame(x,63,291,226,"#25203e","#625384");
        text(title,x+15,78,color,2,"left",1);
        rows.forEach(([label,value],i)=>{
          const y=105+i*25;
          r(x+7,y,277,24,i%2?"#312946":"#211b39");
          text(label,x+15,y+9,cream);text(value,x+276,y+9,color,1,"right",1);
        });
      };
      table(24,"XP",[
        ["100 meter","+10"],["Sikret trick","+5"],["Sikret Perfect Pop","+15"],
        ["5-9 tricks i én kombo","+30"],["10 eller flere tricks","+75"],
        ["Mål eller kontrakt","+100"],["Dagens første guld","+200"]
      ],gold);
      table(325,"Din karriere",[
        ["Titel",rank.title],["Level",rank.level+" / 100"],["XP i alt",c.xp],
        ["Kontrakter",tasks+" / 20"],["Ture",s.runs],["Bedste kombo",s.best],["Klarede mål",s.goals]
      ],mint);
      text("Free Skate giver ingen XP. Komboen tæller først, når du sikrer den.",320,305,cream,1,"center");
    }
    function career(){
      frame(419,15,133,28,hot("xpGuide")?"#654678":"#292143","#80688b");
      text("X  XP og statistik",485,26,cream,1,"center");
      const c=profile.career,rank=Career.rank(c.xp);
      const brand=Career.brands[index],row=c.contracts[index],selected=c.active===index;
      frame(23,54,594,57,"#292144","#5c5376");
      text("LV "+rank.level,36,65,gold,2,"left",1);
      text(rank.title,36,89,mint,1,"left",1);
      text(rank.next?rank.current+" / "+rank.next+" XP":"MAX LEVEL",166,66,cream,1,"left",1);
      text(c.xp+" XP I ALT",463,66,dim,1,"right");
      r(165,83,300,14,ink);r(167,85,296*rank.ratio,10,mint);
      for(let j=1;j<10;j++)r(166+j*29.6,84,1,11,ink);
      text("SPONSOR",482,66,dim);
      text(Career.brands[c.active]?.name||"Ingen",482,82,c.active===null?cream:Career.brands[c.active].color,2,"left",1);
      Career.brands.forEach((b,i)=>{
        const y=117+i*45,on=index===i;
        frame(23,y,185,43,on?"#443456":"#26203f",on?b.color:hot("brand"+i)?cream:"#544970");
        for(let j=0;j<=i;j++)l(33+j*4,y+27,39+j*4,y+13,b.color,2);
        text(b.name,57,y+8,b.color,2,"left",1);
        text(b.focus,57,y+28,dim);
        text(c.contracts[i].step+"/5",194,y+12,cream,1,"right");
        if(c.active===i)spark(185,y+29,6,mint);
      });
      frame(214,117,403,178,"#211c37",brand.color);
      text("Kontrakter",227,129,brand.color,1,"left",1);
      text("Belønning",600,129,brand.color,1,"right",1);
      brand.goals.forEach((goal,i)=>{
        const y=143+i*20,done=i<row.step,current=row.step===i;
        r(221,y,389,19,current?"#453557":i%2?"#2d2546":"#251f3d");
        text(done?"+":i+1,231,y+6,done?mint:brand.color,1,"left",1);
        text(goal.label,247,y+6,done?mint:current?cream:dim);
        text(Collection.items[goal.slot][goal.index].name,601,y+6,done?mint:current?gold:dim,1,"right");
      });
      const task=brand.goals[row.step];
      const goal=task?Math.floor(row.value)+" / "+task.target:"Alle mål klaret";
      text(goal,228,254,cream,1,"left",1);
      r(228,270,169,9,ink);r(229,271,167*(task?row.value/task.target:1),7,brand.color);
      const locked=rank.level<6;
      frame(407,248,200,39,locked?"#43365a":hot("sign")?cream:brand.color,ink);
      text(careerLabel(),507,264,locked?cream:ink,1,"center",1);
      text(locked?"Få XP fra distance, sikrede kombos, Perfect Pops og mål.":
        selected?"Sikr komboen for at tælle tricks. En kontrakt giver 100 XP.":
        "Du beholder dine fremskridt og belønninger, når du skifter sponsor.",320,306,dim,1,"center");
    }
    function training(){
      Skate.training.forEach(({name},i)=>{
        const x=25+i%4*149,y=57+Math.floor(i/4)*75,active=i===v.track;
        const c=active?gold:mint;
        frame(x,y,143,70,active?"#43334f":"#262040",active?gold:hot("track"+i)?cream:"#64567c");
        text("0"+(i+1),x+11,y+10,active?gold:dim);
        course(i,x+71,y+23,c);
        text(name,x+71,y+43,active?gold:cream,2,"center",1);
      });
      text(Skate.training[v.track].hint.replace("hold E","hold "+prefs.name("KeyE")),320,207,mint,1,"center",1);
      selector(25,224,210,39,Skate.places[v.area],index===8);
      selector(242,224,156,39,v.kph+" km/t",index===9);
      primary("train",406,224,208,39,"Start træning");
      text(prefs.name("KeyR")+"   Gentag sektion      /      Du starter automatisk igen efter styrt",320,281,cream,1,"center");
      text("Træning giver ingen coins, rekorder eller fremgang i mål.",320,302,dim,1,"center");
    }
    function options(){
      settings.forEach((s,i)=>{
        const y=58+i*34,sel=index===i;
        frame(113,y,414,32,sel?"#48365e":"#2d2546",sel?gold:hot("option"+i)?cream:"#53486a");
        text(s,128,y+14,sel?gold:cream,1,"left",1);
        if(i<2){
          const n=i?v.effects:v.music;
          text(n+"%",318,y+14,cream,1,"right",1);
          text("<",352,y+10,mint,2,"center");text(">",506,y+10,mint,2,"center");
          for(let j=0;j<10;j++)r(371+j*12,y+11,9,13,j<n/10?mint:"#16132e");
        }else{
          const values=[v.shake?"Til":"Fra",document.fullscreenElement?"Til":"Fra","Skift taster  >","Gendan  >",v.slow?"Til":"Fra"];
          text(values[i-2],505,y+14,mint,1,"right",1);
        }
      });
      text(message||(Sound.muted?"Lyd er slået fra. Tryk M for lyd.":"Indstillinger gemmes i denne browser"),320,307,dim,1,"center");
    }
    function bindings(){
      prefs.codes.forEach((code,i)=>{
        const x=25+Math.floor(i/6)*198,y=61+i%6*39,sel=index===i;
        frame(x,y,193,35,sel?"#47375c":"#2c2445",sel?gold:hot("bind"+i)?cream:"#51466b");
        text(prefs.labels[i],x+13,y+14,cream,1,"left",1);
        text(sel&&capture?"Tryk tast":prefs.name(code),x+184,y+14,sel?gold:mint,1,"right",1);
      });
      text(message||(capture?"Tryk en tast eller Esc for at fortryde":"Optagede taster bytter plads. Menuens egne genveje ændres ikke."),320,307,gold,1,"center");
    }
    function draw(t){
      if(page==="main")home(t);
      else{
        Scenery.draw(demo,225,t);
        r(0,0,640,360,"#100d25e6");
        const title={xp:"XP og statistik",career:"Karriere",calendar:"Daily Run",modes:"Vælg spil",training:"Free Skate",settings:"Indstillinger",bindings:"Tastatur"}[page];
        text(title,320,20,"#c4416d",3,"center",1);text(title,320,17,cream,3,"center",1);
        frame(19,15,84,28,hot("menuBack")?"#654678":"#292143","#65517f");
        text("< Tilbage",61,26,cream,1,"center",1);
        ({xp,career,modes,calendar,training,settings:options,bindings})[page]();
      }
      if(page==="main"||page==="settings"){
        const x=page==="main"?307:476;
        frame(x,15,68,28,hot("language")?"#654678":"#292143","#80688b");
        text("DA",x+17,26,Lang.en?dim:mint,1,"center",1);text("/",x+34,26,cream);
        text("EN",x+51,26,Lang.en?mint:dim,1,"center",1);
      }
      r(0,324,640,36,ink);r(0,324,640,2,"#5c4d78");
      const hints={xp:"ESC   Tilbage til sponsorer",career:"PILE   Vælg sponsor      ENTER   Vælg / spil      X   XP      ESC   Tilbage",main:"PILE   Vælg    ENTER   Åbn    1-5   Setup    B   Shop    C   Profil    H   Hjælp    L   Sprog",
        modes:mode===4?"PILE   Spil       K   Kalender       ENTER   Start":"PILE   Spil       Q / E   Miljø       ENTER   Fortsæt",
        calendar:"PILE   Vælg dag      Medaljer giver coins én gang pr. dag      ESC   Tilbage",
        training:"PILE   Vælg       Q / E   Miljø       - / +   Fart       ENTER   Start",
        settings:"OP / NED   Vælg       VENSTRE / HØJRE   Juster       ENTER   Åbn",
        bindings:"PILE   Vælg        ENTER   Skift tast        ESC   Tilbage"};
      text(hints[page],320,339,dim,1,"center");
    }
    return {open,configure,controls,draw,key,career(){
      backFromPause=false;mainIndex=6;change("career",profile.career.active??0);
    },calendar(){
      mode=4;offset=0;backFromPause=false;change("calendar");
    },get page(){return page;},get capture(){return capture;}};
  }
  return {create};
})();

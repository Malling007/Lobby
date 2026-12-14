"use strict";
const Journal=(()=>{
  const {rect:r,text,disk,spark}=Pixels;
  const {frame,hot,button,profile}=Shop;
  const p=profile.progress;
  const cream="#fff5df",gold="#ffdb4f",mint="#6ffbd7",dim="#c8bfde",dark="#15132c";
  const colors=["#ff9b60","#bbe2ff",gold];
  const tabs=["Udfordringer","Medaljer","Statistik"];
  let tab=0,page=0,exit;
  const reward=m=>m.slot?Collection.items[m.slot][m.index].name:"";
  function medal(x,y,tier,on=true){
    const c=on?colors[tier]:"#685a80";
    r(x-7,y-12,6,9,on?"#ea5171":"#554466");r(x+1,y-12,6,9,on?"#c13962":"#473b5e");
    disk(x,y+3,10,dark);disk(x,y+3,8,c);disk(x,y+3,6,on?"#855456":"#302747");
    spark(x,y+3,5,c);
  }
  function select(n){
    Shop.clear();
    tab=(n+3)%3;
    button("closeJournal",582,12,34,29,"Luk",exit);
    tabs.forEach((name,i)=>button("tab"+i,24+198*i,52,194,30,name,()=>select(i)));
    if(tab===1){
      for(const [x,id] of [[225,"prevPage"],[385,"nextPage"]]){
        button(id,x,296,30,22,"Skift side",turn);
      }
    }
  }
  function turn(){page=1-page;}
  function open(close,initial=0){exit=close;page=0;select(initial);}
  function key(k){
    if(["Escape","KeyC"].includes(k))exit();
    if(k==="KeyQ"||k==="ArrowLeft")select(tab-1);
    if(k==="KeyE"||k==="ArrowRight")select(tab+1);
    if(tab===1&&["ArrowUp","ArrowDown","Space"].includes(k))turn();
  }
  function goals(){
    p.active.forEach(({index,value},i)=>{
      const y=90+70*i,g=Progress.goals[i][index],c=[mint,gold,"#ff7399"][i];
      frame(24,y,590,65,"#28213f","#554975");
      r(29,y+5,4,55,c);
      const n=Math.floor(value+1e-8);
      text(["Let","Mellem","Svær"][i],44,y+12,c,1,"left",1);
      text(g.label,119,y+12,cream,1,"left",1);
      Shop.coin(551,y+16);text("+100",597,y+13,gold,1,"right",1);
      r(44,y+34,428,15,dark);
      const fill=Math.floor(424*Math.min(1,value/g.target));
      r(46,y+36,fill,11,c);r(46,y+36,fill,3,"#ffffff66");
      for(let j=1;j<10;j++)r(46+j*42.4,y+36,2,11,"#211c3944");
      text(n+" / "+g.target,596,y+38,c,1,"right",1);
    });
    text("Sikr din kombo for at tælle tricks. Hvert klaret mål giver et nyt.",320,308,dim,1,"center");
  }
  function medals(){
    Progress.medals.slice(10*page,10*page+10).forEach((m,i)=>{
      const x=24+(i%2)*298,y=89+41*Math.floor(i/2),on=p.unlocked.includes(m.name);
      frame(x,y,292,39,on?"#36304d":"#211e36",on?"#796799":"#453a5e");
      medal(x+21,y+18,m.tier,on);
      text(m.name,x+40,y+8,on?colors[m.tier]:cream,1,"left",1);
      text(m.label,x+40,y+23,dim);
      const count=Math.floor(p.stats[m.metric]+1e-8);
      text(on?"Klaret":Math.min(m.target,count)+"/"+m.target,x+282,y+23,on?mint:dim,1,"right");
      if(m.slot)text(reward(m),x+282,y+8,gold,1,"right");
    });
    for(const [x,id,s] of [[225,"prevPage","<"],[385,"nextPage",">"]]){
      frame(x,296,30,22,hot(id)?"#665280":"#37294d","#625283");
      text(s,x+15,300,cream,2,"center");
    }
    text("Side "+(page+1)+" / 2",320,304,cream,1,"center",1);
    ["Bronze","Sølv","Guld"].forEach((str,i)=>text(str,31+i*55,304,colors[i]));
  }
  function stats(){
    const s=p.stats,favorite=Object.entries(p.flips).sort((a,b)=>b[1]-a[1])[0];
    const rows=[
      ["Ture",s.runs],["Styrt",s.crashes],["Distance",s.meters+" m"],["Længste tur",s.run+" m"],
      ["Sikrede point",s.points],["Bedste kombo",s.best],["Længste kombo",s.combo+" tricks"],["Bedste streak",s.streak],
      ["Lufttricks",s.air],["Favorittrick",favorite?.[0]||"-"],["Grindtid",Math.floor(s.grind)+" s"],
      ["Manualtid",Math.floor(s.manual)+" s"],["Perfect pops",s.perfect],["Høje ruter",s.routes],
      ["Klarede mål",s.goals],["Optjente coins",s.coins]
    ];
    rows.forEach(([label,v],i)=>{
      const x=i<8?24:322,y=90+(i%8)*28;
      r(x,y,292,26,i%2?"#27213f":"#322b4d");
      text(label,x+10,y+9,dim);text(v,x+281,y+9,i===15?gold:cream,1,"right",1);
    });
  }
  function draw(){
    r(0,0,640,360,"#101021ec");
    text("MIN PROFIL",25,17,"#bb3764",3,"left",1);text("MIN PROFIL",25,14,cream,3,"left",1);
    medal(403,24,2);text(p.unlocked.length+" / 20 MEDALJER",560,23,gold,1,"right",1);
    frame(582,12,34,29,hot("closeJournal")?"#884261":"#302747","#80688b");
    text("X",599,20,cream,2,"center");
    tabs.forEach((name,i)=>{
      const x=24+198*i;
      frame(x,52,194,30,i===tab?gold:hot("tab"+i)?"#534467":"#26203f",i===tab?"#f69936":"#51446c");
      text(name,x+97,63,i===tab?dark:cream,1,"center",1);
    });
    [goals,medals,stats][tab]();
    r(0,328,640,32,dark);
    text("Q / E   SKIFT FANE        "+(tab===1?"OP / NED   SKIFT SIDE        ":"")+"ESC   TILBAGE",320,340,dim,1,"center");
  }
  return {open,key,draw};
})();

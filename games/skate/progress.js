"use strict";
const Progress=(()=>{
  // Each row is a cycle. Only one goal per row is active at a time.
  const goals=[
    [
      ["Land 5 kickflips","Kickflip",5],["Kør 250 meter","meters",250],
      ["Lav 3 manuals","manuals",3],["Brug 3 ramper","ramps",3],
      ["Land 5 heelflips","Heelflip",5],["Grind i 5 sekunder","grind",5],
      ["Land 5 pop shove-its","Pop Shove-it",5],["Lav 1 perfect pop","perfect",1],
      ["Sikr 5 tricks i én kombo","combo",5],["Hold manual i 5 s i alt","manual",5]
    ],[
      ["Land 10 hop med lufttricks","jumps",10],["Grind i 15 sekunder","grind",15],
      ["Sikr 5000 point i én kombo","best",5000],["Lav 5 perfect pops","perfect",5],
      ["Land 10 gange 360 flip","360 Flip",10],["Kør 500 m på én tur","run",500],
      ["Hold manual i 20 s i alt","manual",20],["Land 3 slags lufttricks i én kombo","variety",3],
      ["Sikr en streak på 10","streak",10],["Sikr 12 tricks i én kombo","combo",12]
    ],[
      ["Sikr 20 tricks i én kombo","combo",20],["Kør 1000 m på én tur","run",1000],
      ["Sikr 20000 point i én kombo","best",20000],["Sikr en streak på 25","streak",25],
      ["Grind i 60 sekunder","grind",60],["Land 4 slags lufttricks i én kombo","variety",4],
      ["Lav 20 perfect pops","perfect",20],["Sikr 30 tricks i én kombo","combo",30],
      ["Hold manual i 60 s i alt","manual",60],["Land 100 hop med lufttricks","jumps",100]
    ]
  ].map(row=>row.map(([label,metric,target])=>({label,metric,target})));
  const medals=[
    ["First Blood","5 tricks i én kombo",0,"combo",5],
    ["On Wheels","Kør 500 m i alt",0,"meters",500],
    ["Air Time","Land 25 lufttricks",0,"air",25],
    ["Balance","10 sek. manual i alt",0,"manual",10],
    ["Take Off","5 perfect pops",0,"perfect",5],
    ["On Fire","Streak på 5",0,"streak",5],
    ["Go Getter","Klar 3 mål",0,"goals",3],
    ["City Rider","Kør 5000 m i alt",1,"meters",5000],
    ["Freestyle","Land 250 lufttricks",1,"air",250],
    ["Steady","90 sek. manual i alt",1,"manual",90],
    ["Sky High","25 perfect pops",1,"perfect",25],
    ["Unbroken","Streak på 20",1,"streak",20],
    ["Mission Pro","Klar 15 mål",1,"goals",15],
    ["World Tour","Besøg 5 miljøer",1,"areas",5,"skin",6],
    ["Marathon","Kør 50000 m i alt",2,"meters",50000],
    ["Combo King","25000 point i én kombo",2,"best",25000,"board",15],
    ["Rail Master","Grind i 300 sek. i alt",2,"grind",300,"board",16],
    ["Untouchable","2000 m på én tur",2,"run",2000,"skin",7],
    ["Collector","Ej de 15 standardboards",2,"boards",15,"board",17],
    ["Legendary","50 tricks i én kombo",2,"combo",50,"skin",8]
  ].map(([name,label,tier,metric,target,slot,index])=>({name,label,tier,metric,target,slot,index}));
  const keys="meters runs crashes points best combo streak grind manual air manuals ramps perfect goals coins areas boards run routes".split(" ");
  const single=new Set(["best","combo","streak","variety"]);
  const num=x=>Number.isFinite(x)&&x>=0?x:0;
  function create(old={}){
    const stats=Object.fromEntries(keys.map(k=>[k,num(old?.stats?.[k])]));
    const flips=Object.fromEntries(Object.entries(old?.flips||{}).map(([k,v])=>[k,num(v)]));
    const areas=[0,1,2,3,4,5,6,7].filter(i=>Array.isArray(old?.areas)&&old.areas.includes(i));
    const active=goals.map((row,i)=>{
      const index=Math.floor(num(old?.active?.[i]?.index))%row.length;
      const goal=row[index];
      return {index,value:goal.metric==="run"?0:Math.min(goal.target,num(old?.active?.[i]?.value))};
    });
    return {stats,flips,areas,active,unlocked:medals.filter(m=>Array.isArray(old?.unlocked)&&old.unlocked.includes(m.name)).map(m=>m.name)};
  }
  function check(data,notify){
    const p=data.progress;
    p.stats.boards=data.board.owned.filter(i=>i<15).length;
    p.stats.areas=p.areas.length;
    for(const m of medals){
      if(data.test?.blocked.includes(m.name))continue;
      if(p.stats[m.metric]+1e-8<m.target||p.unlocked.includes(m.name))continue;
      p.unlocked.push(m.name);
      if(m.slot&&!data[m.slot].owned.includes(m.index))data[m.slot].owned.push(m.index);
      notify(m.name,m);
    }
  }
  function record(data,id,value,notify){
    const p=data.progress,s=p.stats;
    let delta={},bonus=0;
    if(id==="start"){
      s.runs++;
      for(const [i,a] of p.active.entries())if(goals[i][a.index].metric==="run")a.value=0;
    }else if(id==="meter"){
      s.meters++;
      s.run=Math.max(s.run,value);
      delta={meters:1,run:1};
    }else if(id==="area"){
      if(!p.areas.includes(value))p.areas.push(value);
    }else if(id==="crash")s.crashes++;
    else if(id==="ramp"||id==="perfect"){
      delta.ramps=1;
      if(id==="perfect")delta.perfect=1;
    }else if(id==="secured"){
      const {flips,grind,manual,manuals,points,combo,streak,jumps,routes}=value;
      delta={grind,manual,manuals,best:points,combo,streak,jumps,routes,...flips,variety:Object.keys(flips).length};
      for(const [name,n] of Object.entries(flips)){
        p.flips[name]=(p.flips[name]||0)+n;
        s.air+=n;
      }
    }
    for(const key of ["grind","manual","manuals","ramps","perfect","routes"])s[key]+=delta[key]||0;
    for(const key of ["best","combo","streak"])s[key]=Math.max(s[key],delta[key]||0);
    s.points+=delta.best||0;
    p.active.forEach((a,i)=>{
      const row=goals[i],goal=row[a.index],v=delta[goal.metric];
      if(!v)return;
      a.value=single.has(goal.metric)?Math.max(a.value,v):a.value+v;
      if(a.value+1e-8<goal.target)return;
      s.goals++;
      bonus+=100;
      a.index=(a.index+1)%row.length;
      a.value=0;
      notify(goal.label);
    });
    data.coins+=bonus;
    s.coins+=bonus;
    check(data,notify);
    return bonus;
  }
  return {create,goals,medals,record,check};
})();
if(typeof module!=="undefined")module.exports=Progress;

"use strict";
const Modes=(()=>{
  const list=[
    {id:"endless",name:"Endless",color:"#ffdc50",desc:["Kør så langt du kan på ét liv.","Byg kombos og slå din rekord."]},
    {id:"free",name:"Free Skate",color:"#6ffbd7",desc:["Øv tricks uden game over.","Vælg mellem otte træningsbaner."]},
    {id:"time",name:"Time Attack",color:"#ff994c",desc:["90 sekunder. Et styrt koster 3 sek.","Sikr sidste kombo i 15 sek. overtime."],pace:t=>(48-13*2**(-t/30))/.15,interval:3},
    {id:"hard",name:"Hardcore",color:"#ff5973",desc:["38 til 55 km/t. Ét liv. Kortere timing.","24 ekstra linjer og 1,5 x turens coins."],pace:t=>(55-17*2**(-t/30))/.15,interval:3,buffer:.05,grace:.025,pop:.08},
    {id:"daily",name:"Daily Run",color:"#ca97ff",desc:["1500 m på dagens faste bane. Ét liv.","Ubegrænsede forsøg. Ny bane ved midnat."]}
  ];
  const byId=Object.fromEntries(list.map(m=>[m.id,m]));
  byId.sponsor={id:"sponsor",name:"Sponsor",color:"#6ffbd7",pace:()=>32/.15};
  const medals=[
    {name:"Bronze",score:10000,coins:25,color:"#ff9962"},
    {name:"Sølv",score:30000,coins:50,color:"#c4e3ff"},
    {name:"Guld",score:60000,coins:100,color:"#ffdb4f"},
    {name:"Diamant",score:100000,coins:150,color:"#6ffbd7"}
  ];
  const rank=score=>medals.filter(m=>score>=m.score).length;
  const dayMS=86400000;
  function today(now=new Date()){
    return Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/dayMS);
  }
  function date(day){return new Date(day*dayMS).toISOString().slice(0,10).split("-").reverse().join(".");}
  function daily(day){
    let state=(day^0x5ca7e)>>>0;
    const random=()=>{
      state=(state+0x6d2b79f5)>>>0;
      let v=Math.imul(state^(state>>>15),1|state);
      v^=v+Math.imul(v^(v>>>7),61|v);
      return ((v^(v>>>14))>>>0)/4294967296;
    };
    return {start:Math.floor(random()*8),random};
  }
  function blank(){return {attempts:0,completed:0,best:0,combo:0,crashes:0};}
  function restore(saved){
    const data={days:{},longest:0};
    for(const id of ["time","hard","endless","daily","sponsor"])data[id]=blank();
    if(!saved)return data;
    const number=n=>Number.isSafeInteger(n)&&n>=0?n:0;
    function stats(old){
      const entry=blank();
      for(const k of Object.keys(entry))entry[k]=number(old?.[k]);
      return entry;
    }
    for(const id of ["time","hard","endless","daily","sponsor"])data[id]=stats(saved[id]);
    for(const [d,row] of Object.entries(saved.days||{})){
      if(/^\d{1,6}$/.test(d))data.days[d]=stats(row);
    }
    data.longest=number(saved.longest);
    data.last=number(saved.last);data.streak=number(saved.streak);
    return data;
  }
  function begin(data,id,day){
    data[id].attempts++;
    if(id!=="daily")return;
    const row=data.days[day]??=blank();
    row.attempts++;
    for(const d of Object.keys(data.days))if(+d<day-29)delete data.days[d];
  }
  function finish(data,g){
    const row=data[g.mode];
    function update(stats){
      stats.best=Math.max(stats.best,g.score);
      stats.combo=Math.max(stats.combo,g.best);
      stats.crashes+=g.crashes;
      if(g.completed)stats.completed++;
    }
    update(row);
    if(g.mode!=="daily")return 0;
    const entry=data.days[g.day];
    const previous=rank(entry.best);
    if(g.completed&&!entry.completed){
      data.streak=data.last===g.day-1?data.streak+1:1;
      data.last=g.day;
      data.longest=Math.max(data.longest,data.streak);
    }
    update(entry);
    return medals.slice(previous,rank(entry.best)).reduce((n,m)=>n+m.coins,0);
  }
  return {list,byId,medals,rank,today,date,daily,blank,restore,begin,finish};
})();
if(typeof module!=="undefined")module.exports=Modes;

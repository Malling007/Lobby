"use strict";
const Career=(()=>{
  // Each contract tracks one objective at a time. "best" measures a single bank.
  const brands=[
    ["Grit","Grinds og wallrides","#ffbe4a","#30303d",[
      ["Grind i 30 sekunder","grind",30],
      ["Sikr 15 wallrides","walls",15],
      ["4 slags grinds i én kombo","styles",4,true],
      ["25000 point med 3 rails i én kombo","railScore",25000,true]
    ]],
    ["Apex","Ramper og grabs","#ff8351","#fff3d4",[
      ["Sikr 10 grabs","grabs",10],
      ["Sikr 8 Perfect Pops","pops",8],
      ["Land en 720 med grab","air720",1],
      ["3 høje ruter i én kombo","routes",3,true]
    ]],
    ["Static","Tekniske kombos","#da92ff","#532b90",[
      ["Sikr 20 flips","flipCount",20],
      ["Sikr 10 Shift-flips","advanced",10],
      ["5 slags flips i én kombo","variety",5,true],
      ["20 tricks i én kombo","combo",20,true]
    ]],
    ["Roots","Street og manuals","#85efaa","#176254",[
      ["Sikr 10 manuals","manuals",10],
      ["Hold manual i 45 sekunder","manual",45],
      ["5 manuals i én kombo","manuals",5,true],
      ["15000 point med en manual","streetScore",15000,true]
    ]]
  ].map(([name,focus,color,base,goals],id)=>({
    name,focus,color,base,
    goals:[...goals,["Gennemfør sponsorbanen","course",1]].map(([label,metric,target,best],i)=>({
      label,metric,target,best,slot:["board","skin","wheel","skin","board"][i],
      index:[18+id*2,9+id*2,1+id,10+id*2,19+id*2][i]
    }))
  }));
  function rank(xp){
    let level=1;
    while(level<100&&xp>=80+20*level){xp-=80+20*level;level++;}
    const title=level<=5?"Rookie":level<=15?"Amateur":level<=30?"Street Skater":level<=50?"Pro":level<=75?"Elite":"Legend";
    const next=level===100?0:80+20*level;
    return {level,title,next,current:next?xp:0,ratio:next?xp/next:1};
  }
  function restore(old){
    const xp=Number.isSafeInteger(old?.xp)&&old.xp>=0?old.xp:0;
    const active=rank(xp).level>=6&&Number.isInteger(old.active)&&brands[old.active]?old.active:null;
    return {xp,active,contracts:brands.map(({goals},i)=>{
      const saved=old?.contracts?.[i];
      const step=Number.isInteger(saved?.step)&&saved.step>=0&&saved.step<=5?saved.step:0;
      const value=Number.isFinite(saved?.value)&&saved.value>=0&&saved.value<goals[step]?.target?saved.value:0;
      return {step,value};
    })};
  }
  function record(data,id,v,goals,alert){
    const c=data.career;
    let xp=goals*100;
    if(id==="meter"&&v>0&&v%100===0)xp+=10;
    if(id==="gold")xp+=200;
    if(id==="secured")xp+=5*v.combo+(v.combo>=10?75:v.combo>=5?30:0)+15*(v.pops||0);
    const brand=brands[c.active],contract=c.contracts[c.active],task=brand?.goals[contract.step];
    if(task&&(id==="secured"||id==="course")){
      const metrics=id==="course"?{course:Number(v===c.active)}:{
        ...v,flipCount:Object.values(v.flips).reduce((a,b)=>a+b,0),variety:Object.keys(v.flips).length,
        railScore:v.rails>=3?v.points:0,streetScore:v.manuals?v.points:0
      };
      const amount=metrics[task.metric]||0;
      contract.value=task.best?Math.max(contract.value,amount):contract.value+amount;
      if(contract.value+1e-8>=task.target){
        contract.step++;contract.value=0;
        const owned=data[task.slot].owned;
        if(!owned.includes(task.index))owned.push(task.index);
        xp+=100;
        alert(brand.name+"  "+contract.step+"/5",task);
      }
    }
    if(!xp)return;
    const before=rank(c.xp).level;
    c.xp+=xp;
    const after=rank(c.xp);
    if(before<after.level)alert("Level "+after.level,before<6&&after.level>=6?"Sponsorer åbnet":after.title);
  }
  return {brands,rank,restore,record};
})();
if(typeof module!=="undefined")module.exports=Career;

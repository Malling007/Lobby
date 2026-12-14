"use strict";
const Collection=(()=>{
  const gear=typeof module!=="undefined"?require("./gear.js"):Gear;
  const career=typeof module!=="undefined"?require("./career.js"):Career;
  const modes=typeof module!=="undefined"?require("./modes.js"):Modes;
  const progress=typeof module!=="undefined"?require("./progress.js"):Progress;
  // The slot order is permanent because local saves refer to these indices.
  const skins=[
    ["Max",0,"cap","#ffb479","#bd604b","#fff2d4","#d6a4a0","#4e6297","#2b2e59","#ff5440","#a02846","#542339"],
    ["Nova",150,"beanie","#d47e54","#8b463d","#36dbc3","#228995","#382d5c","#211e42","#ff629b","#b62b73","#362239"],
    ["Felix",250,"backwards","#ffd496","#b96848","#f89d35","#b54d50","#285875","#222d51","#54c9f9","#41569b","#a24d39"],
    ["Aya",400,"bun","#f9af84","#bd5542","#a577ff","#6641b8","#393b66","#1e203c","#ffda56","#e7772f","#27213f"],
    ["Rio",600,"curls","#aa5b42","#713441","#f95662","#a32658","#6491bf","#354972","#6ff4b3","#2c8a83","#322134"],
    ["Echo",850,"hood","#f6b783","#a45456","#252343","#101328","#533c88","#292145","#65fff5","#ac40cf","#7042ae"],
    ["Tourist",null,"tourist","#ffb984","#cb7553","#25b9c9","#33729b","#b35a45","#703443","#ffd75c","#c87232","#562945"],
    ["Ghost",null,"ghost","#353265","#151632","#e2fff9","#98dada","#c7f5eb","#628cac","#8bfff6","#9bdce3","#b2ecee"],
    ["Skeleton",null,"skeleton","#fff5d5","#abaeb9","#242036","#151226","#373047","#191729","#fff4cf","#e0ceaa","#eae5cf"]
  ].map(([name,price,style,skin,shadow,shirt,shade,denim,seam,accent,trim,hair])=>
    ({name,price,style,skin,shadow,shirt,shade,denim,seam,accent,trim,hair}));
  const boards=[
    ["Classic",0,"#ff803d","#ffe170","#fcf2d5"],
    ["Ripple",100,"#28cec3","#124485","#edff96"],
    ["Checkmate",125,"#fff8df","#302048","#ff547a"],
    ["Blaze",150,"#ff343a","#ffcd38","#fff4a8"],
    ["Limewire",175,"#b8f450","#244c54","#82ffc3"],
    ["Sakura",200,"#ff92ba","#713168","#fff4e0"],
    ["Bolt",250,"#3868e8","#ffdb37","#ecffff"],
    ["Daybreak",300,"#ff895b","#89236c","#ffdf5b"],
    ["Slime",350,"#382062","#7bff48","#cdff83"],
    ["Orbit",400,"#664fbb","#c07bff","#7afff0"],
    ["Drift",500,"#70f2fd","#215da1","#ffffff"],
    ["Glitch",600,"#fd4796","#41ece5","#332461"],
    ["Viper",700,"#0f403e","#31d56b","#ffe44c"],
    ["Prism",850,"#8649ce","#ff6f94","#52fbfe"],
    ["Gold Rush",1000,"#fec644","#b95a22","#ffffc0"],
    ["Golden Crown",null,"#602d70","#ffda42","#fff2b7"],
    ["Chrome",null,"#436487","#dcf8ff","#a3d8ff"],
    ["Diamond",null,"#402289","#45fffa","#fff2f8"]
  ].map(([name,price,base,accent,wheel],id)=>({name,price,base,accent,wheel,id}));
  const wheels=[{name:"Standard",price:0}];
  career.brands.forEach(({name,base,color,goals},i)=>{
    const lock=j=>({name:name+" "+(j+1)+"/5",label:"Kontrakt "+(j+1)+" hos "+name});
    const add=(j,opts)=>({...opts,name:name+" "+["One","Tee","Hjul","Pro","Legend"][j],price:null,lock:lock(j)});
    skins.push(add(1,{...skins[i],shirt:base,shade:"#392d4d",accent:color}),
      add(3,{...skins[i+2],shirt:color,shade:base,denim:base,accent:"#fffaca",trim:color}));
    boards.push(add(0,{id:goals[0].index,base,accent:color,wheel:"#fff3d4"}),
      add(4,{id:goals[4].index,base:color,accent:"#241833",wheel:"#ffd457"}));
    wheels.push(add(2,{color}));
  });
  const items={skin:skins,board:boards,wheel:wheels};
  gear.extend(items);
  function pattern(b,x,y){
    if(b.print||b.decals?.length){const col=gear.pixel(b,x,y);if(col)return col;}
    const u=x+26,v=y+6;
    let mark=false;
    if(b.id>=18){
      const shape=[Math.abs(x)%9<4,Math.abs(y)+Math.abs(x%15)<7,(u+v*2)%12<5,Math.abs(y-4*Math.sin(x*.48))<3][Math.floor((b.id-18)/2)];
      return b.id%2&&(Math.abs(x)<3||Math.abs(x)>21)?"#fff0a4":shape?b.accent:b.base;
    }
    switch(b.id){
      case 0:mark=Math.abs(x)<5;break;
      case 1:mark=(Math.floor(2*Math.sin(x*.45))+v)%6<2;break;
      case 2:mark=(Math.floor(u/4)+Math.floor(v/4))%2;break;
      case 3:mark=u%13>Math.abs(y)*1.6;break;
      case 4:mark=(u+v*2)%9<3;break;
      case 5:mark=Math.abs(x%13)<2||Math.abs(y)<2&&Math.abs(x%13)<5;break;
      case 6:mark=Math.abs(x+y*1.6-(y>0?3:-3))<4;break;
      case 7:mark=y>0?y%3!==0:x*x+y*y<45;break;
      case 8:mark=y<Math.sin(x*.7)*3;break;
      case 9:mark=x*x+y*y<27||Math.abs(x*.22+y)<1.1;break;
      case 10:mark=(Math.abs(x)+y+12)%9<4;break;
      case 11:mark=(u*7+Math.floor(v/3)*17)%31<13;break;
      case 12:mark=Math.abs(y-4*Math.sin(x*.3))<2;break;
      case 13:return [b.base,b.accent,b.wheel,"#fff488"][Math.floor((u+v)/5)%4];
      case 15:mark=Math.abs(x)<=10&&y<=4&&y>=Math.abs((Math.abs(x)+2)%5-2)*3-5||Math.abs(x)>19;break;
      case 16:return [b.base,"#7da8d9",b.accent,"#fafaff","#a3b8c2",b.base][Math.floor((u+2*v)/3)%6];
      case 17:mark=Math.abs((u+1)%13-6)+Math.abs(y)<6&&Math.abs((u+1)%13-6)+Math.abs(y)>1;break;
      case 14:mark=(Math.abs(x)+Math.abs(y))%10<3;break;
    }
    return mark?b.accent:b.base;
  }
  const key="skate.collection.1";
  function profile(storage,developer) {
    let saved={};
    try{saved=JSON.parse(storage.getItem(key))||{};}catch{}
    const data={coins:Number.isSafeInteger(saved.coins)&&saved.coins>=0?saved.coins:0};
    for(const slot of Object.keys(items)){
      const purchases=saved[slot]?.owned;
      const owned=items[slot].map((_,i)=>i).filter(i=>!i||Array.isArray(purchases)&&purchases.includes(i));
      data[slot]={owned,selected:0};
    }
    data.progress=progress.create(saved.progress);
    data.career=career.restore(saved.career);
    data.results=modes.restore(saved.results);
    const tools=developer?SkateDeveloper.create(data,saved,items,developer.fresh):null;
    const notices=[];
    const notify=(label,medal)=>notices.push({label,medal});
    const alert=(title,item)=>notices.push({title,label:typeof item==="string"?item:items[item.slot][item.index].name+" +100 XP"});
    let persistent=!!storage;
    function save(){
      try{storage.setItem(key,JSON.stringify(data));persistent=true;}
      catch{persistent=false;}
    }
    const wardrobe=gear.wardrobe(data,saved,items,()=>career.rank(data.career.xp).level,()=>{
      progress.check(data,notify);save();
    });
    for(const key of Object.keys(items)){
      const id=saved[key]?.selected;
      if(wardrobe.owned(key,id))data[key].selected=id;
    }
    progress.check(data,notify);
    if(notices.length)save();
    return {
      progress:data.progress,notices,save,results:data.results,career:data.career,tools,
      get sponsorsOpen(){return data.test?.all||career.rank(data.career.xp).level>=6;},
      courseOpen(i){return data.test?.all||data.career.contracts[i].step>=4;},
      isLocked: (slot,i)=>gear.forced(data,slot,i)===false,
      get coinLabel(){return data.test?.unlimited?"MAX":data.coins;},
      dailyRank(day){return data.test?.all&&day===modes.today()?modes.medals.length:modes.rank(data.results.days[day]?.best||0);},
      sign(i){
        if(!Number.isInteger(i)||!career.brands[i]||!this.sponsorsOpen)return false;
        data.career.active=i;save();return true;
      },
      begin(g){
        if(g.practice)return;
        g.xpStart=data.career.xp;
        modes.begin(data.results,g.mode,g.day);
        this.record("start");
      },
      finish(g){
        if(g.recorded||g.practice)return 0;
        g.recorded=true;
        const gold=g.mode==="daily"&&modes.rank(data.results.days[g.day].best)<3&&modes.rank(g.score)>=3;
        const bonus=modes.finish(data.results,g);
        if(gold)career.record(data,"gold",null,0,alert);
        if(g.course&&g.completed)career.record(data,"course",g.contract,0,alert);
        data.coins+=bonus;data.progress.stats.coins+=bonus;
        save();
        return bonus;
      },
      record(id,value){
        const before=notices.length;
        const bonus=progress.record(data,id,value,notify);
        career.record(data,id,value,bonus/100,alert);
        if(id!=="meter"||value%25===0||notices.length!==before)save();
        return bonus;
      },
      get coins(){return data.coins;},
      get persistent(){return persistent;},
      equipped:slot=>data[slot].selected,
      ...wardrobe,owns:wardrobe.owned,
      earn(n){
        if(!Number.isSafeInteger(n)||n<=0)return;
        data.coins+=n;data.progress.stats.coins+=n;
        save();
      },
      use(slot,i){
        return Object.hasOwn(items,slot)&&wardrobe.commit(gear.change(wardrobe.current(),slot,i));
      }
    };
  }
  return {profile,items,skins,boards,wheels,pattern};
})();
if(typeof module!=="undefined")module.exports=Collection;

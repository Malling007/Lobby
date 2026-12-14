"use strict";
const Gear=(()=>{
  const palette=["","#fff0cc","#ffbf37","#fa593c","#ef5997","#ac76fc","#446ae6","#42dcef","#50e3ab","#448353","#77473c","#26203c"];
  const colors=["#ff6852","#9175fa","#23cca6","#ffe062","#f65a97","#65caff","#eacc8b","#415078","#dedfec","#4b2371"];
  const rarity=["#b6b4c9","#68ed9e","#59baff","#c991ff","#ffcb45","#ff597d"];
  const grades=["Common","Uncommon","Rare","Epic","Legendary","Exclusive"];
  const tier=item=>item.price===null?5:item.price>=1200?4:item.price>=600?3:item.price>=300?2:item.price>=150?1:0;
  const dark=c=>"#"+[1,3,5].map(k=>Math.round(parseInt(c.slice(k,k+2),16)*.55).toString(16).padStart(2,"0")).join("");
  const apparel=["hair","hat","top","pants","shoes"];
  const personal=["tone",...apparel,"eyes","ears","neck","bag"];
  const effects=["sparks","fire","trail","dust","pop","lightning","stars"];
  const paint=["hair","hat","top","pants","shoes","eyes","ears","neck","bag","grip","bolt","wheel","truck","sticker","sticker2","sticker3",...effects];
  const stickers=["sticker","sticker2","sticker3"];
  const inventory=slot=>stickers.includes(slot)?"sticker":slot;
  function extend(items){
    const basic=(name="Standard")=>({name,price:0,kind:"default"});
    function series(names,kinds){
      return names.split("|").map((name,i,a)=>{
        const id=i+1,seriesIndex=Math.floor(i/10);
        const c=colors[(i*3+1+seriesIndex)%10],last=a.length>=8&&i===a.length-1;
        return {name,id,kind:kinds[i%kinds.length],color:c,detail:colors[(i+4+seriesIndex*3)%10],
          level:last?12:a.length>=8&&i===a.length-2?4:1,
          price:last?1450:i===0?0:[75,100,150,225,300,450,650,850][(i-1)%8]};
      });
    }
    function slot(key,names,kinds,def){
      items[key]=[basic(def),...series(names,kinds)];
    }
    items.tone=[basic(),...["#ffdfc6","#f7c791","#e7985f","#c37954","#9a573b","#713e32","#4c302c"].map((color,i)=>({name:"Tone "+(i+1),color,price:0}))];
    slot("hair","Crop|Shag|Buzz|Curls|Bun|Mohawk|Braids|Ponytail|Afro|Spikes",["crop","shag","buzz","curls","bun","mohawk","braids","pony","afro","spikes"]);
    slot("hat","Flat Cap|Indigo Knit|Flip Cap|Bucket|Bandana|Panel Cap|Ice Beanie|Night Cap|Safari|Street Tie|Racer|Rib Knit|Backspin|Dune|Oni Band",["cap","beanie","backwards","bucket","bandana"]);
    items.hat.push({name:"Bare",kind:"bare",price:0});
    slot("top","Mono Tee|Big Logo|Cozy Hood|Varsity|Ring Tee|Wide Tee|Cloud Hood|Track Zip|Bolt Tee|Box Tee|Club Hood|Road Coat|Arc Tee|Jumbo|Night Hood|Wind Zip|Team Tee|Big Check|Volt Hood|Denim|Grid Tee|Drift Tee|Rider Hood|Moto Zip|Wave Tee|Baggy Tee|Peak Hood|City Coat|Tiger Tee|Crown XL",["tee","wide","hood","jacket"]);
    slot("pants","Raw Denim|Sand Cargo|Shorts|Joggers|Baggy|Ink Jeans|Dock Cargo|Cutoffs|Track|Wide Fit|Acid Jeans|Trek Cargo|Sun Shorts|Sport|Mega Fit|Rip Jeans|Tech Cargo|Pro Shorts|Dash|Royal Fit",["jeans","cargo","shorts","jog","baggy"]);
    slot("shoes","Classic Low|Pro High|Skate One|Retro Low|Moon High|Grip Pro|Street Low|Court High|Slip On|Club Low|Ace High|Glider|Dash Low|Air High|Legend",["low","high","skate"]);
    slot("eyes","Shades|Visor|Rounds|Mirror",["square","visor","round","mirror"],"None");
    slot("ears","Studio|Bass|Hi Fi|Arcade",["phones"],"None");
    slot("neck","Chain|Beads|Medallion",["chain","beads","coin"],"None");
    slot("bag","Day Pack|Mini Bag|Hiker|Jet Pack",["pack","mini","pack","jet"],"None");
    slot("grip","Speckle|Slashes|Split|Checker|Rings|Grid|Fade|Flames|Wave|Nebula",["grip"]);
    slot("truck","Silver|Onyx|Gold|Copper|Chrome|Cobalt|Frost|Platinum",["truck"]);
    ["#cdd7e9","#19192c","#ffd651","#da7043","#f1fbff","#447bfe","#70ebfd","#edbaef"].forEach((c,i)=>items.truck[i+1].color=c);
    items.bolt=[basic(),{name:"Custom",color:"#ffdc50",price:50}];
    slot("sticker","Skull|Bolt|Heart|Star|Eye|Alien|Arrow|Cross|Cherry|Smile|Moon|Paw|Sk8|Crown|Ghost|Flame|Gem|Cactus|Fish|Sun|Mushroom|Dice|Face|X|Rocket",["decal"],"None");
    items.sticker2=items.sticker3=items.sticker;
    for(const [i,names] of ["Flash|Aurora|Comet","Blaze|Plasma","Ribbon|Prism","Cloud|Burst","Nova|Halo","Surge|Fork","Glow|Orbit"].entries()){
      slot(effects[i],names,["fx"],i===0||i===3?"Standard":"Off");
      items[effects[i]].slice(1).forEach((o,j)=>{o.price=[150,475,1350][j];o.level=[1,3,10][j];o.color=colors[(i+3*j)%10];});
    }
    items.sparks.push(basic("Off"));items.dust.push(basic("Off"));
    for(const o of series("Mint|Bolt|Cream|Cherry|Night|Ocean|Candy|Smoke|Ice|Cloud|Acid|Punch|Gold|Onyx|Cosmic",["wheel"])){
      items.wheel.push({...o,name:o.name+" 54",ring:o.id%3});
    }
    for(const o of series("Orbit 2|Tide|Freight|Ember|Rise|Sidewinder|Zebra|Dots|Pop Art|Sunset|Photon|Rose|Flare|Checker X|Vortex|Dash|Magma|Peak|Fractal|Monarch",["deck"])){
      items.board.push({...o,id:items.board.length,print:o.id,base:o.color,accent:o.detail,wheel:"#ffe9bf"});
    }
    // A legacy outfit also grants wearable parts. Their IDs follow the original skin order.
    for(const key of apparel)items.skin.forEach((s,i)=>{
      if(s.style==="ghost"||s.style==="skeleton")return;
      const kinds={hair:["bun","curls"].includes(s.style)?s.style:"crop",hat:({tourist:"bucket",bun:"bare",curls:"bare"})[s.style]||s.style,
        top:s.style==="hood"?"hood":"tee",pants:"jeans",shoes:"low"};
      items[key].push({source:i,kind:kinds[key],name:s.name,price:null,
        color:s[({top:"shirt",pants:"denim",hair:"hair"})[key]||"accent"],detail:s.trim,
        lock:{name:s.name,label:"Outfit / "+s.name}});
    });
  }
  function change(look,slot,i){
    const next={...look,colors:{...look.colors},[slot]:i};
    delete next.colors[slot];
    if(slot==="skin")for(const part of personal){next[part]=0;delete next.colors[part];}
    return next;
  }
  function forced(data,slot,id){
    if(!data.test||!id)return;
    return data.test.items[inventory(slot)+":"+id]??(data.test.all?true:undefined);
  }
  function wardrobe(data,saved,items,level,save){
    const keys=Object.keys(items);
    const valid=(slot,id)=>Number.isInteger(id)&&!!items[slot]?.[id];
    function owned(slot,id,skin){
      if(!valid(slot,id))return false;
      const override=forced(data,slot,id);
      if(override!==undefined)return override;
      const item=items[slot][id];
      return item.source!=null?(item.source===skin||data.skin.owned.includes(item.source)):
        item.price===0||data[inventory(slot)].owned.includes(id);
    }
    function cleanColors(colors){
      return Object.fromEntries(paint.filter(k=>Number.isInteger(colors?.[k])&&palette[colors[k]]).map(k=>[k,colors[k]]));
    }
    function sanitize(input){
      return {...Object.fromEntries(keys.map(k=>[k,owned(k,input?.[k])?input[k]:0])),colors:cleanColors(input?.colors)};
    }
    data.colors=cleanColors(saved.colors);
    data.setups=Array.from({length:5},(_,i)=>{
      const s=saved.setups?.[i];
      return s&&typeof s.name==="string"&&s.look?{name:s.name.slice(0,16),look:sanitize(s.look)}:null;
    });
    function current(){
      return {...Object.fromEntries(keys.map(k=>[k,data[k].selected])),colors:{...data.colors}};
    }
    function quote(look){
      let cost=0,locked=null;
      const cart=new Set();
      for(const k of keys){
        const id=look[k];
        if(!valid(k,id))return {cost:0,locked:k,count:0};
        if(owned(k,id,look.skin))continue;
        const item=items[k][id],tag=inventory(k)+id;
        if(forced(data,k,id)===false||item.price===null||item.level>level()){locked??=k;continue;}
        if(!cart.has(tag)){cart.add(tag);if(!data.test?.unlimited)cost+=item.price;}
      }
      return {cost,locked,count:cart.size};
    }
    function commit(look){
      const {cost,locked}=quote(look);
      if(locked||cost>data.coins)return false;
      data.coins-=cost;
      for(const k of keys){
        if(!owned(k,look[k],look.skin))data[inventory(k)].owned.push(look[k]);
        data[k].selected=look[k];
      }
      data.colors=cleanColors(look.colors);save();return true;
    }
    function saveSet(i,name){
      if(!Number.isInteger(i)||i<0||i>=5||typeof name!=="string"||!name.trim())return false;
      data.setups[i]={name:name.trim().slice(0,16),look:current()};save();return true;
    }
    const loadSet=i=>Number.isInteger(i)&&!!data.setups[i]&&commit(data.setups[i].look);
    return {owned,current,quote,commit,saveSet,loadSet,setups:data.setups};
  }
  const motifs=[
    "0e1f150e0a","040c1f0602","0a1f1f0e04","041f0e0a11","000e150e00",
    "0e1f150e04","04021f0204","04041f0404","0605091b1b","111100110e",
    "0e1818190e","15000e1f0e","0e0a0e0a0e","151b1f1f00","0e1f151f15",
    "04060b1f0e","0e15110a04","0415171c04","011d1f1d01","150e1f0e15",
    "0e1f1f0404","1f1115151f","1f151f110e","110a040a11","040e0e1f0a"
  ].map(s=>s.match(/../g).map(a=>parseInt(a,16)));
  function pixel(b,x,y,top=false){
    const u=x+26,v=y+6;
    if(top){
      if((Math.abs(x)===15||Math.abs(x)===18)&&Math.abs(y)===3)return b.bolt;
      const masks=[false,(u*7+v*13)%11===1,(u+v)%13<3,x<0,(Math.floor(u/4)+Math.floor(v/4))%2,
        Math.floor(Math.hypot(x,y))%5===0,u%6===0||v%6===0,(u*13+v*11)%53<u,y<4*Math.sin(x*.48),Math.abs(y-4*Math.sin(x*.28))<2,(u*v+v)%9<2];
      return masks[b.grip]?b.gripColor:"#332d47";
    }
    for(const sticker of b.decals||[]){
      const dx=x-sticker.x,dy=y-sticker.y;
      if(Math.abs(dx)>3||Math.abs(dy)>3)continue;
      if(motifs[sticker.id-1][dy+2]&(1<<(dx+2)))return sticker.color;
      if(Math.abs(dx)+Math.abs(dy)<6)return "#251739";
    }
    const n=b.print;
    if(!n)return null;
    const marks=[Math.hypot(x,y)%9<4,y>4*Math.sin(x*.32),u%8<3,x%9>y,
      y<Math.abs(x)-9,(v+Math.round(4*Math.sin(x*.5)))%6<3,(u+v*2)%7<3,(x%6)**2+(y%5)**2<6,
      Math.abs(x)+Math.abs(y)<13,y===0||y>2,u%7===1||v===5,Math.abs(y)<Math.cos(x)*3+2,
      Math.abs(x*y)%13<5,(Math.floor(u/5)+Math.floor(v/4))%2,Math.floor(Math.hypot(x,2*y))%6<3,
      (u+v*3)%11<4,Math.sin(x*.8+y)>.25,y>Math.abs(x%10)-5,(u^v)%5<2,Math.abs(y)+Math.abs(x%11-4)<6];
    return marks[n-1]?b.accent:b.base;
  }
  function resolve(items,look){
    const item=k=>items[k][look[k]||0];
    const color=(k,fallback)=>palette[look.colors?.[k]]||item(k).color||fallback;
    const base=item("skin"),shirt=color("top",base.shirt),denim=color("pants",base.denim),tone=color("tone",base.skin);
    const outfit={...base,skin:tone,shadow:look.tone?dark(tone):base.shadow,shirt,denim,hair:color("hair",base.hair),
      shade:shirt===base.shirt?base.shade:dark(shirt),seam:denim===base.denim?base.seam:dark(denim)};
    const deck={...item("board"),wheel:color("wheel",item("board").wheel),ring:item("wheel").ring,
      truck:color("truck","#b6b4cb"),bolt:color("bolt","#aca3b6"),grip:look.grip||0,gripColor:color("grip","#9d94b3"),
      decals:stickers.map((k,i)=>({id:look[k],x:12*(i-1),y:0,color:color(k)})).filter(s=>s.id)};
    return {outfit,deck,look,item,color};
  }
  return {forced,extend,personal,apparel,effects,paint,stickers,change,resolve,pixel,motifs,wardrobe,palette,rarity,tier,grades,dark};
})();
if(typeof module!=="undefined")module.exports=Gear;

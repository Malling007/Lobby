"use strict";
const Shop=(()=>{
  const {rect:r,line:l,text,disk,layer,place,spark,drawInto}=Pixels;
  const dark="#15132c",cream="#fff5dd",gold="#ffdb4f",mint="#6ffbd7",dim="#c6bbde",pink="#ff7191";
  const main=document.querySelector("main");
  let store;
  try {store=SkatePlatform.storage;} catch{}
  const profile=Collection.profile(store,SkatePlatform.developer),items=Collection.items;
  let hit=[];
  function button(id,x,y,w,h,label,fn,disabled=false){
    const el=document.createElement("button");
    el.style.cssText="left:"+x/6.4+"%;top:"+y/3.6+"%;width:"+w/6.4+"%;height:"+h/3.6+"%";
    el.setAttribute("aria-label",Lang.t(label));el.id=id;el.disabled=disabled;
    el.onclick=e=>{el.blur();fn(e);};main.appendChild(el);hit.push(el);
  }
  function hot(id){
    const el=document.getElementById(id);
    return el&&(el.matches(":hover")||el.matches(":focus-visible"));
  }
  function clear(){for(const el of hit)el.remove();hit=[];}
  function coin(x,y){
    disk(x,y,7,dark);disk(x,y,6,"#ef8337");disk(x,y-1,5,gold);
    disk(x,y-1,3,"#fb9c2f");r(x-1,y-4,2,7,"#ffec7d");r(x-3,y-5,3,1,cream);
  }
  function frame(x,y,w,h,body,edge){
    r(x,y+2,w,h-4,dark);r(x+2,y,w-4,h,dark);
    r(x+2,y+2,w-4,h-4,edge);r(x+4,y+4,w-8,h-8,body);
  }
  const groups=[
    ["skins","Skatere",["skin","tone","hair"]],
    ["clothes","Tøj",["top","pants","shoes","hat"]],
    ["boards","Boards",["board","grip","truck","wheel","bolt",...Gear.stickers]],
    ["access","Accessories",["eyes","ears","neck","bag"]],
    ["effects","Effekter",Gear.effects]
  ];
  const labels={skin:"Outfits",tone:"Hudfarve",hair:"Hår",hat:"Hovedbeklædning",top:"Overdele",pants:"Bukser",shoes:"Sko",
    board:"Deck",grip:"Griptape",truck:"Trucks",wheel:"Hjul",bolt:"Bolte",sticker:"Sticker / Tail",sticker2:"Sticker / Midt",sticker3:"Sticker / Nose",
    eyes:"Briller",ears:"Høretelefoner",neck:"Halskæder",bag:"Rygsække",
    sparks:"Grindgnister",fire:"Flammer",trail:"Neonspor",dust:"Landingsstøv",pop:"Perfect Pop",lightning:"Kombo / Lyn",stars:"Manual / Stjerner"};
  const poses=["Cruise","Kickflip","Grind","Indy Grab","Manual","Perfect Pop","Kombo","Landing","Underside","Overside"];
  const demo=new Skate.Game(()=>.5,undefined,0,{track:0,kph:28}),preview=layer(126,115,()=>{});
  const wrap=(v,n)=>((v%n)+n)%n;
  let group,slot,look,kit,ownedOnly,exit,page,pose,toast="",sets=false,index=0,input=null,categories=false,cursor=0;
  const ids=()=>items[slot].map((_,i)=>i).filter(i=>!ownedOnly||profile.owns(slot,i));
  const shown=()=>ids().slice(page*9,page*9+9);
  const pages=()=>Math.ceil(ids().length/9);
  const item=()=>items[slot][look[slot]];
  const label=()=>Lang.t(labels[slot]);
  const paintable=()=>Gear.paint.includes(slot)&&(!Gear.stickers.includes(slot)||look[slot])&&
    (!Gear.effects.includes(slot)||item().kind==="fx")&&(!["bag","ears","neck","eyes","grip","bolt","truck","wheel"].includes(slot)||look[slot])&&item().kind!=="bare";
  function refresh(){
    kit=Gear.resolve(items,look);toast="";controls();
  }
  function moveTo(k){
    categories=false;slot=k;page=Math.max(0,Math.floor(ids().indexOf(look[k])/9));
    pose=group===2?(k==="grip"||k==="bolt"?9:8):group===4?[2,0,1,7,5,6,4][Gear.effects.indexOf(k)]:0;
    refresh();
  }
  function tab(i){group=wrap(i,groups.length);moveTo(groups[group][2][0]);}
  function sub(d){const list=groups[group][2];moveTo(list[wrap(list.indexOf(slot)+d,list.length)]);}
  function choose(i){
    if(look[slot]!==i||slot==="skin")look=Gear.change(look,slot,i);
    if(slot==="hair"&&i&&!look.hat)look.hat=items.hat.findIndex(o=>o.kind==="bare"&&o.price===0);
    page=Math.floor(ids().indexOf(i)/9);refresh();
  }
  function paint(i){if(paintable()){look.colors[slot]=i;refresh();}}
  function turn(d){page=wrap(page+d,pages());controls();}
  function reset(){look=profile.current();moveTo(slot);}
  function open(close,owned=false,setup){
    exit=close;ownedOnly=owned;look=profile.current();sets=false;index=0;tab(0);
    if(Number.isInteger(setup)){index=setup;openSets();}
  }
  function action(){
    const q=profile.quote(look);
    if(q.locked)return Lang.t("Låst")+" / "+Lang.t(labels[q.locked]);
    if(q.cost>profile.coins)return Lang.t("Mangler")+" "+(q.cost-profile.coins);
    return q.cost?Lang.t("Køb og brug")+"  "+q.cost:Lang.t("Brug");
  }
  function apply(){
    const q=profile.quote(look);
    if(q.locked){group=groups.findIndex(g=>g[2].includes(q.locked));moveTo(q.locked);return;}
    if(!profile.commit(look)){toast=action();return;}
    Sound.effect(q.cost?"purchase":"switch");refresh();toast=Lang.t("Gemt");
  }
  const setName=i=>profile.setups[i]?.name||"Setup "+(i+1);
  function openSets(){categories=false;sets=!sets;toast="";controls();}
  function load(i){
    if(profile.loadSet(i)){look=profile.current();sets=false;tab(0);toast=Lang.t("Valgt")+" "+setName(i);}
  }
  function saveOptions(){
    const q=profile.quote(look);
    const changed=JSON.stringify(look)!==JSON.stringify(profile.current());
    const blocked=!!(q.locked||q.cost);
    const label=blocked?"Tilbage til shoppen":profile.setups[index]?
      (changed?"Brug og overskriv":"Overskriv setup"):(changed?"Brug og gem":"Gem setup");
    const hint=q.locked?"Låst udstyr i din prøve":q.cost?"Køb udstyret i shoppen først":"Gemmer også farver og effekter";
    return {changed,blocked,label,hint};
  }
  function saveName(){
    const {changed,blocked}=saveOptions();
    if(blocked)return openSets();
    const name=input.value.trim().replace(/[^a-zA-Z0-9ÆØÅæøå .+-]/g,"").trim();
    if(!name){toast=Lang.t("Vælg et navn");return;}
    if(changed&&!profile.commit(look))return;
    if(profile.saveSet(index,name)){Sound.effect("switch");controls();toast=Lang.t("Gemt")+" "+name;}
    else toast=Lang.t("Vælg et navn");
  }
  function setControls(){
    for(let i=0;i<5;i++){
      button("set"+i,55,96+37*i,243,34,setName(i),()=>{index=i;toast="";controls();});
      button("load"+i,299,96+37*i,75,34,Lang.t("Brug")+" "+setName(i),()=>load(i),!profile.setups[i]);
    }
    input=document.createElement("input");input.id="setName";input.maxLength=16;
    input.setAttribute("aria-label",Lang.t("Navn"));input.value=setName(index);
    input.addEventListener("keydown",e=>{
      e.stopPropagation();
      if(e.key==="Enter")saveName();
      if(e.key==="Escape")input.blur();
    });
    main.appendChild(input);hit.push(input);
    button("saveSet",397,199,187,34,saveOptions().label,saveName);
    button("closeSets",528,59,61,26,"Tilbage",openSets);
  }
  function toggleCategories(){
    categories=!categories;cursor=groups[group][2].indexOf(slot);controls();
  }
  function previewNext(){
    pose=group===2&&pose>=8?17-pose:(pose+1)%poses.length;
  }
  function controls(){
    clear();
    if(sets)return setControls();
    button("shopClose",586,10,37,29,"Luk",exit);
    button("sets",319,10,111,29,"Mine setups",openSets);
    groups.forEach(([id,name],i)=>button(id,16+i*122,45,120,28,name,()=>tab(i)));
    button("categories",265,79,319,25,"Kategori",toggleCategories);
    if(categories){
      groups[group][2].forEach((k,i)=>button("category-"+k,226+i%2*199,107+Math.floor(i/2)*41,197,39,labels[k],()=>moveTo(k)));
    }
    button("previewGear",20,80,194,163,"Næste visning",previewNext);
    for(const d of [-1,1]){
      const prev=d<0;
      button(prev?"subPrev":"subNext",prev?226:586,79,37,25,prev?"Forrige kategori":"Næste kategori",()=>sub(d));
      button(prev?"posePrev":"poseNext",prev?21:180,245,33,24,prev?"Forrige visning":"Næste visning",()=>{pose=wrap(pose+d,poses.length);});
      if(!categories&&pages()>1)button(prev?"prevGear":"nextGear",prev?227:581,248,40,22,prev?"Forrige side":"Næste side",()=>turn(d));
    }
    button("resetGear",20,300,194,22,"Nulstil prøve",reset);
    if(categories)return;
    shown().forEach((id,j)=>button("pick"+id,226+j%3*133,107+Math.floor(j/3)*47,131,45,items[slot][id].name,()=>choose(id)));
    if(paintable())Gear.palette.forEach((c,i)=>button("color"+i,22+i*16,277,16,20,Lang.t("Farve")+" "+i,()=>paint(i)));
    button("buy",423,279,200,40,action(),apply);
  }
  function key(k){
    if(sets){
      if(k==="Escape"||k==="KeyS")return openSets();
      if(k==="ArrowUp"||k==="ArrowDown"){index=wrap(index+(k==="ArrowUp"?-1:1),5);controls();}
      if(k==="Enter")load(index);
      if(k==="KeyN"){input.focus();input.select();}
      return;
    }
    if(k==="KeyG")return toggleCategories();
    if(categories){
      const list=groups[group][2];
      if(k==="Escape")return toggleCategories();
      if(k==="Enter"||k==="Space")return moveTo(list[cursor]);
      const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-2,ArrowDown:2}[k];
      if(d){cursor=wrap(cursor+d,list.length);return;}
    }
    if(k==="Escape"||k==="KeyB")return exit();
    if(k==="KeyS")return openSets();
    if(k==="KeyR")return reset();
    if(k==="KeyQ"||k==="KeyE")return tab(group+(k==="KeyQ"?-1:1));
    if(k==="KeyA"||k==="KeyD")return sub(k==="KeyA"?-1:1);
    if(k==="PageDown"||k==="PageUp")return turn(k==="PageDown"?1:-1);
    if(k==="KeyV")return previewNext();
    if(k==="KeyC")paint(((look.colors[slot]||0)+1)%Gear.palette.length);
    if(k==="Space"||k==="Enter")return apply();
    const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-3,ArrowDown:3}[k],list=ids();
    if(d)choose(list[wrap(list.indexOf(look[slot])+d,list.length)]);
  }
  function deckArt(deck,x,y,scale,top){
    const dot=(i,j,c)=>r(x+i*scale,y+j*scale,scale,scale,c);
    for(let i=-26;i<=26;i++){
      const radius=6-Math.max(0,Math.abs(i)-22);
      for(let j=-radius;j<=radius;j++)dot(i,j,top?Gear.pixel(deck,i,j,true):Collection.pattern(deck,i,j));
    }
    if(!top)for(const truck of [-16,16]){
      const u=x+truck*scale;
      r(u-scale,y-6*scale,3*scale,13*scale,dark);r(u,y-5*scale,scale,10*scale,deck.truck);
      r(u-scale,y-scale,3*scale,3*scale,deck.truck);
      for(const end of [-5,5]){
        r(u-2*scale,y+(end-2)*scale,5*scale,5*scale,dark);
        r(u-scale,y+(end-1)*scale,3*scale,3*scale,deck.wheel);
        dot(truck,end,deck.ring?deck.truck:dark);
      }
    }
  }
  function model(t){
    const age=t%1.8,p=age/1.35;
    const jump=[1,3,5,7].includes(pose)&&p<1;
    Object.assign(demo,{t:t+4,air:jump,screenX:63,camera:190,speed:276,previewFX:true,
      y:jump?-13*Math.sin(p*Math.PI):0,vy:jump?-210*Math.cos(Math.PI*p):0,
      rail:pose===2?{drop:0,w:1}:null,grindAt:pose===2?0:-Infinity,
      manual:pose===4,manualAt:pose===4?0:-Infinity,impact:1,
      trick:pose===1&&jump?{code:"KeyA",time:p,duration:1}:null,
      grab:pose===3&&jump?{...Skate.grabs.KeyJ,time:Math.min(p,1-p)}:null,
      perfectAt:pose===5?4+t-age:-Infinity,comboFlash:pose===6?4+t-age:-Infinity,
      popAt:jump?t+4-age:-Infinity,touchAt:!jump&&pose===7?t+4-age+1.35:-Infinity});
    preview.getContext("2d").clearRect(0,0,126,115);
    drawInto(preview,()=>Rider.draw(demo,t,0,0,0,0,kit));
    if(pose===2){r(52,227,130,6,dark);r(52,227,130,2,mint);}
    place(preview,22,78,1.5);
  }
  function icon(i,x,y){
    const o=items[slot][i],c=o.color||o.accent||mint,b=o.detail||Gear.dark(c);
    if(slot==="board"){
      const deck=Gear.resolve(items,{...look,board:i,sticker:0,sticker2:0,sticker3:0}).deck;
      deckArt(deck,x+6,y,1,false);return;
    }
    if(slot==="skin"){
      const s=items.skin[i];disk(x,y-6,9,dark);disk(x,y-6,7,s.skin);
      r(x-9,y-14,17,5,s.accent);r(x-7,y+2,15,12,s.shirt);r(x-3,y+5,5,4,c);r(x+3,y-7,2,2,dark);return;
    }
    if((!i&&slot!=="tone")||o.name==="Off"||o.kind==="bare"){r(x-7,y-1,15,3,dim);return;}
    if(Gear.stickers.includes(slot)){
      const motif=Gear.motifs[i-1];
      motif.forEach((v,j)=>{for(let a=0;a<5;a++)if(v&(1<<a))r(x-10+a*4,y-10+j*4,4,4,c);});return;
    }
    if(slot==="top"){
      r(x-8,y-9,16,20,c);r(x-13,y-8,26,o.kind==="tee"?7:13,c);r(x-3,y-9,6,3,b);r(x-6,y+5,12,3,b);
      if(o.kind==="hood")disk(x,y-9,6,b);
      if(o.kind==="jacket")r(x,y-8,2,19,b);
    }else if(slot==="pants"){
      r(x-10,y-10,20,7,c);
      for(const d of [-1,1])l(x+5*d,y-5,x+6*d,y+(o.kind==="shorts"?2:10),c,8);
      r(x-9,y-10,18,2,b);
    }else if(slot==="shoes"){
      r(x-12,y-(o.kind==="high"?9:4),14,o.kind==="high"?15:10,c);r(x-11,y,23,7,c);r(x-12,y+6,25,3,cream);r(x-5,y,9,3,b);
    }else if(slot==="ears"){
      disk(x,y-2,10,c);disk(x,y-2,7,dark);r(x-8,y,17,10,dark);
      for(const d of [-1,1]){r(x+9*d-3,y-3,7,12,c);r(x+9*d-1,y,3,6,b);}
    }else if(slot==="neck"){
      for(let j=-4;j<=4;j++)disk(x+j*3,y+6-j*j,2,c);
      disk(x,y+7,o.kind==="coin"?5:3,b);
    }else if(slot==="bag"){
      r(x-5,y-12,10,5,b);r(x-10,y-9,20,20,c);r(x-7,y,14,9,b);r(x-5,y+2,9,1,cream);
    }else if(slot==="hair"){
      disk(x,y,10,"#f7bd83");r(x+4,y,2,2,dark);r(x-10,y-8,20,7,c);r(x-11,y-6,7,10,c);
      if(["afro","curls","bun"].includes(o.kind))for(let j=0;j<4;j++)disk(x-8+j*5,y-7+j%2,5,c);
      if(o.kind==="bun")disk(x-8,y-11,4,c);
      if(["braids","pony","shag"].includes(o.kind))r(x-10,y-2,5,14,c);
      if(["mohawk","spikes"].includes(o.kind))for(let j=0;j<4;j++)r(x-9+j*5,y-13+j%2*4,3,7,c);
    }else if(slot==="eyes"){r(x-13,y-4,26,2,c);for(const d of [-1,1])disk(x+d*7,y,5,c);}
    else if(slot==="wheel"||slot==="bolt"){disk(x,y,10,c);disk(x,y,5,dark);disk(x,y,2,cream);}
    else if(slot==="truck"){r(x-12,y-2,24,4,c);r(x-4,y,8,7,c);r(x-7,y+6,14,3,b);}
    else if(Gear.effects.includes(slot)){spark(x,y,11,c);spark(x+8,y-9,4,cream);}
    else if(slot==="grip"){
      for(let a=-16;a<16;a++)for(let j=-6;j<=6;j++)r(x+a,y+j,1,1,Gear.pixel({grip:i,gripColor:c,bolt:cream},a,j,true));
    }else{disk(x,y,10,c);if(slot==="hat")r(x-11,y,26,4,b);if(slot==="bag")r(x-8,y,16,10,b);}
  }
  function btn(id,x,y,w,h,label,active=false){
    frame(x,y,w,h,active?gold:hot(id)?"#57466f":"#2d2549",active?"#ee9539":"#60527a");
    text(label,x+w/2,y+(h-7)/2,active?dark:cream,1,"center",1);
  }
  function setView(){
    frame(38,48,564,253,"#221b39","#8974aa");
    text("Mine setups",56,64,gold,2,"left",1);btn("closeSets",528,59,61,26,"Tilbage");
    for(let i=0;i<5;i++){
      btn("set"+i,55,96+37*i,243,34,(i+1)+"   "+(profile.setups[i]?.name||Lang.t("Tom")),index===i);
      btn("load"+i,299,96+37*i,75,34,profile.setups[i]?"Brug":"-");
    }
    const opt=saveOptions();
    text(opt.changed?"Gem din prøve":"Gem dit valgte udstyr",490,106,mint,1,"center",1);
    text("Navn",397,131,dim);
    btn("saveSet",397,199,187,34,opt.label,true);
    text(toast||opt.hint,491,254,toast?mint:opt.blocked?pink:cream,1,"center");
    text("PILE   Vælg     N   Navn     ENTER   Brug     ESC   Tilbage",320,336,cream,1,"center");
  }
  function draw(t){
    r(0,0,640,360,"#100e23ef");
    if(sets){setView();return;}
    text(ownedOnly?"MIN SKATER":"SKATE SHOP",19,15,cream,3,"left",1);
    btn("sets",319,10,111,29,"S  Setups");
    frame(434,10,147,29,"#28203f","#605379");coin(452,25);text(profile.coinLabel+" COINS",567,21,gold,1,"right",1);
    btn("shopClose",586,10,37,29,"X");
    groups.forEach(([id,name],i)=>btn(id,16+i*122,45,120,28,name,i===group));
    frame(16,79,202,245,"#201933","#685586");
    for(let i=0;i<40;i++)r(21,84+4*i,192,4,i<20?"#373061":"#493870");
    disk(117,162,71,"#63548b");disk(117,162,63,"#514083");
    for(const [x,y] of [[45,141],[179,107],[191,184],[40,199]])spark(x,y,4+Math.round(Math.sin(t*5+x)),cream);
    if(pose>=8){
      deckArt(kit.deck,115,157+Math.sin(t*3)*3,3,pose===9);
      text("V   Vend board",117,219,cream,1,"center",1);
    }else{
      disk(117,227,3,dark);r(59,227,116,3,"#201936");model(t);
    }
    r(21,244,192,27,dark);
    btn("posePrev",21,245,33,24,"<");btn("poseNext",180,245,33,24,">");
    text(poses[pose],117,254,cream,1,"center",1);
    if(paintable())Gear.palette.forEach((c,i)=>{
      const x=22+i*16;
      r(x,277,15,17,(look.colors[slot]||0)===i?gold:hot("color"+i)?cream:dark);
      r(x+2,279,11,13,c||"#433061");
      if(!i)l(x+3,289,x+10,282,cream,2);
    });
    else text(pose>=8?"G   Kategorier":"V   Skift visning",117,282,dim,1,"center");
    btn("resetGear",20,300,194,22,"R  Nulstil prøve");
    const list=groups[group][2];
    btn("subPrev",226,79,37,25,"<");btn("subNext",586,79,37,25,">");
    r(265,81,319,21,hot("categories")?"#48365e":"#282044");
    text(label()+"    "+(list.indexOf(slot)+1)+"/"+list.length,425,87,mint,1,"center",1);
    for(let i=0;i<4;i++)r(564+i,89+i,8-2*i,1,mint);
    if(categories){
      r(224,105,400,219,"#19142e");
      list.forEach((k,i)=>btn("category-"+k,226+i%2*199,107+Math.floor(i/2)*41,197,39,labels[k],cursor===i));
      text("G   Kategorier     PILE   Vælg     ENTER   Åbn     ESC   Tilbage",425,297,cream,1,"center");
      return;
    }
    shown().forEach((i,j)=>{
      const x=226+j%3*133,y=107+Math.floor(j/3)*47;
      const o=items[slot][i],sel=i===look[slot],own=profile.owns(slot,i);
      const border=Gear.rarity[Gear.tier(o)],mid=slot==="board"?x+94:x+84;
      frame(x,y,131,45,sel?"#4a3956":"#272141",sel?gold:hot("pick"+i)?cream:"#544970");
      r(x+4,y+6,2,33,border);
      icon(i,x+(slot==="board"?28:24),y+22);
      const name=Lang.t(o.name).replace(" Legend"," LG").replace("Golden Crown","G. Crown");
      text(name,mid,y+11,sel?gold:cream,1,"center");
      const status=profile.isLocked(slot,i)?"Låst":own?profile.equipped(slot)===i?"Valgt":"Ejet":o.price===null?"Låst":o.level>Career.rank(profile.career.xp).level?"LV "+o.level:o.price;
      if(typeof status==="number")coin(mid-19,y+30);
      text(status,mid+(typeof status==="number"?6:0),y+27,own?mint:border,1,"center");
    });
    if(pages()>1){
      btn("prevGear",227,248,40,22,"<");btn("nextGear",581,248,40,22,">");
    }
    const o=item(),grade=Gear.tier(o);
    text(Gear.grades[grade]+"     "+(page+1)+" / "+pages(),425,256,Gear.rarity[grade],1,"center",1);
    const q=profile.quote(look),i=look[slot],owned=profile.owns(slot,i);
    const lock=o.lock||Progress.medals.find(m=>m.slot===slot&&m.index===i);
    const info=!owned&&lock?lock.label:!owned&&o.level>Career.rank(profile.career.xp).level?"Level "+o.level:o.name;
    text(info,233,285,cream,1,"left",Lang.t(info).length>26?0:1);
    text(toast||(!profile.persistent?"Kun denne session":Lang.t("I alt")+"  "+q.cost+" coins"),233,303,toast?mint:gold);
    btn("buy",423,279,200,40,action(),!q.locked&&q.cost<=profile.coins);
    r(0,328,640,32,dark);
    text("Q/E  Afdeling    A/D  Kategori    PILE  Prøv    C  Farve    V  Visning    ENTER  Brug    ESC  Luk",320,340,dim,1,"center");
  }
  return {open,clear,key,draw,coin,profile,button,hot,frame,refresh};
})();

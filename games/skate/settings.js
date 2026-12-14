"use strict";
const Settings=(()=>{
  const engine=typeof module!=="undefined"?require("./engine.js"):Skate;
  const defaults={Space:"Space",KeyA:"KeyA",KeyS:"KeyS",KeyD:"KeyD",KeyW:"KeyW",KeyF:"KeyF",
    ShiftLeft:"ShiftLeft",KeyR:"KeyR",KeyP:"KeyP",KeyM:"KeyM",KeyH:"KeyH",
    KeyJ:"KeyJ",KeyK:"KeyK",KeyL:"KeyL",KeyI:"KeyI",ArrowLeft:"ArrowLeft",ArrowRight:"ArrowRight",KeyE:"KeyE"};
  const labels=["Ollie og pop","Kickflip","Heelflip","Pop shove-it","360 flip","Manual","Ekstra tricks","Gentag sektion","Pause","Lyd","Hjælp",
    "Indy Grab","Melon Grab","Nosegrab","Tailgrab","Rotér venstre","Rotér højre","Wallride"];
  const codes=Object.keys(defaults);
  const allowed=k=>/^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft|Arrow(Up|Down|Left|Right))$/.test(k);
  const normalize=k=>k==="ShiftRight"?"ShiftLeft":k;
  const short=k=>({Space:"Mellemrum",ShiftLeft:"Shift",ArrowUp:"Op",ArrowDown:"Ned",ArrowLeft:"Venstre",ArrowRight:"Højre"})[k]||k.replace(/^(Key|Digit)/,"");
  function create(storage){
    const key="skate.settings.5";
    let old;
    try{old=JSON.parse(storage.getItem(key));}catch{}
    const level=n=>Number.isInteger(n)&&n>=0&&n<=100?n:100;
    // Keep existing bindings even when a new default key was already in use.
    const keys={...defaults};
    const saved=codes.filter(k=>allowed(old?.keys?.[k]));
    if(new Set(saved.map(k=>old.keys[k])).size===saved.length){
      for(const k of saved)keys[k]=old.keys[k];
      const used=new Set(saved.map(k=>keys[k]));
      for(const k of codes.filter(k=>!saved.includes(k)&&used.has(k))){
        keys[k]=codes.find(code=>!Object.values(keys).includes(code));
      }
    }
    const values={music:level(old?.music),effects:level(old?.effects),shake:old?.shake!==false,slow:old?.slow!==false,keys,
      track:engine.training[old?.track]&&Number.isInteger(old.track)?old.track:0,
      kph:engine.speeds.includes(old?.kph)?old.kph:28,
      area:Number.isInteger(old?.area)&&engine.places[old.area]?old.area:1};
    function save(){try{storage.setItem(key,JSON.stringify(values));}catch{}}
    function action(code){return codes.find(k=>keys[k]===normalize(code));}
    function bind(id,key){
      const k=normalize(key);
      if(!allowed(k)||!codes.includes(id))return false;
      const conflict=action(k);
      if(conflict)keys[conflict]=keys[id];
      keys[id]=k;save();return true;
    }
    function reset(){Object.assign(keys,defaults);save();}
    function name(id,compact=false){
      const k=keys[id];
      if(compact)return ({ArrowUp:"↑",ArrowDown:"↓",ArrowLeft:"<",ArrowRight:">",Space:"SPC",ShiftLeft:"SH"})[k]||short(k);
      return typeof Lang==="undefined"?short(k):Lang.t(short(k));
    }
    return {values,save,action,bind,reset,codes,labels,name};
  }
  return {create};
})();
if(typeof module!=="undefined")module.exports=Settings;

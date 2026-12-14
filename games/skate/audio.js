"use strict";
const Sound = (() => {
  let ctx,volume,buffer,beat=0,next=0,wheelFilter,rolling,rollingGain,metalGain;
  let muted=false,musicBus,effectsBus,music=100,effects=100;
  function levels(a,b){
    music=a;effects=b;
    if(ctx){
      musicBus.gain.setTargetAtTime(music/100,ctx.currentTime,.015);
      effectsBus.gain.setTargetAtTime(effects/100,ctx.currentTime,.015);
    }
  }
  let district=-1;
  const tracks=[
    {bpm:108,roots:[110,87.31,130.81,98],bass:[0,3,6,8,11,14],melody:[2,5,7,10,13],tones:[2,3,4,3,4.49],wave:"square"},
    {bpm:124,roots:[98,146.83,110,130.81],bass:[0,2,6,8,10,14],melody:[1,3,6,9,12,15],tones:[4,5,6,3,4,6],wave:"triangle"},
    {bpm:100,roots:[82.41,82.41,98,73.42],bass:[0,3,7,8,11],melody:[2,6,10,13],tones:[3,2,3,2.38],wave:"sawtooth"},
    {bpm:96,roots:[130.81,110,87.31,98],bass:[0,5,8,13],melody:[2,4,7,10,14],tones:[4,6,8,6,5],wave:"sine"},
    {bpm:132,roots:[92.5,73.42,110,82.41],bass:[0,2,4,6,8,10,12,14],melody:[0,2,3,6,8,10,11,14],tones:[2,3,4,6,4,3,4,4.76],wave:"square"},
    {bpm:123,roots:[130.81,164.81,98,110],bass:[0,3,5,8,11,14],melody:[0,3,6,9,10,14],tones:[3,4,5,6,8,6],wave:"triangle"},
    {bpm:102,roots:[98,130.81,110,87.31],bass:[0,4,6,9,12],melody:[1,5,8,11,14],tones:[4,5,6,5,3],wave:"sine"},
    {bpm:136,roots:[65.41,77.78,58.27,73.42],bass:[0,3,7,8,10,13],melody:[2,6,10,12,15],tones:[4,3,6,4,3],wave:"sawtooth"}
  ];
  try { muted=SkatePlatform.storage.getItem("skate.muted")==="1"; } catch {}
  function unlock() {
    if(!window.AudioContext || muted) return;
    if(ctx) { if(ctx.state==="suspended")ctx.resume(); return; }
    ctx=new AudioContext();
    volume=ctx.createGain(); volume.gain.value=.28; volume.connect(ctx.destination);
    musicBus=ctx.createGain();musicBus.gain.value=music/100;musicBus.connect(volume);
    effectsBus=ctx.createGain();effectsBus.gain.value=effects/100;effectsBus.connect(volume);
    buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
    const data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
    rolling=ctx.createBufferSource(); rolling.buffer=buffer; rolling.loop=true;
    wheelFilter=ctx.createBiquadFilter();wheelFilter.type="lowpass";wheelFilter.frequency.value=590;
    rollingGain=ctx.createGain();rollingGain.gain.value=0;
    rolling.connect(wheelFilter).connect(rollingGain).connect(effectsBus);rolling.start();
    metalGain=ctx.createGain();metalGain.gain.value=0;
    metalGain.connect(effectsBus);
    for(const hz of [1280,2870,4750]){
      const resonator=ctx.createBiquadFilter();
      resonator.type="bandpass";resonator.frequency.value=hz;resonator.Q.value=15;
      rolling.connect(resonator).connect(metalGain);
    }
  }
  function toggle() {
    muted=!muted;
    unlock();
    if(ctx) volume.gain.setTargetAtTime(muted?0:.28,ctx.currentTime,.01);
    try {SkatePlatform.storage.setItem("skate.muted",muted?"1":"0");} catch {}
  }
  function note(f,end,len,amp,type="square",time=ctx.currentTime,bus=effectsBus){
    const src=ctx.createOscillator(),gain=ctx.createGain();
    src.type=type;
    src.frequency.setValueAtTime(f,time);
    src.frequency.exponentialRampToValueAtTime(end,time+len);
    gain.gain.setValueAtTime(amp,time);
    gain.gain.exponentialRampToValueAtTime(.0001,time+len);
    src.connect(gain).connect(bus);src.start(time);src.stop(time+len);
  }
  function noise(freq,len,amp,time=ctx.currentTime,bus=effectsBus){
    const src=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
    src.buffer=buffer;filter.type="bandpass";filter.frequency.value=freq;
    gain.gain.setValueAtTime(amp,time);
    gain.gain.exponentialRampToValueAtTime(.0001,time+len);
    src.connect(filter).connect(gain).connect(bus);src.start(time);src.stop(time+len);
  }
  function effect(id,impact=0) {
    if(!ctx||muted)return;
    if(id==="coins"||id==="purchase"){
      const tones=id==="coins"?[988,1319]:[659,831,988,1319];
      tones.forEach((f,i)=>note(f,f,.19,.09,"sine",ctx.currentTime+.065*i));
    }
    if(id==="pop"){noise(1300,.11,.7);note(320,86,.086,.2);}
    if(id==="ramp"||id==="perfect"){
      noise(2400,.25,.35);
      note(175,450,.19,.16,"triangle");
      if(id==="perfect"){
        note(660,880,.16,.12,"square");
        note(990,1320,.21,.11,"triangle",ctx.currentTime+.09);
      }
    }
    if(id==="land"||id==="box"){
      noise(id==="box"?1470:880,.08+.14*impact,.28+.56*impact);
      note(175-55*impact,42,.06+.13*impact,.14+.39*impact,"triangle");
      if(impact>.9)noise(480,.19,.56,ctx.currentTime+.03);
    }
    if(id==="combo") [523,659,784,1047].forEach((f,i)=>note(f,f,.19,.13,"triangle",ctx.currentTime+i*.055));
    if(id==="flip"){noise(3100,.18,.3);note(440,900,.12,.1,"triangle");}
    if(id==="wall"){noise(1850,.22,.46);note(173,76,.12,.17,"triangle");}
    if(id==="grab")noise(920,.07,.29);
    if(id==="grind"){noise(4900,.24,.46);note(900,600,.08,.08);}
    if(id==="switch"){noise(3250,.12,.33);note(715,360,.075,.09,"triangle");}
    if(id==="crash"){noise(780,.5,.9);note(220,48,.5,.25,"sawtooth");}
    if(id==="start") [330,494,660].forEach((f,i)=>note(f,f,.19,.15,"square",ctx.currentTime+i*.07));
  }
  function update(playing,g) {
    if(!ctx)return;
    const now=ctx.currentTime;
    const active=playing&&!muted;
    const hz=g.wall?1650:g.box?1100:g.ramp?830:[540,400,735,460,620,660,480,810][g.district];
    const rumble=g.wall?.17:g.manual?.066:.1;
    wheelFilter.frequency.setTargetAtTime(hz*Math.sqrt(g.speed/210),now,.04);
    rollingGain.gain.setTargetAtTime(active&&!g.air&&!g.rail?rumble*(1+.12*Math.sin(g.x*.23)):0,now,.025);
    metalGain.gain.setTargetAtTime(active && g.rail ? .52+.06*Math.sin(g.t*53) : 0,now,.012);
    rolling.playbackRate.value=g.rail?2.7:g.speed/200;
    if(!active){next=now;return;}
    if(district!==g.district){district=g.district;beat=0;}
    const track=tracks[district];
    const urgent=g.mode==="time"&&(g.overtime||g.remaining<=10);
    const hard=g.mode==="hard";
    const bpm=track.bpm*(hard?1.18:urgent?1.24:1);
    if(next<now) next=now;
    while(next<now+.065){
      const i=beat%16,root=track.roots[Math.floor(beat/16)%4];
      if(i%4===0)note(135,39,.2,.6,"sine",next,musicBus);
      if(i%8===4) noise(1740,.21,.38,next,musicBus);
      if(i%2===0||i===15) noise(8200,.06,.12,next,musicBus);
      if(track.bass.includes(i))note(root,root,.31,.15,"triangle",next,musicBus);
      const step=track.melody.indexOf(i);
      if(step>=0){
        const f=root*track.tones[step];
        note(f,f,district===3?.48:.21,track.wave==="sine"?.1:.046,track.wave,next,musicBus);
      }
      if(district===1&&i===14)noise(2400,.12,.17,next,musicBus);
      if(district===2&&i%8===6)note(1370,1290,.24,.055,"sine",next,musicBus);
      if(district===3&&i%8===0)noise(540,.98,.15,next,musicBus);
      if(district===4&&i%4===0)noise(5700,.46,.046,next,musicBus);
      if((urgent||hard)&&i%4===2)noise(6550,.08,.2,next,musicBus);
      if(hard&&i%4===0)note(root*.5,root*.5,.23,.09,"sawtooth",next,musicBus);
      if(urgent&&i%4===0)note(880,660,.12,.08,"triangle",next,musicBus);
      beat++;next+=60/bpm/4;
    }
  }
  function preview(){
    if(!ctx||muted)return;
    for(const [i,f] of [330,415,494].entries())note(f,f,.21,.17,"triangle",ctx.currentTime+.07*i,musicBus);
  }
  return {unlock,toggle,effect,update,levels,preview,get muted(){return muted;}};
})();

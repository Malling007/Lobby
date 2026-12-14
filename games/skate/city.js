"use strict";
const City = (() => {
  const {rect:r,line:l,disk,layer,blit,scroll,seeded,text,spark}=Pixels;
  const rand=seeded(88);
  const ink="#19152f", rim="#ffad71";
  function blend(a,b,t){
    const hex=v=>parseInt(v,16);
    return "#"+[1,3,5].map(i=>Math.round(hex(a.slice(i,i+2))*(1-t)+hex(b.slice(i,i+2))*t).toString(16).padStart(2,"0")).join("");
  }
  const sky=layer(640,295,()=>{
    const stops=[[0,"#483792"],[53,"#9555bb"],[102,"#ec719f"],[150,"#ff986e"],[207,"#ffda82"],[295,"#f99080"]];
    for(let i=1;i<stops.length;i++){
      const [a,c]=stops[i-1],[b,d]=stops[i];
      for(let y=a;y<b;y+=2) r(0,y,640,2,blend(c,d,(y-a)/(b-a)));
    }
    for(let i=0;i<94;i++){
      const x=rand(0,640),y=rand(0,103);
      if(i%11===0) spark(x,y,rand(1,2),"#ffe8cd");
      else r(x,y,1,1,"#ffdfd2ad");
    }
    for(let i=68;i>43;i-=5)disk(483,156,i,"#ffcd6610");
    for(let j=-43;j<=43;j++){
      const w=Math.round(Math.sqrt(43**2-j*j));
      if(j===8 || j===16 || j===17 || j===25 || j===26 || j===27 || j>32&&j<37) continue;
      r(483-w,156+j,2*w+1,1,blend("#ffffca","#ffcb63",(j+43)/86));
    }
  });
  const clouds=layer(900,202,()=>{
    function cloud(x,y,w,h,top,light) {
      const bumps=Array.from({length:14},()=>[rand(0,w),rand(7,28),rand(2,h)]);
      for(let i=0;i<w;i+=3) {
        let v=0;
        for(const [a,b,c] of bumps) v=Math.max(v,c*Math.sqrt(Math.max(0,1-((i-a)/b)**2)));
        v=2*Math.ceil(v*Math.sin(Math.PI*i/w)**.7/2);
        if(!v)continue;
        r(x+i,y-v,3,v,light);
        if(v>3)r(x+i,y-v,3,v-3,top);
        if(v>9 && rand(0,4)===1) r(x+i,y-5,8,2,light);
      }
      r(x-8,y,w+26,2,light);
      for(let i=0;i<6;i++)r(x+rand(-9,w),y+rand(2,5)*2,rand(4,26),rand(1,2),light);
    }
    cloud(-8,83,147,36,"#9c56ad","#f18caa");
    cloud(75,108,124,20,"#de6a9c","#ffac91");
    cloud(127,53,92,16,"#9054b7","#cc73b8");
    cloud(346,60,101,17,"#9b56b8","#cf71b2");
    cloud(499,92,155,48,"#a855a5","#f38aa2");
    cloud(519,121,99,19,"#e37296","#ffb483");
    cloud(652,64,126,37,"#9953b0","#d972b1");
    cloud(716,121,139,36,"#d26b9e","#ffac91");
    for(let i=0;i<35;i++)r(rand(0,900),rand(123,181),rand(10,65),rand(1,3),"#ffd98885");
  });
  function skyline(back) {
    return layer(1024,292,()=>{
      let x=-6;
      while(x<1024) {
        const w=rand(14,back?32:42);
        const nearSun = Math.max(0,1-Math.abs(x-470)/105);
        const y=back ? rand(124,182)+Math.floor(nearSun*37) : rand(159,216)+Math.floor(nearSun*28);
        const main=back ? ["#b15a90","#c86489","#cb708d"][rand(0,2)] : ["#593978","#724180","#844581"][rand(0,2)];
        const shade=back?"#a8588e":"#4d326f";
        const face=x<460?x+w-5:x;
        r(x,y,w,292-y,main);
        r(face,y,5,292-y,back?"#f58782":"#aa557f");
        if(rand(0,2)){
          r(x+4,y-5,w-10,5,main);
          r(x+7,y-rand(6,23),1,23,main);
        }
        if(w>25) {
          r(x+3,y-9,w-8,9,main);
          r(x+8,y-13,w-18,5,main);
          if(back)r(x+12,y-27,2,18,main);
        }
        for(let j=y+4;j<254;j+=6){
          if(w>30)r(x+2,j-1,w-5,4,shade);
          for(let i=x+3;i<x+w-3;i+=5) {
            if(rand(0,4)===0) continue;
            const lit=rand(0,4)===0;
            r(i,j,rand(2,3),rand(2,3),lit?(back?"#ffba81":"#f48b86"):shade);
          }
        }
        x+=w+rand(-2,3);
      }
    });
  }
  const far=skyline(true), mid=skyline(false);
  function wire(x1,y1,x2,y2,bow,col) {
    for(let i=0;i<x2-x1;i++){
      const t=i/(x2-x1);
      r(x1+i, y1+(y2-y1)*t+4*bow*t*(1-t),1,1,col);
    }
  }
  function tower(x,y) {
    const steel="#352654";
    for(let i=0;i<2;i++) {
      l(x+4+i*24,y+31,x+1+i*29,y+65,steel,3);
      l(x+4+i*24,y+31,x+30-i*29,y+60,steel,2);
    }
    r(x-3,y+30,39,4,steel);
    r(x,y,33,30,steel);
    for(let i=1;i<32;i+=4) r(x+i,y,2,30,i<11?"#8b4974":"#51305f");
    for(let i=2;i<30;i+=10)r(x-1,y+i,35,2,"#2f224d");
    for(let i=0;i<11;i++)r(x+15-2*i,y-10+i,3+4*i,1,steel);
    l(x-4,y,x+15,y-11,rim);
    r(x+16,y-16,1,6,steel);
    for(let i=0;i<2;i++)r(x+34+i*4,y-3,1,48,steel);
    for(let i=0;i<46;i+=4)r(x+34,y+i,4,1,steel);
  }
  function building(x,y,w,side) {
    const wall="#43295a",edge="#915078";
    r(x,y,w,278-y,wall);
    r(x-2,y-2,w+4,4,ink); r(x-2,y-3,w+4,1,rim);
    r(x+4,y-12,20,9,"#3d2959");
    for(let i=0;i<3;i++)r(x+6,y-10+i*2,16,1,"#241c42");
    r(x+w-10,y-35,2,35,ink);
    for(let i=0;i<3;i++)r(x+w-17,y-34+i*4,16,1,ink);
    r(side?x:x+w-9,y+2,9,175,"#693664");
    for(let i=0;i<175;i+=5) {
      r(x+rand(0,w-6),y+5+i,6,2,"#583160");
      r(x+rand(0,w-6),y+4+i,6,2,"#342352");
    }
    for(let j=y+12;j<240;j+=31){
      r(x,j-5,w,2,"#271e45");
      for(let i=x+9;i<x+w-14;i+=19){
        r(i-2,j-2,13,20,edge);r(i-1,j-1,12,19,ink);
        r(i,j,10,16,rand(0,2)?"#644178":"#ff9569");
        r(i+4,j,1,17,ink); r(i,j+7,10,2,ink);
        r(i-2,j+17,14,2,"#251839");
      }
    }
    for(let j=y+30;j<242;j+=31){
      r(x+4,j,40,3,ink);
      r(x+4,j-10,40,1,ink);
      for(let i=0;i<40;i+=4)r(x+4+i,j-10,1,10,ink);
      l(x+5,j,x+39,j+30,ink,3);l(x+5,j-8,x+39,j+22,ink);
    }
  }
  const roofs=layer(1024,292,()=>{
    building(-22,95,95,false); building(67,156,52,false);
    building(553,159,70,true);building(610,113,80,true);
    building(824,138,88,false);
    tower(562,111);tower(850,90);
    for(const x of [115,364,748,952]){
      const y=x===115?172:210;
      r(x,y,49,82,"#362658");r(x-2,y-3,53,4,"#261d47");
      for(let i=0;i<3;i++)r(x+6+i*14,y+7,7,9,"#ab567b");
      r(x+24,y-11,14,8,"#45265e");
      r(x+28,y-32,2,24,"#352251");
    }
  });
  const cables=layer(1040,292,()=>{
    for(const [x,y] of [[85,73],[599,87],[815,75]]){
      r(x-2,y,5,222,"#211838");r(x+3,y+2,1,222,"#b35b75");
      for(let j=0;j<2;j++){
        r(x-18,y+6+j*13,37,3,ink);
        for(let k=-15;k<=15;k+=10)r(x+k,y+2+j*13,3,5,ink);
      }
      l(x-14,y+9,x,y+25,ink,2);l(x+13,y+9,x,y+25,ink,2);
      r(x-10,y+31,8,16,"#352444");r(x-11,y+32,9,2,ink);
      wire(x-8,y+46,x,y+46,9,ink);
    }
    for(const [x,y,end,ey,d] of [[-225,81,85,79,28],[85,79,341,-40,48],[363,-40,599,93,36],[599,93,815,81,48],[815,81,1125,79,28]]){
      for(const j of [0,6,19]) wire(x,y+j,end,ey+j,d+j*.35,"#281c44");
    }
  });
  function fence(x,w) {
    for(let i=0;i<w;i+=8){
      for(let j=0;j<8;j++){
        l(x+i,222+j*8,x+i+8,230+j*8,"#31254ea8");
        l(x+i+8,222+j*8,x+i,230+j*8,"#31254ea8");
      }
    }
    r(x,220,w,3,"#2e214c");r(x,220,w,1,"#b86680");
    for(let i=x;i<=x+w;i+=56) {
      r(i,217,4,72,"#241c40");r(i,218,1,67,"#a6637d");r(i-1,217,6,2,"#39264a");
    }
    for(let i=0;i<w;i+=3){
      const h=rand(4,15);
      r(x+i,283-h,4,h+4,"#36234b");
      r(x+i,280-h,2,4,"#58305d");
    }
    r(x,278,w,10,ink);r(x,278,w,2,"#725472");
  }
  // Letter strokes follow a slanted baseline on the brickwork.
  function tag(x,y,style,colors) {
    const paths = style ? [
      [[0,25],[8,2],[13,16],[22,4],[19,27]],[[25,12],[32,5],[42,8],[41,19],[32,25],[24,22],[25,12]],
      [[47,24],[48,4],[56,20],[65,2]],[[83,3],[71,5],[66,25],[81,21]],[[69,15],[79,12]],
      [[-4,33],[23,30],[54,31],[90,25]]
    ] : [
      [[0,24],[8,5],[13,0],[22,6],[18,14],[7,15]],[[10,14],[20,24]],
      [[31,5],[24,24]],[[34,24],[41,3],[52,8],[51,17],[34,24]],
      [[73,1],[60,5],[55,24],[71,21]],[[58,15],[68,11]], [[-4,32],[44,28],[78,26]]
    ];
    for(const [width,col,off] of [[12,colors[2],2],[10,ink,1],[6,colors[1],0],[3,colors[0],-1]]){
      for(const path of paths){
        for(let i=1;i<path.length;i++){
          const [a,b]=path[i-1],[d,e]=path[i];
          l(x+a,y+b+off,x+d,y+e+off,col,width);
        }
      }
    }
    for(let i=0;i<16;i++){
      const a=rand(-6,82),b=rand(0,28);
      r(x+a,y+b,rand(1,3),rand(1,3),colors[0]);
    }
    for(let i=0;i<6;i++)r(x+rand(0,70),y+33,2,rand(2,8),colors[1]);
  }
  function wall(x,w,y) {
    r(x,y,w,290-y,"#362342");
    for(let j=y+4;j<286;j+=7) {
      for(let i=x-((j-y)%2)*8;i<x+w;i+=16){
        r(Math.max(x,i),j,Math.min(x+w-i,15,i+15-x),6,["#543253","#663650","#583453","#462c4f"][rand(0,3)]);
      }
    }
    r(x-2,y,w+4,5,ink);r(x-2,y-1,w+4,2,"#ae6074");r(x,y-1,w,1,rim);
    r(x,281,w,7,ink);
    for(let i=0;i<w;i+=4) r(x+i,280-rand(0,3),4,6,"#291d3a");
  }
  function lamp(x,y) {
    r(x-2,y,4,289-y,ink);r(x-4,262,8,26,ink);
    l(x,y,x+8,y-9,ink,3);r(x+8,y-10,20,3,ink);
    r(x+18,y-12,16,4,ink);r(x+16,y-10,20,4,ink);
    for(let i=22;i>3;i-=4)disk(x+26,y-5,i,"#ffbd5a13");
    r(x+18,y-6,16,2,"#ffb452");r(x+19,y-6,14,1,"#fff9b7");
  }
  const street=layer(1050,292,()=>{
    fence(0,1050);
    wall(-5,212,214);wall(494,267,219);wall(932,120,214);
    tag(12,233,0,["#9dfff1","#31b9c9","#ec5a91"]);
    tag(530,231,1,["#ffde65","#fd7751","#a850bf"]);
    tag(648,232,0,["#d4f584","#67bd79","#cf69ba"]);
    tag(967,230,1,["#ffbb77","#fe6274","#8b74e7"]);
    for(const x of [176,501,710,946]){
      r(x,229,14,19,"#dc947e");r(x+2,231,10,9,"#542d58");
      spark(x+7,235,3,"#ffcc7c");
      for(let i=0;i<2;i++)r(x+2,242+i*2,rand(6,10),1,"#492950");
      r(x+8,253,13,14,"#9575a0");r(x+10,256,9,3,"#352649");
    }
    lamp(214,157);lamp(776,162);
  });
  function background(x,t) {
    blit(sky,0,0);
    // The lower landing can sit below the bottom edge of the scenery.
    r(0,288,640,72,"#292039");
    r(0,294,640,2,"#382447");
    r(0,307,640,1,"#432950");
    scroll(clouds,.045*x+t*1.6);
    scroll(far,.115*x);
    scroll(mid,.21*x);
    scroll(roofs,.33*x);
    scroll(cables,.46*x);
    scroll(street,.69*x);
    const shop=1030-x*.72%1310;
    if(shop<640&&shop>-210){
      r(shop,160,197,137,"#512d51");r(shop+4,165,189,120,"#a34f59");
      r(shop+8,177,181,30,ink);text("BOARD SHOP",shop+98,184,"#ffca65",2,"center",1);
      r(shop+10,215,177,68,ink);
      for(let j=0;j<4;j++){
        const u=shop+15+j*43;
        r(u,217,38,61,"#513652");r(u+1,218,36,2,"#e89051");
        for(let k=0;k<2;k++){
          const c=["#f16a63","#f3ac4e","#7de3c0"][(j+k)%3];
          l(u+7+k*16,264,u+14+k*16,232,c,8);
          r(u+7+k*16,249,10,4,"#312444");
        }
      }
      for(let i=0;i<19;i++)r(shop+3+i*10,206,10,16,i%2?"#ff9267":"#ffdfa1");
    }
    for(const [a,b] of [[398,107],[414,99],[426,107],[406,118],[436,90]]){
      const bx=((a-t*3-x*.12)%690+690)%690-4;
      const h=2+Math.round(Math.sin(t*4+a));
      l(bx,b,bx-4,b-h,"#64355c");l(bx,b,bx+4,b-h,"#64355c");
    }
  }
  const surfaces=[
    ["#1b1835","#ffcf94","#cc8190","#76506d","#453051"],
    ["#42475d","#fff7d1","#c7c1bd","#82859b","#747e96"],
    ["#242738","#ffb456","#ab6840","#56414d","#ad7942"],
    ["#643d48","#ffefac","#df9a5c","#ac614f","#995651"],
    ["#18112d","#79fff1","#536eb7","#563e83","#a94199"],
    ["#261c40","#ffa6dc","#cb548e","#763472","#774175"],
    ["#60304e","#ffdb91","#ed835e","#a74656","#bd5360"],
    ["#101628","#ffdb55","#607483","#3a4561","#395266"]
  ];
  function ground(g,transition) {
    const sc=Math.round(g.x)-g.screenX;
    const before=transition?(transition.next+surfaces.length-1)%surfaces.length:g.district;
    const areaAt=x=>transition&&x>=transition.pier?transition.next:before;
    let prev=0;
    for(let i=0;i<640;i++){
      const area=areaAt(i);
      const [base,lip,face,side]=surfaces[area];
      const width=area===3?19:64;
      const y=289+Math.round(g.floor(sc+i)-g.camera);
      const n=(sc+i+1000000)%width;
      r(i,y,1,80,base);
      r(i,y,1,2,lip);
      r(i,y+2,1,5,n===0?"#86516c":face);
      r(i,y+7,1,2,"#503553");
      r(i,y+9,1,6,n===1?"#392848":side);
      r(i,y+15,1,2,"#312440");
      if(n===0)r(i,y,1,7,"#754762");
      if(n===1)r(i,y+9,1,5,"#30233e");
      if(n===2)r(i,y+9,1,5,"#ae7080");
      if((sc+i)%7===0)r(i,y+16+Math.abs((sc+i)%11),1,1,"#362448");
      if(i && prev+2<y){
        r(i-2,prev,2,y-prev+8,"#905375");
        r(i-2,prev,2,2,"#ffcf94");
        r(i-2,prev+2,1,y-prev+4,"#ec926e");
      }
      prev=y;
      if(n===19||n===9||n===52)r(i,y+3,1,1,"#eead94");
    }
    for(let i=0;i<13;i++){
      const x=i*58-((sc+580)%58);
      r(x,316+Math.round(g.floor(sc+x)-g.camera),30,2,surfaces[areaAt(x)][4]);
    }
  }
  function highLine(o,g,x,y){
    const w=o.w,a=y-o.h,id=o.area;
    const accent=["#ffac72","#75efcf","#ffa340","#fff293","#fc63dd","#ff719d","#ffbf65","#8afee2"][id];
    const face=["#74425a","#888199","#963f39","#ba684a","#393564","#803871","#bc6257","#315065"][id];
    const rail=Skate.isRail(o);
    const deck=a+(rail?25:0);
    // Legs and facades are scenery. Only the marked top can catch the board.
    r(x,deck,w,y-deck,ink);
    r(x+3,deck+4,w-6,y-deck-4,face);
    if(id===2){
      for(let j=6;j<w-8;j+=10){
        r(x+j,deck+6,5,y-deck-8,"#682f39");r(x+j,deck+6,1,y-deck-8,"#d97552");
      }
      r(x+9,deck+19,50,14,ink);text("CARGO",x+19,deck+23,accent);
    }else if(id===1){
      for(let j=9;j<w-18;j+=28){
        l(x+j,deck+18,x+j+12,deck+6,"#393453",6);
        l(x+j+3,deck+19,x+j+13,deck+9,accent,2);
      }
      for(let j=12;j<w-8;j+=8)r(x+j,deck+27,4,3,"#444060");
    }else{
      for(let j=9;j<w-25;j+=31){
        r(x+j,deck+14,21,Math.min(33,y-deck-15),ink);
        for(let k=0;k<2;k++){
          r(x+j+3+k*8,deck+17,7,9,(j+k)%3?accent:"#655571");
          r(x+j+3+k*8,deck+28,7,8,"#38284c");
        }
      }
      if(id===3){
        for(let j=2;j<w-8;j+=8)r(x+j,deck+4,8,9,j%16===2?"#fff3bd":"#ff6055");
        r(x+12,deck+22,48,17,ink);text("SURF",x+24,deck+27,accent);
      }else if(id===0){
        r(x+2,deck+34,w-4,5,ink);
        for(let j=3;j<w-11;j+=12)l(x+j,deck+35,x+j+9,deck+47,ink,2);
      }else{
        r(x+3,deck+9,w-6,2,"#31fcff");r(x+3,deck+39,w-6,2,accent);
      }
    }
    if(id===0||id===4){
      for(let j=deck+53;j<y-8;j+=13){
        r(x+3,j,w-6,1,"#19152f50");
        for(let k=9+(j-deck)%2*13;k<w-14;k+=27)r(x+k,j+3,11,3,"#19152f42");
      }
      if(id===0){
        r(x+3,deck+44,w-6,4,ink);
        for(let k=0;k<6&&deck+51+5*k<y;k++){
          r(x+12+k*7,deck+50+k*5,12,3,ink);
          l(x+12+k*7,deck+38+k*5,x+19+k*7,deck+43+k*5,ink,2);
        }
      }
    }
    r(x,deck,w,4,ink);r(x+1,deck+1,w-2,2,rail?"#8b7999":accent);
    if(rail){
      const bays=Math.ceil(w/55);
      for(let j=0;j<=bays;j++){
        const u=x+6+Math.round((w-12)*j/bays);
        r(u-2,a,5,26,ink);r(u-1,a,2,23,face);
      }
      r(x-1,a-2,w+2,8,ink);r(x,a,w,4,accent);r(x,a,w,1,"#fffde6");
    }
    const last=o.stage===o.route.count-1;
    if(last){
      r(x+8,deck+14,55,17,ink);text("+500",x+35,deck+19,"#ffdf59",1,"center",1);
    }else{
      for(let j=0;j<3;j++){
        const u=x+w-32+j*10;
        for(const [color,size] of [[ink,5],["#ffe956",2]]){
          l(u-3,a-10,u+1,a-15,color,size);l(u+1,a-15,u+5,a-10,color,size);
        }
      }
    }
  }
  function obstacle(o,g) {
    const x=g.screenX+o.x-Math.round(g.x),y=289+Math.round(o.base-g.camera),w=o.w,h=o.h;
    if(x>648||x+w<-8)return;
    if(o.path==="high"){
      if(!o.route.path||Skate.active(o))highLine(o,g,x,y);
      else if(g.t-o.route.changedAt<.32){
        Pixels.fade(1-Skate.smooth((g.t-o.route.changedAt)/.32),()=>highLine(o,g,x,y));
      }
      return;
    }
    if(o.path&&o.route.path&&!Skate.active(o)){
      if(o.kind==="curb"&&g.t-o.route.changedAt<.32){
        Pixels.fade(1-Skate.smooth((g.t-o.route.changedAt)/.32),()=>obstacle({...o,path:null},g));
      }
      return;
    }
    const a=y-h;
    if(o.special){
      r(x-8,y-115,85,16,ink);text("SPECIAL",x+35,y-110,"#ffdf56",1,"center",1);
    }
    if(o.feature==="belt"){
      r(x,y,w,16,ink);r(x,y,w,3,"#76ffce");
      for(let i=0;i<w-10;i+=12){disk(x+i+6,y+9,4,"#5b5479");disk(x+i+6,y+9,2,ink);}
      for(let i=(g.t*76)%22;i<w-8;i+=22){
        l(x+i,y+4,x+i+5,y+9,"#ffcd48",2);l(x+i+5,y+9,x+i,y+14,"#ffcd48",2);
      }
      return;
    }
    if(o.feature==="bowl"){
      for(let i=0;i<w;i++){
        const d=289+g.floor(o.x+i)-g.camera;
        r(x+i,d,1,3,"#86ffeb");r(x+i,d+4,1,5,i%12===0?"#563654":"#e56274");
      }
      return;
    }
    if(o.feature==="taxi"){
      for(let i=0;i<15;i++){
        const left=16-Math.floor(i*.47),right=w-23+Math.floor(i*.87);
        r(x+left,a+i,right-left,1,ink);
        if(i>2)r(x+left+3,a+i,right-left-6,1,i<6?"#93c4d2":"#43769b");
      }
      r(x+w*.45,a,3,16,ink);r(x+16,a,w-39,3,"#fff37c");
      r(x,a+14,w,18,ink);r(x+2,a+16,w-4,12,"#fcad27");r(x+w-9,a+18,7,5,"#fffbc8");
      for(let i=5;i<w-8;i+=6)r(x+i,a+22,3,3,ink);
      for(const u of [x+11,x+w-12]){disk(u,y-5,6,ink);disk(u,y-5,3,"#999fb3");}
      r(x+w/2-14,a+16,28,12,ink);text("TAXI",x+w/2,a+18,"#fff4bf",1,"center");
      return;
    }
    if(o.feature==="stop"){
      r(x+5,a+4,w-10,h-4,"#364969");r(x+7,a+6,w-14,h-9,"#5c8ca5");
      r(x,a,w,6,ink);r(x+1,a,w-2,3,"#ffd97e");r(x+9,y-12,w-18,5,ink);
      r(x+w/2-14,a+10,28,12,ink);text("BUS",x+w/2,a+13,"#fff9c9",1,"center");
      return;
    }
    if(o.feature==="freight"){
      const top=y+Math.round(Skate.topAt(o,o.x,g.t)-o.base);
      r(x,top,w,y-top,ink);r(x+2,top+3,w-4,y-top-9,"#a33a4b");
      for(let i=5;i<w-6;i+=8)r(x+i,top+5,4,y-top-13,"#d46447");
      r(x+1,top,w-2,3,"#ffde87");r(x+10,top+7,36,13,ink);text("CARGO",x+13,top+10,"#ffde87");
      for(const u of [x+8,x+w-10]){disk(u,y-3,5,ink);disk(u,y-3,2,"#9ea2be");}
      return;
    }
    if(o.kind==="gap"){
      r(x,y,w,54,"#0e0e23");
      for(let j=0;j<w-9;j+=12)r(x+j+3,y+12+j%19,5,3,o.area===3?"#309aaf":"#73417b");
      for(const u of [x-13,x+w]){
        r(u,y,13,9,ink);
        for(let j=0;j<2;j++)l(u+2+6*j,y+6,u+5+6*j,y+1,"#ffca4b",3);
      }
      return;
    }
    if(o.kind==="barrier"){
      if(o.area===2){
        for(let j=0;j<3;j++){
          r(x,a+10*j,w,10,ink);r(x+1,a+10*j+1,w-2,4,"#e99a5c");
          for(let i=3;i<40;i+=14)r(x+i,a+10*j+5,6,4,"#99544c");
        }
      }else if(o.area===3){
        r(x+18,a+5,5,h-5,ink);
        for(let j=0;j<11;j++)r(x+20-2*j,a+j,2+4*j,2,j<3?"#fff0bb":"#e85142");
        r(x,a+11,w,4,ink);r(x+10,y-4,20,4,ink);
      }else{
        const col=o.area===4?"#f152c9":"#fa734d";
        for(const u of [x+4,x+w-9])r(u,a+1,5,h,ink);
        for(const dy of [0,13]){
          r(x,a+dy,w,12,ink);r(x+1,a+dy+2,w-2,8,col);
          for(let j=0;j<4;j++)l(x+4+j*10,a+dy+8,x+8+j*10,a+dy+3,"#fff0ad",3);
        }
      }
      return;
    }
    if(o.kind==="ramp"){
      if(o.route){
        r(x+18,y-71,6,69,ink);r(x+20,y-71,2,69,"#ada5a8");
        r(x-10,y-94,104,34,ink);r(x-8,y-92,100,30,"#ffda45");
        r(x-6,y-90,96,26,"#33214c");
        text("HØJ RUTE",x+42,y-86,"#fff7dd",1,"center",1);
        text("POP  +500",x+42,y-74,"#ffda45",1,"center",1);
      }
      const zone=w-Math.round(g.speed*g.popWindow);
      for(let i=0;i<w;i++){
        const height=Math.round(h*(i/w)**(o.curved?2:1));
        const top=y-height;
        r(x+i,top-3,1,height+4,ink);
        if(height>6)r(x+i,top+3,1,height-4,o.area===3||o.area===6?(i%10?"#bf774c":"#754338"):i%18<3?"#452c57":"#723c68");
        if(height>10)r(x+i,top+3,1,3,"#aa4562");
        if(i>=zone){
          r(x+i,top+2,1,height-4,"#372849");
          r(x+i,top+3,1,4,"#e68926");
        }
        r(x+i,top-1,1,i<zone?3:6,i<zone?"#fc714e":g.boost?"#76ffce":"#ffdc50");
        r(x+i,top-1,1,1,i<zone?"#ffc497":"#fff7c0");
      }
      for(let i=w-10;i>zone+1;i-=10){
        l(x+i-4,y-5,x+i+1,y-11,"#ffcf45",3);
      }
      r(x+Math.round(zone),a+8,2,h-9,ink);
      r(x+w-3,a+2,3,h-2,ink);
      const arrowY=a-9+Math.round(1.5*Math.sin(g.t*7));
      for(let i=0;i<2;i++){
        const u=x+w-12+i*4,v=arrowY-i*6;
        l(u-5,v-3,u+1,v-4,ink,4);l(u+1,v-4,u,v+2,ink,4);
        l(u-5,v-3,u+1,v-4,"#ffe45a",2);l(u+1,v-4,u,v+2,"#ffe45a",2);
      }
    }else if(o.kind==="curb"){
      r(x,a,w,h,ink);r(x+1,a+2,w-2,h-4,"#ae5361");
      r(x+1,a+1,w-2,2,"#ffe0a6");
      for(let i=4;i<w-6;i+=9)l(x+i,a+9,x+i+4,a+5,"#ffb457",3);
    }else if(Skate.isRail(o)) {
      const long=o.kind==="longrail";
      const bays=long?Math.ceil(w/62):2;
      for(let j=0;j<=bays;j++){
        const i=5+Math.round((w-10)*j/bays);
        const b=Math.round(Skate.topAt(o,o.x+i)-o.base+h);
        r(x+i-2,a+b,5,h+2-Math.min(0,b),ink);r(x+i-1,a+b,2,h-Math.min(0,b),long?"#438e99":"#9d6077");
        r(x+i-5,y+Math.max(0,b)-2,11,3,ink);
      }
      for(let i=0;i<w;i++) {
        const top=y+Math.round(Skate.topAt(o,o.x+i)-o.base);
        r(x+i,top-1,1,o.area===2?10:7,ink);
        if(o.area===2)r(x+i,top+3,1,4,i%36<5?"#cf8042":"#676679");
        r(x+i,top,1,3,long?"#1dccba":o.area===4?"#ff4adc":"#ff764d");r(x+i,top,1,1,long?"#ccfff4":"#ffdb85");
        if(i%30<8)r(x+i,top+1,1,1,long?"#79ffe0":"#ffb36b");
      }
      r(x-1,a,1,5,ink);r(x+w,a+o.drop,1,5,ink);
      if(["skyline","launch","rooftop","underpass","antenna"].includes(o.line)){
          for(let j=0;j<3;j++){
            const u=x+w-32+j*10;
            l(u-3,a-10,u+1,a-15,"#ffdd55",2);
            l(u+1,a-15,u+5,a-10,"#ffdd55",2);
          }
      }
    } else if(o.kind==="bench") {
      for(const i of [7,w-10]){
        r(x+i,a+2,5,28,ink);r(x+i+1,a+2,2,26,"#427187");
        r(x+i-2,y-3,9,3,ink);
      }
      for(const b of [0,7,15]) {
        r(x-1,a+b,w+2,7,ink);r(x+1,a+b+1,w-2,4,"#d56b44");
        r(x+1,a+b+1,w-2,1,"#ffbf68");
        for(const i of [9,w-8])r(x+i,a+b+2,2,2,ink);
      }
    } else if (o.kind==="box") {
      if(o.area===2){
        r(x,a,w,h,ink);r(x+2,a+2,w-4,h-4,"#b64c3c");
        for(let i=4;i<w-6;i+=7)r(x+i,a+5,3,h-10,"#83323a");
        r(x+1,a+1,w-2,2,"#ffca78");text("SK8",x+w/2,a+12,"#fff2bb",1,"center",1);
        return;
      }
      r(x,a,w,h,ink);r(x+2,a+2,w-4,h-4,"#69618c");
      r(x+2,a+2,w-4,2,"#ffdda0");r(x+2,a+5,w-4,2,"#342844");
      for(let i=4;i<w-7;i+=9)l(x+i,a+17,x+i+5,a+10,o.area===4?"#ff5bca":o.area===1?"#70edc8":"#fcb850",4);
      r(x+2,a+h-4,w-4,2,"#3f345f");
    }
  }
  function wall(zone,g,key){
    const x=Math.round(g.screenX+zone.x-g.x),w=zone.w,y=289+Math.round(zone.base-g.camera)-102;
    if(x>640||x+w<0)return;
    const active=g.wall===zone,accent=active?"#ffdc50":"#6ffbd7";
    r(x,y,w,102,ink);
    for(let j=0;j<9;j++){
      for(let i=2-j%2*13;i<w-2;i+=26){
        const left=Math.max(2,i);
        r(x+left,y+9+j*10,Math.min(w-2,i+25)-left,9,["#51456c","#493d64","#564970"][(j+Math.floor(i/26)+3)%3]);
      }
    }
    r(x+1,y+1,w-2,3,accent);
    for(let i=2;i<w-7;i+=10)r(x+i,y+4,5,4,accent);
    r(x+2,y+96,w-4,4,"#352c4e");
    for(let i=17;i<w-30;i+=26){
      l(x+i-6,y+44,x+i+4,y+53,active?accent:"#998ab4",4);
      l(x+i+4,y+53,x+i-6,y+62,active?accent:"#998ab4",4);
    }
    const label=key+"  WALLRIDE";
    const half=label.length*3+7,c=x+half+14;
    if(!active){
      r(c-half,y+16,half*2,17,ink);
      text(label,c,y+21,accent,1,"center");
    }
    const edge=x+w-12;
    for(let i=0;i<3;i++){
      const v=y+24+i*12;
      l(edge-10,v,edge,v-9,"#ffdc50",3);
      l(edge-7,v-9,edge,v-9,"#ffdc50",3);
      l(edge,v-9,edge,v-2,"#ffdc50",3);
    }
    if(active)r(x+3,y+91,Math.min(w-6,g.x-zone.x),2,accent);
  }
  return {background,ground,obstacle,wall};
})();

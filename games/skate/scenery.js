"use strict";
const Scenery=(()=>{
  const {rect:r,line:l,layer,blit,scroll,disk,seeded,text,spark,drawInto,revealRight}=Pixels;
  const rand=seeded(9012);
  const buffer=layer(640,324,()=>{});
  const skies=[null,["#357acb","#7edbf3","#ffffbf"],["#40596d","#c48468","#ffd884"],
    ["#0395cb","#5fe0f0","#fff5b1"],["#11112f","#442384","#d146a2"],["#342373","#bc559a","#ffbd8b"],["#714695","#f06d84","#ffbd5b"],["#101529","#20293e","#53506b"]];
  function mix(a,b,f){
    return "#"+[1,3,5].map(i=>{
      const n=parseInt(a.slice(i,i+2),16),m=parseInt(b.slice(i,i+2),16);
      return Math.round(n+(m-n)*f).toString(16).padStart(2,"0");
    }).join("");
  }
  function sky(id) {
    return layer(640,324,()=>{
      const [a,b,c]=skies[id];
      for(let y=0;y<324;y+=3){
        r(0,y,640,3,y<116?mix(a,b,y/116):mix(b,c,Math.min(1,(y-116)/98)));
      }
      const [x,y,size]=[null,[517,83,29],[462,140,51],[478,93,36],[518,74,25],[495,100,38],[438,161,56],[300,-150,1]][id];
      for(let i=40;i>0;i-=5)disk(x,y,size+i,"#fffbbb0b");
      disk(x,y,size,id===4?"#fbeafe":"#fff7b2");
      if(id===4){
        disk(x-8,y-7,24,"#452482");
        for(let i=0;i<130;i++)r(rand(0,639),rand(0,140),1,1,"#eab3f4");
      }else{
        for(let i=0;i<16;i++){
          const u=rand(0,635),v=rand(118,175);
          r(u,v,rand(10,95),rand(1,3),"#fff0c47a");
        }
      }
    });
  }
  function clouds(id){
    return layer(950,190,()=>{
      for(let i=0;i<9;i++){
        const x=i*112+rand(-23,14),y=rand(40,151);
        const main=id===2?"#7a656b96":"#fffbe8e0",shade=id===2?"#e9a47e":"#c7f5f8";
        for(let j=0;j<7;j++){
          const w=rand(6,23);
          for(let k=0;k<w;k+=3){
            const b=Math.floor(Math.sqrt(w*w-k*k));
            r(x+11*j-b,y-k,2*b,3,main);
          }
        }
        r(x-17,y+2,112,3,shade);
        r(x-33,y+8,54,2,shade);
      }
    });
  }
  function palm(x,y,s){
    const dark="#263552",mid="#126568",light="#50ac72";
    for(let j=0;j<230-y+85;j+=4){
      const offset=Math.round(s*(j*.16-j*j*.0006));
      r(x+offset-4,y+j,9,5,dark);
      r(x+offset-3,y+j,4,3,"#87475a");
      r(x+offset-2,y+j,3,1,"#ce8251");
    }
    for(const dir of [-1,1]){
      for(let a=0;a<4;a++){
        const len=[47,58,43,23][a];
        for(let j=0;j<len;j++){
          const u=x+j*dir,v=y+Math.round(j*(a*.46-1.42)+j*j*(1.17/len));
          const thick=Math.ceil(9*Math.sin(j/len*Math.PI));
          const extra=j%7<2?0:Math.min(10,thick+2);
          r(u,v,1,2+thick+extra,dark);
          r(u,v,1,thick,mid);
          if(a<3)r(u,v,1,2,light);
        }
      }
    }
    disk(x,y+5,4,dark);
  }
  function hills(id) {
    return layer(1040,324,()=>{
      for(let band=0;band<3;band++){
        for(let x=0;x<1040;x+=3){
          const y=Math.floor(143+band*26+Math.sin(x*.021+band)*12+Math.sin(x*.052)*6+rand(-2,2));
          r(x,y,3,215-y,["#6298ab","#458685","#316273"][band]);
        }
      }
      if(id===3)return;
      for(let x=0;x<1040;x+=11){
        let y=rand(155,205);
        r(x,y,10,75,"#47748a");r(x,y,3,75,"#68929e");
        for(let j=3;j<48;j+=6)r(x+4,y+j,4,2,"#b8e4de");
      }
      for(let x=0;x<1040;x+=7) {
        const y=rand(204,222),size=rand(9,24);
        disk(x,y,size,"#437954");disk(x-2,y-5,size-4,"#70a54b");
        disk(x-4,y-8,size-8,"#a4bf4e");
      }
    });
  }
  const park=layer(1080,324,()=>{
    for(const [x,y] of [[52,98],[340,120],[791,104]]){
      r(x,y,4,163,"#374c6d");r(x+2,y,1,163,"#adbbbf");
      r(x-18,y,40,16,"#263950");
      for(let j=0;j<5;j++)for(let k=0;k<2;k++){
        r(x-16+j*7,y+2+k*7,5,5,"#f9eda7");r(x-16+j*7,y+2+k*7,5,2,"#fffbd9");
      }
    }
    for(const x of [165,614,904])palm(x,rand(102,156),1);
    r(0,197,1080,3,"#304766");r(0,201,1080,1,"#bce3d0");
    for(let x=0;x<1080;x+=12){
      r(x,197,2,66,"#334765");
      for(let j=0;j<5;j++){
        l(x,202+j*12,x+12,214+j*12,"#38465f76");
        l(x+12,202+j*12,x,214+j*12,"#38465f76");
      }
    }
    for(let i=0;i<5;i++){
      const x=42+i*216;
      r(x,190,83,24,"#222443");
      r(x+2,192,79,20,i%2?"#da4d61":"#46428b");
      text(i%2?"SKATE":"DROP IN",x+41,199,"#fff1c8",1,"center",1);
      for(const u of [x+3,x+72])for(let n=0;n<4;n++)r(u+n%2*4,194+4*n,4,4,"#ffe8d8");
    }
    r(0,250,1080,74,"#807793");
    for(let x=0;x<1080;x++){
      const d=Math.min(x%360,360-x%360);
      const h=d<49?58:d<110?Math.round(58*(1-Math.sqrt(1-((110-d)/61)**2))):0;
      const y=275-h;
      r(x,y,1,76,"#848098");r(x,y+3,1,24,"#b5b4b8");
      r(x,y,1,3,"#374055");r(x,y-1,1,1,"#fcdea0");
      if(x%25<3)r(x,y+3,1,21,"#9f9eae");
      if(x%10<5)r(x,y+4,1,5,"#445574");
      else r(x,y+9,1,5,"#445574");
    }
    for(const x of [3,328,692,1038]){
      for(const [w,col] of [[8,"#56426e"],[5,"#ec6575"],[2,"#ffca65"]]){
        l(x,258,x+10,236,col,w);l(x+10,236,x+17,257,col,w);
        l(x+17,257,x+32,234,col,w);l(x+32,234,x+46,250,col,w);
      }
    }
  });
  const harbor=layer(1160,324,()=>{
    for(let x=0;x<1160;x+=34){
      const y=rand(160,226);
      r(x,y,35,135,"#755965");r(x+6,y-15,9,15,"#715662");
      for(let i=0;i<4;i++)r(x+5+i*7,y+6,3,7,"#ffac69");
    }
    for(const x of [60,390,740,945]){
      const col="#4c4457";
      r(x,96,12,153,col);r(x-68,104,224,6,col);
      for(let k=-68;k<144;k+=14){
        l(x+k,103,x+k+7,95,col);l(x+k+7,95,x+k+14,103,col);
      }
      r(x-68,94,224,2,col);
      l(x,94,x+5,58,col,3);l(x+5,58,x+12,94,col,3);
      l(x-56,94,x+5,58,col);l(x+5,58,x+136,94,col);
      r(x-58,108,32,14,col);
      r(x+13,109,14,10,col);r(x+15,111,8,5,"#f79d65");
      r(x+96,110,1,40,col);r(x+105,110,1,40,col);
      r(x+96,150,10,5,col);r(x+99,155,4,6,col);
    }
    for(const x of [263,301,629,901]){
      const y=x===263?56:rand(50,97);
      r(x,y,16,185,"#563f50");r(x+2,y,4,185,"#9b615c");
      for(let i=0;i<3;i++)r(x,y+6+i*20,16,9,"#d4a080");
      r(x-2,y,20,3,"#372e45");
    }
    r(0,205,1160,100,"#48394c");
    for(let x=0;x<1160;x+=82){
      r(x,192,75,31,"#614653");r(x,189,78,3,"#382f46");
      for(let j=0;j<7;j++)r(x+5+j*10,198,7,10,j%3?"#ffae54":"#956068");
    }
  });
  const train=layer(1200,324,()=>{
    for(let i=0;i<5;i++){
      const x=208*i;
      r(x,181,201,41,"#222539");r(x+4,177,193,40,"#9b6161");
      r(x+5,180,191,29,"#c0a08d");r(x+3,205,195,5,"#e35434");
      for(let k=0;k<10;k++){
        const u=x+8+19*k;
        r(u,184,15,16,"#32354a");r(u+1,185,13,11,k%4?"#ffbd67":"#987263");
        r(u+6,185,1,12,"#595165");
        if(k%4===0)r(u,199,15,15,"#655562");
      }
      for(const u of [8,19,179,190])disk(x+u,220,5,"#242033");
    }
  });
  const yard=layer(1140,324,()=>{
    r(0,223,1140,12,"#252339");r(0,223,1140,2,"#ffc374");
    r(0,234,1140,90,"#39354a");
    for(let x=0;x<1140;x+=190){
      r(x,230,9,62,"#1e2133");l(x+8,256,x+27,234,"#1e2133",5);
      const color=rand(0,1)?"#974342":"#326374";
      r(x+38,239,123,51,"#1e2133");r(x+40,241,119,47,color);
      for(let j=0;j<14;j++)r(x+44+j*8,244,4,41,"#251e394f");
      text("CARGO",x+100,254,"#e9bd89",2,"center",1);
      r(x+38,239,123,2,"#d18862");
    }
  });
  function boat(x,y){
    l(x,y,x,y-40,"#434972",2);
    for(let i=0;i<31;i++){
      r(x+2,y-38+i,1+Math.floor(i*.57),1,"#fff6d5");
      r(x-2-Math.floor(i*.4),y-38+i,1+Math.floor(i*.4),1,"#f65a5b");
    }
    r(x-15,y-4,38,3,"#39395b");r(x-11,y-1,30,3,"#f88b5d");
  }
  const beach=layer(1200,324,()=>{
    r(0,255,1200,69,"#e6a665");r(0,250,1200,21,"#ffe39a");
    for(let i=0;i<120;i++)r(rand(0,1199),rand(255,280),rand(1,5),1,"#dda069");
    for(let x=100;x<1190;x+=300){
      const col=x%600===100?"#f45866":"#15799a";
      r(x,220,4,39,"#844553");
      for(let j=-38;j<=38;j++){
        const height=Math.round(17*Math.sqrt(1-(j/38)**2));
        r(x+j,226-height,1,height+Math.round(2*Math.cos(j*.4)),Math.floor((j+38)/15)%2?col:"#fff3ba");
      }
      r(x-1,206,5,4,col);
    }
    for(const x of [175,827]){
      r(x,223,7,39,"#6e4662");r(x+52,223,7,39,"#6e4662");
      l(x,226,x+55,259,"#6e4662",3);l(x+55,226,x,259,"#6e4662",3);
      r(x-11,222,78,7,"#452c50");r(x-2,191,62,31,"#fd7563");
      r(x+1,193,56,13,"#224961");r(x+29,193,3,13,"#ffd994");
      r(x-8,187,74,5,"#f14853");r(x-6,184,70,3,"#fff3c5");
      r(x+23,211,12,4,"#fff9e0");r(x+27,207,4,12,"#fff9e0");
      r(x+52,152,2,32,"#584457");r(x+54,152,21,11,"#ef3645");
    }
    r(408,221,238,8,"#673b51");
    for(let i=0;i<8;i++){
      const u=409+i*31;
      r(u,213,5,39,"#815654");l(u,215,u+31,215,"#af7854",2);
      l(u,224,u+28,245,"#70454c",2);
    }
    r(500,177,89,45,"#984952");r(504,188,80,27,"#35455d");
    for(let i=0;i<10;i++)r(499+i*9,173,9,15,i%2?"#f96869":"#ffdd9c");
    for(let i=0;i<7;i++)r(508+i*11,205,5,10,i%2?"#78ebcb":"#faba4b");
    r(512,155,66,19,"#313347");text("TIKI BAR",545,161,"#ffe57b",1,"center");
    for(const x of [44,346,595,960,1108])palm(x,rand(83,141),x%3?1:-1);
    r(0,268,1200,5,"#975c54");r(0,268,1200,1,"#ffe3ab");
    for(let x=0;x<1200;x+=50)r(x,265,6,40,"#7f4e4b");
  });
  function towers(far){
    return layer(1160,324,()=>{
      for(let x=0;x<1160;){
        const w=rand(38,85),y=far?rand(68,189):rand(128,215);
        const col=far?"#342754":"#171935",lit=rand(0,1)?"#f35ccd":"#24dfec";
        r(x,y,w,312-y,col);r(x+7,y-7,w-23,9,col);
        r(x+11,y-27,2,23,col);r(x+11,y-29,2,2,"#ff709a");
        r(x,y,w,2,lit);r(x+1,y+2,3,176,far?"#613882":"#392b6d");
        for(let j=y+8;j<282;j+=9){
          r(x+7,j,w-12,5,far?"#583075":"#24264f");
          for(let i=x+8;i<x+w-5;i+=7)if(rand(0,4)===1)r(i,j,4,4,far?"#a055a9":lit);
        }
        x+=w+rand(2,8);
      }
    });
  }
  const shopfront=layer(1080,324,()=>{
    r(0,268,1080,56,"#161731");
    for(let x=0;x<1080;x+=180){
      const neon=x%360?"#ff5aac":"#45f8e6";
      r(x,204,120,76,"#12152e");r(x+3,206,114,30,neon);
      r(x+5,208,110,26,"#191331");
      text(x%360?"ARCADE":"NIGHT",x+60,214,neon,2,"center",1);
      for(let i=0;i<4;i++){
        r(x+6+i*28,239,23,37,"#48266d");
        for(let j=0;j<8;j++)r(x+6+i*28,241+j*4,23,1,"#251e50");
      }
      r(x+139,162,4,123,"#16132e");r(x+125,162,31,5,neon);
      for(let j=20;j>3;j-=3)disk(x+140,167,j,"#f447fc0d");
      r(x+127,165,27,2,"#fff5ff");
      r(x+2,281,115,2,neon);
    }
  });
  const backdrops=skies.map((_,i)=>i?sky(i):null);
  const cloudLayers=[null,clouds(1),clouds(2),clouds(3)];
  const mountains=hills(1),coast=hills(3),far=towers(true),near=towers(false);
  const tokyo=layer(1080,324,()=>{
    for(let x=0;x<1080;x+=60){
      const y=rand(86,164);
      r(x,y,58,286-y,"#362954");r(x+4,y-8,20,8,"#352c54");
      for(let j=0;j<6;j++)for(let k=0;k<8;k++)r(x+5+k*6,y+6+j*11,4,6,rand(0,4)?"#644478":"#ffc478");
      if(x%120===0){
        r(x+34,y-6,21,65,"#1b213f");r(x+36,y-4,17,61,x%240?"#35e6f4":"#ff407c");
        for(let i=0;i<4;i++)text("SK8!"[i],x+40,y+i*15,"#361c49",2);
      }
    }
    for(const x of [165,790]){
      for(let i=0;i<4;i++){
        const w=10+i*7,y=69+i*21;
        r(x-w,y,w*2,24,"#a83752");
        for(let k=4;k<w*2;k+=8)r(x-w+k,y+6,3,11,"#ffca73");
        for(let k=-w-9;k<w+10;k++){
          const v=y+Math.min(3,Math.abs(k)*.35)-Math.max(0,Math.abs(k)-w)*.6;
          r(x+k,v,1,7,"#211736");r(x+k,v+6,1,2,"#f46466");
        }
      }
      r(x-1,36,3,33,"#1b1a34");disk(x,48,3,"#ffb96a");
    }
  });
  const garden=layer(1120,324,()=>{
    r(0,221,1120,84,"#292444");r(0,223,1120,4,"#9f557d");
    for(let x=12;x<1120;x+=32)r(x,237,19,25,"#453860");
    for(const x of [95,428,608,972]){
      l(x,292,x-18,184,"#281734",12);
      for(let i=0;i<15;i++){
        const u=x+rand(-73,69),v=rand(143,192)+Math.abs(u-x)*.28;
        l(x-11,225,u,v,"#311e40",4);
        disk(u,v,19,"#9c3463");disk(u,v-7,17,"#e4608e");disk(u-6,v-13,11,"#ff96ad");
        for(let k=0;k<12;k++)r(u+rand(-10,10),v+rand(-20,11),3,2,"#ffcad1");
      }
    }
    for(let x=0;x<1120;x+=40){r(x,252,6,43,"#1b162f");r(x,252,6,3,"#ffbf6e");}
    r(0,258,1120,5,"#ac3855");r(0,267,1120,3,"#ac3855");
  });
  const walk=layer(1200,324,()=>{
    r(0,263,1200,51,"#673557");r(0,264,1200,5,"#ff9870");
    for(let x=0;x<1200;x+=45)r(x,244,4,24,"#493257");
    r(0,242,1200,4,"#613352");
    for(const x of [54,490,840]){
      r(x,190,108,76,"#8d4368");r(x+9,207,90,35,"#342e50");
      for(let j=0;j<12;j++)r(x+9*j,187,9,16,j%2?"#f96869":"#ffdd9c");
      r(x+16,164,76,23,"#362a4d");text("VENICE",x+54,169,"#ffd78d",2,"center");
      r(x+5,238,98,6,"#ffc578");
      for(let i=0;i<4;i++)r(x+17+i*20,226,6,12,i%2?"#53dacf":"#ffa056");
    }
    for(const x of [187,266,693,1020,1117])palm(x,rand(97,161),x%2?1:-1);
  });
  const station=layer(1120,324,()=>{
    r(0,0,1120,324,"#16162b");
    for(let i=0;i<14;i++){
      const x=i*80;
      for(let j=0;j<12;j++)r(x,81+j*12,79,11,j===5?"#da4d4d":"#454865");
      l(x,0,x+72,78,"#414259",8);
      for(let j=0;j<3;j++)r(x,41+j*8,80,4,"#835061");
      r(x,230,80,52,"#212037");
    }
    for(const x of [75,635]){
      r(x,101,220,36,"#14152c");r(x+4,105,212,2,"#ffb542");
      disk(x+20,119,10,"#ed6a33");text("3",x+20,115,"#fff8c4",1,"center");
      text("UNDERGROUND",x+40,113,"#fff0c7",2);text(">>",x+188,113,"#ffbc63",2);
    }
  });
  const pillars=layer(1120,324,()=>{
    r(0,230,1120,75,"#262944");r(0,230,1120,3,"#ffac49");
    for(let x=0;x<1120;x+=280){
      r(x,0,24,290,"#101426");r(x+4,0,12,290,"#48425d");
      for(let j=0;j<5;j++)r(x+2,180+9*j,20,5,"#df8242");
      for(let j=0;j<85;j++)r(x+30+rand(0,160),rand(238,276),rand(1,4),2,"#756184");
      const word=x%560?"GRIT":"RUSH";
      for(let j=0;j<4;j++){
        const u=x+48+27*j,v=242+rand(-5,5);
        text(word[j],u+3,v+4,"#161328",4,"left",2);
        text(word[j],u,v,x%560?"#fa568f":"#4ee0db",4,"left",2);
        r(u+5,v+26,2,12,"#ffda78");
      }
      r(x+47,73,170,7,"#22203b");r(x+52,75,160,4,"#aaffee");
    }
  });
  function sunset(x,t){
    r(0,191,640,94,"#a55781");
    for(let i=0;i<72;i++){
      const y=191+i*1.12;
      r(408+Math.sin(t*2+i)*28,y,25+i*.6,1,"#ffb46f");
      r((i*73+640-(t*8+x*.1)%640)%640,y,13,1,"#ff9572");
    }
    for(const cx of [260-x*.14%1080,1340-x*.14%1080]){
      const col="#60345c";
      for(let j=0;j<2;j++)l(cx,142,cx+44*j-22,210,col,4);
      for(let j=0;j<14;j++){
        const a=t*.14+j*Math.PI/7,b=a+Math.PI/7;
        const px=cx+Math.cos(a)*53,py=141+Math.sin(a)*53;
        l(px,py,cx+Math.cos(b)*53,141+Math.sin(b)*53,col,3);l(cx,141,px,py,col);
        r(px-5,py,11,8,col);r(px-3,py+1,7,3,"#ffc585");
      }
      r(cx-149,207,316,8,col);
      for(let j=0;j<10;j++)r(cx-135+j*31,213,5,21,col);
    }
    scroll(walk,x*.56);
  }
  function paint(id,x,t){
    if(id===0)return City.background(x,t);
    blit(backdrops[id],0,0);
    if(id<4)scroll(cloudLayers[id],x*.05+t*3);
    if(id===5){
      scroll(tokyo,x*.21);scroll(train,x*.34+t*167);scroll(garden,x*.62);
      for(let i=0;i<36;i++)r((i*93+700-(x*.46+t*19)%700)%700+6*Math.sin(t+i), (i*37+t*26)%274,3,2,"#ffd0dc");
    }else if(id===6)sunset(x,t);
    else if(id===7){
      scroll(station,x*.23);scroll(train,x*.35+t*128,-7);scroll(pillars,x*.67);
      for(let i=0;i<4;i++){
        const u=53+i*280-x*.67%280;
        if(Math.sin(t*5+i)>.94)r(u,74,158,5,"#385661");
        else for(let j=0;j<7;j++)r(u-j*2,80+j*9,158+j*4,9,"#81efe80b");
      }
    }else if(id===1){
      scroll(mountains,x*.19);scroll(park,x*.58);
    }else if(id===2){
      scroll(harbor,x*.18);
      for(let i=0;i<12;i++){
        const y=randSmoke(i,t),u=Math.round(268-x*.18+i*5);
        disk(((u%1160)+1160)%1160,y,6+i,"#534e6155");
      }
      scroll(train,x*.37+t*115);
      scroll(yard,x*.65);
    }else if(id===3){
      scroll(coast,x*.085,25);
      r(0,184,640,72,"#107da5");r(0,203,640,48,"#13b8c2");r(0,229,640,24,"#60e3d1");
      for(let i=0;i<115;i++){
        const y=186+i*27%66,u=(i*83+640-(t*8+x*.14)%640)%640;
        r(u,y+Math.sin(t*2+i)*1.3,4+i%15,1,i%4?"#cbfff2a1":"#fffad3");
      }
      for(let i=0;i<3;i++)boat((i*328+931-(x*.16+t*9)%910)%910-20,194+i*11+Math.round(2*Math.sin(t*2+i)));
      scroll(beach,x*.58);
    }else{
      scroll(far,x*.13);scroll(near,x*.26);
      scroll(shopfront,x*.6);
      // A subway entrance scrolls behind the rideable surfaces.
      const gate=1090-(x*.69+350)%1510;
      if(gate<640&&gate>-390){
        r(gate,123,390,180,"#151330");r(gate,122,390,6,"#cb4caa");
        for(let i=0;i<8;i++){
          r(gate+15+i*49,131,22,4,"#73eafc");
          r(gate+12+i*49,220,25,2,"#5b3789");
        }
        for(const u of [gate,gate+370]){
          r(u,114,20,180,"#38285e");r(u+3,119,3,162,"#e460e0");
          r(u+5,119,10,162,"#482760");
        }
        for(let i=0;i<4;i++){
          const u=gate+95+i*48,v=174,neon=Math.floor(t*3)%4===i?"#fff0c3":"#9845bc";
          l(u,v-12,u+12,v,neon,5);l(u+12,v,u,v+12,neon,5);
        }
      }
      for(let i=0;i<118;i++){
        const y=(i*87+t*(177+i%5*37))%309;
        const u=(i*239+710-(x*.41+t*67)%700)%700;
        l(u,y,u-2,y+7,"#a5caf480");
      }
    }
  }
  function randSmoke(i,t){return Math.round(54-4*i+Math.sin(t*1.6+i*.35)*5);}
  // Paint terrain on each side of a bridge pier. The rider passes the pier at the music change.
  const bridges=Skate.places.map((name,id)=>layer(240,324,()=>{
    const edge="#211c38",steel="#504460",light="#897690";
    r(91,0,58,324,edge);r(94,0,52,324,steel);
    r(94,0,7,324,light);r(134,0,12,324,"#392f4e");
    for(let y=22;y<324;y+=51){
      r(94,y,52,2,"#342b47");r(94,y+2,40,1,"#685975");
      for(const u of [104,128])r(u,y+7,2,2,edge);
    }
    for(let i=0;i<32;i++){
      r(59+i,54+i,122-2*i,1,edge);
      r(63+i,54+i,114-2*i,1,steel);
    }
    r(30,0,180,56,edge);r(34,0,172,46,steel);
    r(34,24,172,3,light);r(34,29,172,3,edge);
    for(let i=0;i<3;i++)r(64+46*i,48,20,3,"#ffdd88");
    r(33,102,174,40,edge);r(36,105,168,34,"#c9ffea");
    r(38,107,164,30,["#744176","#226353","#874133","#13607b","#543299","#b52d63","#994350","#204557"][id]);
    text(name,106,name.length>11?119:115,"#fff9ec",name.length>11?1:2,"center");
    r(174,120,18,4,"#fff9ec");
    l(185,115,192,122,"#fff9ec",3);l(192,122,185,129,"#fff9ec",3);
    for(let i=0;i<3;i++){
      r(103+i*8,193-i*6,13,16,["#bd87a0","#e59c63","#8bbec6"][i]);
      for(let j=0;j<3;j++)r(105+i*8,196-i*6+j*3,8-j,1,steel);
    }
  }));
  function draw(g,x,t){
    if(g.practice||g.course)return paint(g.district,x,t);
    const duration=Skate.AREA_DURATION;
    const boundary=Math.round(g.t/duration)*duration;
    const pier=Math.round(g.screenX+(boundary-g.t)*g.pace(boundary));
    if(!boundary||pier>760||pier< -120)return paint(g.district,x,t);
    const next=Skate.district(g.start,boundary);
    if(pier<=0)paint(next,x,t);
    else{
      paint(Skate.district(g.start,boundary-1),x,t);
      if(pier<640){
        drawInto(buffer,()=>paint(next,x,t));
        revealRight(buffer,pier);
      }
    }
    blit(bridges[next],pier-120,0);
    const signal=["#ffb188","#88efaa","#ffd267","#68dded","#fb6adc","#ff9bb6","#ff934e","#88eceb"][next];
    for(let i=0;i<5;i++){
      const lit=Math.floor(t*6)%5===i;
      r(pier-70+i*30,36,19,4,lit?"#fff9bd":signal);
      r(pier-70+i*30,41,19,1,signal);
    }
    return {pier,next};
  }
  return {draw};
})();

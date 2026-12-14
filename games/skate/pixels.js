"use strict";
const Pixels = (() => {
  const screen = document.querySelector("canvas");
  let c = screen.getContext("2d",{alpha:false});
  c.imageSmoothingEnabled = false;
  function rect(x,y,w,h,color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  }
  function line(x,y,x2,y2,color,size=1) {
    const n = Math.ceil(Math.max(Math.abs(x2-x),Math.abs(y2-y))) || 1;
    const d = Math.floor(size/2);
    for(let i=0;i<=n;i++) rect(x+(x2-x)*i/n-d,y+(y2-y)*i/n-d,size,size,color);
  }
  function disk(x,y,r,color) {
    for(let i=-r;i<=r;i++){
      const w = Math.round(Math.sqrt(r*r-i*i));
      rect(x-w,y+i,2*w+1,1,color);
    }
  }
  function layer(w,h,draw) {
    const img = document.createElement("canvas");
    img.width=w; img.height=h;
    const orig=c;
    c=img.getContext("2d");
    c.imageSmoothingEnabled=false;
    draw();
    c=orig;
    return img;
  }
  function blit(img,x,y) { c.drawImage(img,Math.round(x),Math.round(y)); }
  function revealRight(img,x){
    c.drawImage(img,x,0,img.width-x,img.height,x,0,img.width-x,img.height);
  }
  function drawInto(img,draw){
    const orig=c;
    c=img.getContext("2d");
    try { draw(); } finally { c=orig; }
  }
  function fade(opacity,draw){
    c.save();
    c.globalAlpha=opacity;
    try{draw();}finally{c.restore();}
  }
  function place(img,x,y,scale=1,opacity=1){
    c.save();
    c.globalAlpha=opacity;
    c.drawImage(img,Math.round(x),Math.round(y),Math.round(img.width*scale),Math.round(img.height*scale));
    c.restore();
  }
  function scroll(img,x,y=0) {
    for(let i=-Math.floor(x%img.width);i<640;i+=img.width) blit(img,i,y);
  }
  function seeded(seed) {
    return (min,max) => {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return min+Math.floor(seed/4294967296*(max-min+1));
    };
  }
  const glyphs={
    "↑":[4,14,21,4,4,4,4],"↓":[4,4,4,4,21,14,4],É:[2,4,31,16,30,16,31],A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
    D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
    G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[31,4,4,4,4,4,31],
    J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
    M:[17,27,21,21,17,17,17],N:[17,25,25,21,19,19,17],O:[14,17,17,17,17,17,14],
    P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],
    S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
    V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],
    Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],
    0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],
    3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
    6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],
    9:[14,17,17,15,1,1,14],Å:[4,10,14,17,31,17,17],Æ:[15,20,20,31,20,20,23],
    Ø:[15,19,21,21,21,25,30],"-":[0,0,0,31,0,0,0],"+":[0,4,4,31,4,4,0],
    ".":[0,0,0,0,0,6,6],"/":[1,1,2,4,8,16,16],"!":[4,4,4,4,4,0,4],
    "%":[25,26,2,4,8,11,19],"?":[14,17,1,2,4,0,4],":":[0,4,4,0,4,4,0],">":[16,8,4,2,4,8,16],"<":[1,2,4,8,4,2,1],",":[0,0,0,0,0,4,8]
  };
  function text(str,...args){raw(Lang.t(str),...args);}
  function raw(str,x,y,color="#fff6dc",s=1,align="left",weight=0) {
    str=String(str).toUpperCase();
    const step = 6*s+weight, w = step*str.length-s;
    x = Math.round(x-(align==="center"?w/2:align==="right"?w:0));
    for(const ch of str) {
      const glyph=glyphs[ch];
      if(glyph) glyph.forEach((v,j)=>{
        for(let i=0;i<5;i++) if(v&(16>>i)) rect(x+i*s,y+j*s,s+weight,s,color);
      });
      x+=step;
    }
  }
  function spark(x,y,r,col) {
    for(let i=-r;i<=r;i++){
      const w=Math.round((1-Math.abs(i)/r)**3 * r*.82);
      rect(x-w,y+i,2*w+1,1,col);
    }
  }
  return {rect,line,disk,layer,blit,scroll,seeded,text,raw,spark,drawInto,place,revealRight,fade};
})();

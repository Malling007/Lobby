"use strict";
const Rider = (() => {
  const {rect:r,line:l,disk}=Pixels;
  const edge="#191329";
  function poly(points,col) {
    const ys=points.map(p=>p[1]);
    for(let y=Math.min(...ys);y<Math.max(...ys);y++){
      const xs=[];
      for(let i=0;i<points.length;i++){
        const [a,b]=points[i], [u,v]=points[(i+1)%points.length];
        if ((b<=y && v>y)||(v<=y && b>y)) xs.push(Math.round(a+(u-a)*(y-b)/(v-b)));
      }
      xs.sort((a,b)=>a-b);
      for(let i=0;i<xs.length;i+=2) r(xs[i],y,xs[i+1]-xs[i]+1,1,col);
    }
  }
  function board(x,y,spin,flip,angle,grind,rotation,deck) {
    const cos=Math.cos(spin),sin=Math.sin(spin);
    const fx=Math.sin(flip),fy=Math.cos(flip);
    const wheels=grind?0:4;
    const centerY=y-(grind?3:6);
    function pt(i,j=0) {
      return [x+Math.round(i*cos-j*sin),centerY+Math.round(i*angle*cos+i*sin*.27+j*cos*.14)-Math.max(0,Math.abs(i)-21)*.55];
    }
    for(let pass=0;pass<2;pass++){
      for(let i=-26;i<=26;i++) {
        const [a,b]=pt(i,-5),[c,d]=pt(i,5);
        const size=Math.round(Math.abs(fx)*6);
        const color=fy<0?Collection.pattern(deck,i,0):Gear.pixel(deck,i,0,true);
        l(a,b,c,d,pass?color:edge,pass?size+1:size+3);
        if(pass){
          for(let j=-Math.floor(size/2);j<=size/2;j++){
            l(a,b+j,c,d+j,fy<0?Collection.pattern(deck,i,j*2):Gear.pixel(deck,i,j*2,true));
          }
          l(a,b+size/2+1,c,d+size/2+1,Collection.pattern(deck,i,0),2);
        }
      }
    }
    if(!grind)for(const i of [-16,16]) {
      const [u,v]=pt(i), wy=v+Math.round(wheels*fy);
      l(u-2,v,u+2,v,deck.truck,2);l(u,v,u,wy,deck.truck,3);
      disk(u,wy,3,edge);disk(u,wy,2,deck.wheel);r(u,wy,1,1,deck.ring?deck.truck:edge);
      r(u+1.6*Math.cos(rotation),wy+1.6*Math.sin(rotation),1,1,deck.accent);
    }
  }
  function effects(g,t,kit,x,y){
    if(!kit||g.dead)return;
    const {look,color,item}=kit,phase=t*21;
    const fx=key=>item(key).kind==="fx"?item(key).id:0;
    if(fx("fire")&&g.speed>230&&!g.rail&&!g.air){
      if(fx("fire")===2){
        for(let i=0;i<32;i++){
          const z=i*.26+phase*.28;
          r(x-16-i,y-5+Math.cos(z)*i*.25,2,2,item("fire").detail);
          r(x-16-i,y-4+Math.sin(z)*i*.24,2,3,color("fire"));
        }
      }else for(let j=0;j<20;j++){
        const d=1+(j*7+phase)%23;
        r(x-17-d,y-4-Math.abs(Math.sin(j+d*.18))*d*.53,4,3,j%3?color("fire"):"#fff193");
      }
    }
    if(fx("trail")&&g.air&&(g.trick||g.spin||g.halfTurns)){
      for(let i=0;i<42;i++){
        const h=3*Math.sin((phase-i)*.3),v=y-7+h-i*g.vy/340;
        r(x-i-12,v,2,2,color("trail"));
        if(i<30)r(x-i-10,v-4,2,1,item("trail").detail);
        if(fx("trail")===2){
          r(x-i-12,v+4,2,2,"#64ffcb");r(x-i-12,v+7,2,1,"#ffdf67");
          if((i+Math.floor(phase))%14===0)Pixels.spark(x-i-12,v+1,3,"#fff9ce");
        }
      }
    }
    if(fx("stars")&&g.manual&&g.t-g.manualAt>.55){
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3+phase*.2;
        if(fx("stars")===2)Pixels.spark(x+30*Math.cos(a),y-13+9*Math.sin(a),3,color("stars"));
        else Pixels.spark(x-18-(phase*2+i*11)%48,y-6-(i*7+phase)%18,2+i%3,color("stars"));
      }
    }
    if(fx("pop")&&g.t-g.perfectAt<.45){
      if(fx("pop")===2){
        const d=12+68*(g.t-g.perfectAt);
        for(let i=0;i<64;i++){
          const a=i*Math.PI/32;
          r(x+d*Math.cos(a),y-14+.45*d*Math.sin(a),3,2,i%8?color("pop"):"#fff8cc");
        }
      }else for(let i=0;i<10;i++){
        const a=i*Math.PI/5,d=15+72*(g.t-g.perfectAt);
        Pixels.spark(x+Math.cos(a)*d,y-12+Math.sin(a)*d,3,color("pop"));
      }
    }
    if(fx("lightning")&&g.t-g.comboFlash<.4){
      for(const side of [-1,1])for(let i=0;i<6;i++){
        const u=x+side*(24+5*(i%2)),v=y-72+11*i;
        l(u,v,u+side*(i%2?-5:5),v+11,color("lightning"),3);
        l(u,v,u+side*(i%2?-5:5),v+11,"#fff9ce");
        if(fx("lightning")===2&&i%2){
          l(u,v,u+side*12,v+4,color("lightning"),2);
          l(u+side*12,v+4,u+side*16,v+14,color("lightning"),2);
        }
      }
    }
    if(g.previewFX&&((g.rail&&item("sparks").name!=="Off")||g.t-g.touchAt<.32&&item("dust").name!=="Off")){
      const key=g.rail?"sparks":"dust";
      for(let i=0;i<15;i++){
        const d=(i*17+phase*3)%38;
        const u=x-d,v=y-2-d*Math.sin(i)*.27,ink=color(key,g.rail?"#ffd758":"#ffe0ac");
        particle(u,v,g.rail,fx(key),ink,d/38);
      }
    }
  }
  function particle(x,y,spark,variant,ink,life){
    if(spark){
      if(variant===3)Pixels.spark(x,y,2+Math.floor(life*2),ink);
      else{
        l(x,y,x+(variant===1?9:5),y+2,ink);
        if(variant===2)l(x+1,y-2,x+6,y,"#fff9ce");
      }
    }else if(variant===1)disk(x,y,1+Math.ceil(life*3),ink);
    else if(variant===2)Pixels.spark(x,y,2+Math.floor(life*2),ink);
    else r(x,y,Math.ceil(life*4),Math.ceil(life*3),ink);
  }
  function draw(g,t,crash,skinIndex=0,deckIndex=0,wheelIndex=0,kit=null) {
    kit??=Gear.resolve(Collection.items,{skin:skinIndex,board:deckIndex,wheel:wheelIndex});
    const {look,color,deck,outfit,item}=kit;
    const top=item("top").kind,pants=item("pants").kind,shoe=item("shoes").kind;
    const loose=top==="wide"||top==="hood",sleeves=top==="hood"||top==="jacket";
    const {skin,shadow,shirt:cloth,shade,denim,seam,accent,trim,hair,style}=outfit;
    const {smooth}=Skate;
    const air=g.air, grind=!!g.rail, z=g.trick;
    const k=z?z.time/z.duration:0;
    const speed=(g.speed-Skate.speedAt(0))/120;
    const take=g.t-g.popAt, since=g.t-g.touchAt;
    const depth=g.impact*g.impact;
    const settle=.10+.13*depth;
    const contact=(smooth(since/.052)*(1-smooth((since-.052)/settle))-
      .14*Math.sin(Math.PI*smooth((since-settle)/.15)))*depth;
    const wall=smooth((g.t-g.wallAt)/.1)*(g.wall?1:1-smooth((g.t-g.wallExit)/.16));
    const yaw=g.dead?0:g.spinAngle,face=Math.cos(yaw),sideView=Math.sin(yaw);
    const grip=g.dead?null:g.grab||g.lastGrab;
    // Keep the catching hand out of the deck while the board flips.
    const tuckGrip=grip?(g.grab?smooth(grip.time/.105):smooth(grip.time/.105)*(1-smooth((g.t-g.grabExit)/.085)))*
      (z?1-smooth(k/.15)+smooth((k-.76)/.24):1):0;
    const push=g.t>0&&!air&&!grind&&!g.wall&&!g.dead?Math.sin(Math.PI*smooth(g.t/.55)):0;
    const railPose=smooth((g.t-g.grindAt)/.085)*(grind?1:1-smooth((g.t-g.railExit)/.15));
    const manual=smooth((g.t-g.manualAt)/.12)*(g.manual?1:1-smooth((g.t-g.manualExit)/.12));
    const wobble=Math.sin(g.t*5.2)*manual;
    const balance=Math.sin((g.t-(Number.isFinite(g.grindAt)?g.grindAt:0))*8)*railPose+wobble;
    const pose=g.grindPose;
    const railTilt=pose.tilt*railPose;
    const turn=pose.turn*railPose+yaw-.43*wall;
    const grindLean=pose.lean*railPose;
    const weight=g.nose?-manual:manual;
    const manualTilt=-.30*weight+.035*wobble;
    const pitch=g.ramp?-g.ramp.h/g.ramp.w*(g.ramp.curved?2*(g.x-g.ramp.x)/g.ramp.w:1):
      g.hill&&!air?g.floor(g.x+1)-g.floor(g.x):0;
    const lift=air?smooth(take/.18)*smooth((g.floor(g.x)-g.y)/65):0;
    const pop=air?smooth(take/.055)*(1-smooth((take-.055)/.17)):0;
    const tumble=g.crashStyle==="tumble",skid=g.crashStyle==="slide";
    const fall=smooth(crash/(skid?.21:tumble?.42:.34));
    const roll=tumble?Math.sin(Math.PI*fall):0;
    const slide=crash>0?g.speed*(skid?.59:.36)*(1-Math.exp(-crash/.36)):0;
    const x=g.screenX+Math.round(slide*.76);
    const ground=g.floor(g.x+slide*.76);
    const y=289+Math.round(g.y-g.camera+(ground-g.y)*fall);
    effects(g,t,kit,x,y);
    // Flick before the board spins, then catch it and level both feet.
    const flipPhase=smooth((k-.08)/(z?.advanced?.82:.74));
    const flick=smooth(k/.28)*(1-smooth((k-.55)/.4));
    const kick=z?.code==="KeyA",heel=z?.code==="KeyS",shove=z?.code==="KeyD",tre=z?.code==="KeyW";
    const rotation=turn+(shove?Math.PI*(z.advanced?2:1)*flipPhase:tre?Math.PI*2*(z.advanced?-1:1)*flipPhase:0);
    const flip=shove?0:Math.PI*2*flipPhase*(heel||tre&&z.advanced?-1:1)*((heel||kick)&&z.advanced?2:1);
    const tilt=manualTilt+railTilt+(grip?.tilt||0)*tuckGrip+.14*wall+(grind?g.lastSlope:air?g.lastSlope*railPose-.43*pop+.09*lift*smooth(g.vy/180):pitch);
    // Pivot around the loaded truck so the wheels stay on the street or rail.
    const boardY=y-Math.round(16*(Math.abs(railTilt*Math.cos(turn)+.27*Math.sin(turn)*railPose)+Math.abs(manualTilt))+tuckGrip*10);
    const boardX=x+Math.round(grindLean*.65+wall*4);
    const bounce=Math.round((air?0:Math.sin(t*5)*1.3)+contact*12+push*3+Math.sin(g.t*9)*wall*2);
    const footY=boardY-(grind?5:8);
    if(g.dead){
      const offset=slide*(tumble?-.48:skid?1.02:1.35);
      const by=289+Math.round(g.y-g.camera+(g.floor(g.x+offset)-g.y)*fall-(tumble?44:skid?7:21)*Math.sin(fall*Math.PI));
      board(g.screenX+Math.round(offset),by,fall*Math.PI*(skid?.5:1),fall*(tumble?3:2)*Math.PI,-.3*Math.sin(fall*Math.PI),false,g.x/2+offset/2,deck);
    }else{
      board(boardX,boardY,rotation,flip,tilt,grind,g.x/2,deck);
    }
    const lean=Math.round((5*speed+5*push+7*contact+balance*3+railTilt*9-weight*7+grindLean*.46+wall*7+sideView*5+tuckGrip*(grip?.hand||0)*6)*(1-fall));
    const hipX=x-5+Math.round(push*9+balance*3-fall*3+flick*(heel?-3:kick?2:0)+railTilt*12-weight*6+grindLean*.5+wall*6+sideView*4);
    const hipY=y-30+Math.round((bounce-lift*5-flick*4-manual*3-Math.abs(railTilt)*8+wall*4-tuckGrip*3)*(1-fall)+fall*20-roll*18);
    // Rotate shoulders, torso and head around the same hip pivot during a bail.
    const angle=(tumble?1.5:skid?-.43:.49)*Math.PI*fall;
    const c=Math.cos(angle),s=Math.sin(angle);
    const torso=(a,b)=>[hipX+Math.round(a*c-b*s),hipY+Math.round(b*c+a*s)];
    const [headX,headY]=torso((10+lift*4+lean+7*(face-1))*(1-fall),-32+lift*3+lean*.6+tuckGrip*10+wall*4+6*fall);
    function leg(side) {
      const far=side>0;
      const a=hipX+Math.round(side*5*face);
      const reach=far?(kick?10:heel?-6:shove?4:9):(tre?-10:shove?8:-3);
      const tuck=far?(shove?7:heel?14:11):(shove?10:tre?14:7);
      const stride=push*(13-32*smooth(g.t/.32));
      const fx=boardX+Math.round(side*(14*Math.cos(turn)-4*Math.sin(turn))+
        flick*reach*face*(z?.advanced?1.26:1)+(far?pop*4:stride)-fall*(skid?-21:far?25:20)-roll*12);
      const fy=footY+Math.round((tilt*Math.cos(turn)+.27*Math.sin(turn))*side*15-flick*tuck-(far?pop*2:pop*6)-roll*51+
        (far?0:push*8-9*smooth((g.t-.28)/.09)*(1-smooth((g.t-.37)/.18))*(push>0?1:0))-fall*2);
      const kneeX=fx+Math.round((far?4:6)*face+(lift+flick+tuckGrip)*side*6*face+contact*8+fall*4+sideView*6+wall*7);
      const kneeY=fy-(far?15:11)+Math.round(fall*8+contact*3-tuckGrip*3-wall*2);
      const bareShin=style==="skeleton"&&pants==="shorts";
      const width=pants==="baggy"?4:pants==="cargo"?2:pants==="jog"?-2:bareShin?-4:0;
      if(bareShin){
        // Draw the shin first so the shorts cover it even when the knee bends.
        l(kneeX,kneeY,fx,fy-7,edge,7);
        l(kneeX,kneeY,fx,fy-7,accent,3);
      }
      for(const [w,col] of [[15+width,edge],[11+width,far?seam:denim]]){
        l(a,hipY,kneeX,kneeY,col,w);
        if(!bareShin)l(kneeX,kneeY,fx-1,fy-6,pants==="shorts"&&col!==edge?(far?shadow:skin):col,w-(pants==="shorts"?4:1));
      }
      l(a+3,hipY,kneeX+4,kneeY,far?denim:"#ffffff66",2);
      if(pants!=="shorts")l(kneeX-4,kneeY,fx-5,fy-6,seam,3);
      if(pants==="cargo"){r(kneeX-8,kneeY-8,9,7,seam);r(kneeX-8,kneeY-8,9,2,trim);}
      if(pants==="jog")l(a,hipY,kneeX,kneeY,item("pants").detail,2);
      if(pants==="baggy"||pants==="jeans"){
        for(let i=0;i<2;i++)l(kneeX-6,kneeY+i*4,kneeX+4,kneeY-3+i*4+Math.round(contact*3),seam,2);
      }
      if(style==="skeleton"&&!look.pants){
        l(a,hipY,kneeX,kneeY-2,accent,3);l(kneeX,kneeY+2,fx,fy-7,accent,3);disk(kneeX,kneeY,2,trim);
      }
      const upper=color("shoes",edge),sole=item("shoes").detail||accent;
      r(fx-6,fy-9,8,3,upper);
      if(shoe==="high"){r(fx-7,fy-12,11,7,edge);r(fx-6,fy-11,9,7,upper);r(fx-6,fy-10,9,2,sole);}
      r(fx-6,fy-6,13,7,edge);r(fx+5,fy-4,5,5,edge);
      r(fx-5,fy-6,11,5,upper);r(fx+4,fy-4,5,3,upper);
      r(fx-5,fy-2,14,2,shoe==="skate"?sole:"#fff4d2");r(fx-3,fy-5,4,2,sole);r(fx+2,fy-4,3,1,"#fff4d2");
    }
    const reach=Math.max(railPose,lift,wall,manual*.85)*(1-fall);
    const twist=(shove||tre?Math.sin(2*Math.PI*k)*6:heel?-5*flick:4*flick)+balance*6+railTilt*18+5*Math.sin(turn)+wall*10+grindLean*.45;
    function arm(far) {
      const side=far?1:-1;
      const [sx,sy]=torso(5+side*7*face+lean*.6,-19+tuckGrip*6);
      let ex=sx+side*(far?5:10)*face+Math.round(side*reach*4*face+lean*.5),ey=sy+9-Math.round(reach*12+fall*11);
      const sweep=Math.round(side*(twist+push*7)+fall*6);
      let wx=ex+side*(7+5*reach)*face+fall*9,wy=ey+(far?4:8)-reach*12+bounce-sweep;
      if(tuckGrip&&side===grip.hand){
        const tx=boardX+grip.reach*face,ty=boardY-7+grip.reach*(tilt*face+.27*sideView);
        ex+=((sx+tx)*.5+side*8*face-ex)*tuckGrip;
        ey+=((sy+ty)*.5-3-ey)*tuckGrip;
        wx+=(tx-wx)*tuckGrip;
        wy+=(ty-wy)*tuckGrip;
      }
      ex=Math.round(ex);ey=Math.round(Math.min(y-4,ey));wx=Math.round(wx);wy=Math.round(Math.min(y-3,wy));
      for(const [w,col] of [[8,edge],[5,far?shadow:skin]]){
        l(sx,sy,ex,ey,col,w);l(ex,ey,wx,wy,col,w-1);disk(wx,wy,Math.floor(w/2),col);
      }
      r(wx-2,wy-1,4,2,skin);
      l(sx,sy-2,ex,ey,edge,12);l(sx,sy-2,ex,ey,far?shade:cloth,8);
      if(sleeves){
        l(ex,ey,wx,wy-2,edge,10);l(ex,ey,wx,wy-2,far?shade:cloth,7);
        l(ex,ey-2,ex+3,ey+2,shade,2);r(wx-3,wy-4,6,2,item("top").detail);
      }
      if(!far) { l(sx,sy+1,ex,ey+2,shade,3); r(wx,wy-5,5,2,edge); }
    }
    const frontLeg=sideView>.2?1:-1;
    leg(-frontLeg);leg(frontLeg);
    const frontArm=tuckGrip?grip.hand===1:sideView>.3;
    arm(!frontArm);
    // Keep the pack behind the shoulder, and turn it with the skater.
    const packX=3-20*face+lean*.55,packY=-17+tuckGrip*5;
    function pack(){
      const {kind,detail}=item("bag"),h=kind==="mini"?14:22;
      const panel=(x,y,w,height,ink)=>{
        const u=packX+x,v=packY+y;
        poly([torso(u,v),torso(u+w,v),torso(u+w,v+height),torso(u,v+height)],ink);
      };
      panel(-8,-8,17,h,edge);panel(-6,-6,13,h-4,color("bag"));
      panel(-6,-6,13,2,detail);
      if(kind==="jet"){
        for(const x of [-5,2]){
          panel(x,-4,4,16,detail);panel(x,10,4,2,"#bbbdc4");
        }
      }else{
        panel(-5,h-17,11,6,edge);panel(-4,h-16,9,4,detail);
        if(kind==="pack"&&item("bag").id===3){
          panel(-9,-12,19,6,edge);panel(-7,-11,15,3,detail);
        }
      }
    }
    const backView=sideView<-.52;
    if(look.bag&&!backView)pack();
    function shirt(points,col){
      const flutter=loose?2+lift*2+Math.sin(g.t*10)*1.3:0;
      poly(points.map(([a,b])=>torso(a*(1-.28*Math.abs(sideView)-fall*.22+(loose?.22:0))-b*lean/26-(b>0?flutter:0),b*(1-tuckGrip*.26)+(b>0?flutter:0))),col);
    }
    shirt([[-14,3],[-10,-11],[-6,-22],[5,-26],[14,-22],[18,-16],[13,6],[-3,5]],edge);
    shirt([[-11,1],[-5,-18],[5,-24],[13,-20],[16,-15],[11,3],[0,2]],cloth);
    shirt([[-11,1],[-6,-15],[1,-10],[2,-3],[10,1],[10,3]],shade);
    const [badgeX,badgeY]=torso(7+lean*.5,-14+tuckGrip*4);
    r(badgeX,badgeY,6,6,accent);r(badgeX+1,badgeY+1,3,2,trim);
    if(look.top){
      const ink=item("top").detail||accent;
      if(top==="hood"){
        const [u,v]=torso(-5,-19);disk(u,v,8,edge);disk(u,v,6,shade);r(hipX-7,hipY-4,16,5,shade);
      }
      if(top==="jacket")l(headX,headY+8,hipX+6,hipY,ink,2);
      if(item("top").id%3===0)l(badgeX-12,badgeY+7,badgeX+4,badgeY,ink,3);
      else if(item("top").id%3===1)r(badgeX-10,badgeY+5,18,3,ink);
      else Pixels.spark(badgeX-3,badgeY+2,5,ink);
    }
    if(!g.dead)r(hipX-10,hipY+1,7,2,accent);
    if(!g.dead&&(style==="hood"||style==="beanie")){
      r(hipX-5,hipY-6,13,3,shade);
      l(hipX+4,hipY-22,hipX+6,hipY-13,accent);
    }
    if(style==="skeleton"&&!look.top){
      l(badgeX+2,badgeY-3,badgeX+1,badgeY+10,accent,2);
      for(let j=0;j<3;j++)r(badgeX-5+j,badgeY+j*4,15-2*j,2,accent);
    }
    if(style==="tourist")for(const [dx,dy] of [[-8,3],[6,9],[4,-4],[-5,11]]){
      disk(badgeX+dx,badgeY+dy,2,"#fff2c9");r(badgeX+dx,badgeY+dy,1,1,trim);
    }
    if(!g.dead&&style==="backwards")r(hipX-4,hipY-10,15,2,trim);
    if(look.bag&&!backView){
      const shoulder=torso(4-5*face+lean*.6,packY-5);
      for(const [w,ink] of [[5,edge],[3,color("bag")]]){
        l(...torso(packX,packY-4),...shoulder,ink,w);
        l(...shoulder,...torso(3-4*face+lean*.2,-6),ink,w);
      }
    }
    if(look.neck&&!backView){
      const {kind,detail}=item("neck"),ink=color("neck");
      const mid=6+face*3+lean*.5,base=-22+tuckGrip*7;
      const pendant=torso(mid,base+12);
      for(const side of [-1,1]){
        const start=torso(mid+side*6,base);
        l(...start,...pendant,edge,4);l(...start,...pendant,ink,2);
        if(kind==="beads")for(let j=1;j<=3;j++)disk(...torso(mid+side*(6-1.5*j),base+3*j),1,detail);
      }
      const radius=kind==="coin"?3:1;
      disk(...pendant,radius+1,edge);disk(...pendant,radius,ink);
      if(kind==="coin")disk(...pendant,1,detail);
    }
    arm(frontArm);
    if(look.bag&&backView)pack();
    const hx=headX,hy=headY;
    function b(a,d,w,h,col){r(hx+(face<0?-a-w:a),hy+d,w,h,col);}
    b(-7,-8,15,16,edge);b(-5,5,11,6,edge);b(5,-3,5,7,edge);
    b(-5,-5,11,10,shadow);b(-3,4,6,5,shadow);
    b(0,-4,6,9,skin);b(5,0,4,3,skin);b(0,4,6,2,skin);
    b(4,-2,2,3,edge);b(4,4,3,1,shadow);b(-7,-4,7,8,hair);
    b(-8,-2,3,7,edge);b(-5,0,3,3,skin);b(-3,2,2,4,edge);
    if(backView){b(-6,-5,13,10,hair);b(-5,5,11,2,shadow);}
    if(style==="ghost"){
      disk(hx,hy-4,11,edge);disk(hx,hy-4,9,cloth);
      b(-10,-5,18,15,cloth);
      if(!backView){b(-5,-6,13,10,shadow);b(-3,-4,2,5,accent);b(4,-4,2,5,accent);}
      for(let i=0;i<3;i++)b(-10+i*6,7,4,5,cloth);
    }else if(style==="skeleton"){
      disk(hx,hy-4,10,edge);disk(hx,hy-4,8,skin);
      if(!backView){
        b(-6,-5,6,5,edge);b(4,-5,4,5,edge);b(1,0,2,2,edge);
        b(-3,4,10,4,skin);for(let i=0;i<3;i++)b(-2+i*3,5,1,3,edge);
      }
    }
    const hat=look.hat?item("hat").kind:({cap:"cap",backwards:"backwards",beanie:"beanie",tourist:"bucket",hood:"hood"})[style]||"bare";
    const cut=look.hair?item("hair").kind:style;
    const crown=color("hat",accent),band=item("hat").detail||trim;
    if(style!=="ghost"&&style!=="skeleton"){
      b(-7,-8,14,4,hair);
      if(cut==="curls"||cut==="afro"||cut==="bun"){
        for(let i=0;i<4;i++){
          const size=cut==="afro"?7:5;
          disk(hx-7+i*4,hy-8+(i%2),size,edge);disk(hx-7+i*4,hy-8+(i%2),size-1,hair);
        }
        if(cut==="bun"){disk(hx-8,hy-15,6,edge);disk(hx-8,hy-15,5,hair);b(-10,-11,6,2,accent);}
      }else if(cut==="mohawk"||cut==="spikes"){
        for(let j=0;j<5;j++)b(-8+j*3,-11-(j%2)*3,cut==="spikes"?2:4,6+j%2*4,hair);
      }else if(cut!=="buzz")b(-7,-10,12,5,hair);
      if(["shag","braids","pony"].includes(cut)||style==="beanie"&&!look.hair){
        for(let i=0;i<3;i++){
          const dx=Math.round(2*Math.sin(i+g.t*6));
          b(-9-i*2+dx,-4+i*5,cut==="braids"?3:6,7,hair);
          if(cut==="braids")b(-5,-1+i*5,2,5,hair);
        }
        if(cut==="pony")b(-10,-4,4,3,accent);
      }
    }
    if(hat==="bucket"){
      b(-12,-7,24,4,edge);b(-9,-12,16,6,edge);b(-7,-11,13,5,crown);
      b(-8,-8,15,2,band);b(-11,-6,22,2,crown);
    }else if(hat==="bandana"){
      b(-9,-9,17,5,crown);b(-10,-7,4,4,band);b(-15,-4,7,3,crown);
      for(let i=0;i<3;i++)b(i*5-6,-8,2,2,band);
    }else if(hat==="hood"){
      for(let i=0;i<2;i++){
        const ink=i?band:edge,w=i?4:8;
        l(hx-6,hy+6,hx-10,hy-5,ink,w);l(hx-10,hy-5,hx-5,hy-12,ink,w);
        l(hx-5,hy-12,hx+4,hy-11,ink,w);l(hx+4,hy-11,hx+7,hy-7,ink,w);
      }
      b(-4,-4,12,4,edge);b(-2,-3,9,2,crown);b(1,2,7,5,edge);
    }else if(hat!=="bare"){
      b(-10,-9,18,6,edge);b(-7,-13,13,5,edge);b(-4,-14,5,2,edge);
      b(-8,-9,14,5,band);b(-6,-11,11,4,crown);b(-3,-10,9,5,crown);
      b(-7,-9,2,3,band);b(2,-9,3,3,"#ffe5ad");
      if(hat==="beanie"){b(-8,-12,14,5,crown);b(-10,-7,18,4,band);b(-9,-7,16,2,crown);}
      else{const brim=hat==="backwards"?-15:-1;b(brim,-6,16,3,edge);b(brim+1,-6,13,1,crown);b(-5,-12,7,1,"#fff4cb88");}
    }
    const skull=style==="skeleton",wideHead=skull||style==="ghost";
    if((look.eyes||style==="tourist")&&!backView){
      const lens=color("eyes","#69fcff");
      const {kind}=item("eyes"),row=skull?-3:style==="ghost"?-2:-1;
      b(-7,row-1,17,2,edge);
      if(kind==="visor"){
        b(-7,row-3,17,6,edge);b(-6,row-2,15,4,lens);b(3,row-2,4,1,"#fff3da");
      }else for(const center of wideHead?[-3,6]:[5]){
        if(kind==="round"){
          const x=hx+(face<0?-center-1:center);
          disk(x,hy+row,4,edge);disk(x,hy+row,3,lens);
        }else{
          b(center-4,row-3,9,6,edge);b(center-3,row-2,7,4,lens);
          if(kind==="mirror")b(center+1,row-1,2,3,"#fff4d2");
        }
        b(center-2,row-2,2,1,"#fff3da");
      }
    }
    if(look.ears){
      const ear=wideHead?-10:-7,bandY=wideHead||hat!=="bare"?-15:-12;
      const ink=color("ears"),detail=item("ears").detail;
      b(ear-1,bandY+3,4,-bandY-2,edge);b(ear+1,bandY+1,4,4,edge);
      b(ear+3,bandY,5-ear,4,edge);b(ear+3,bandY+1,4-ear,2,ink);
      b(ear+1,bandY+2,3,2,ink);b(ear,bandY+4,2,-bandY-5,ink);
      b(ear-4,-5,9,10,edge);b(ear-3,-4,7,8,ink);b(ear-1,-2,3,4,detail);
      if(look.ears===2)disk(hx+(face<0?-ear-1:ear),hy,3,detail);
      if(look.ears===3)b(ear-3,-3,7,2,"#fff4d2");
      if(look.ears===4&&!backView){b(ear,1,2,6,edge);b(ear+1,6,5-ear,2,edge);b(4,5,3,3,ink);}
    }
  }
  return {draw,particle};
})();

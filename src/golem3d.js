/* The Junk Golem: a boxy robot built from junk. Its choices are in data/looks.json, and every look of Golem power (the look ladder) changes its bin, wheels and arms, and adds parts. */
const WHEEL_SIZE=[4.5,7,6],GOLEM_LOAD=4; // GOLEM_LOAD: how many pieces show in a full bin
/* its bin, wheels and arms for each look */
const golemGear=n=>({carry:[0,1,1,2,2][n],fast:[0,0,1,1,2][n],grab:[0,0,1,2,2][n]});
function golemFigure(look,tier){
  const {carry,fast,grab}=golemGear(tier);
  const {colors,glows}=DATA.looks,paint=colors[look.paint].color,trim=colors[look.trim].color,glow=glowing(glows[look.eyes].color,2.6);
  const wheel=WHEEL_SIZE[fast]??6,low=wheel+1.5,parts=[],top=low+(look.body==='telly'?25:20);
  const bones={body:[0,low,0],front:[7.5,wheel,0],back:[-7.5,wheel,0],extra:[-2,top,0,'body']};
  const part=(...p)=>parts.push(['body',...p]),y=up=>low+up;
  part(boxShape(21,3,17),DARK_METAL,[0,low,0]);

  // The body, with its eyes
  let eyeX=10,eyeY=y(16),eyeZ=4.6,armY=y(12),armZ=11.5,end=-10;
  if(look.body==='washer'){
    part(boxShape(19,19,20),paint,[0,y(11),0]);part(boxShape(19.6,4,20.6),trim,[0,y(19.5),0]);part(boxShape(16,1.2,17),paint,[0,y(21.6),0]);
    part(ring(5,1.3,12,5),trim,[9.8,y(7),0],[0,FLAT,0]);part(tube(4.6,4.6,1.4,12),DARK_GLASS,[9.4,y(7),0],[0,0,FLAT]);
    part(boxShape(8,6,.8),'#cfae7e',[-2,y(8),10.2],[0,0,.1]);part(tube(1.5,1.5,1.6,7),METAL,[9.9,y(19.7),0],[0,0,FLAT]);
    eyeY=y(15);
  }else if(look.body==='drum'){
    part(tube(10.5,10.5,20,12),paint,[0,y(10.5),0]);for(const up of[2.5,10.5,19.5])part(tube(11.2,11.2,1.8,12),trim,[0,y(up),0]);
    part(boxShape(5,8.5,16),DARK_METAL,[8.6,y(15),0]);part(boxShape(7,7,.8),'#b5694a',[1,y(6),10.6],[0,0,-.12]);
    eyeX=11.2;eyeY=y(15);eyeZ=4.2;end=-10.5;armZ=12;
  }else{
    part(boxShape(15,9,15),trim,[0,y(6),0]);part(boxShape(17,15,23),paint,[0,y(17.5),0]);
    part(boxShape(1.4,11.6,16.5),DARK_GLASS,[8.3,y(17.5),-1.8]);for(const up of[20,15.5])part(tube(1.5,1.5,2,7),METAL,[8.8,y(up),9],[0,0,FLAT]);
    part(boxShape(6,5,.8),'#7b7c4e',[-3,y(19),11.6],[0,0,.12]);
    eyeX=9;eyeY=y(17.5);eyeZ=4.6;end=-8.5;armY=y(6);armZ=9.5;
  }
  const middle=look.body==='telly'?-1.8:0;
  bones.eyes=[eyeX,eyeY,middle,'body'];
  for(const side of[-1,1])parts.push(['eyes',ball(10,7),DARK_METAL,[eyeX-.8,eyeY,middle+side*eyeZ],[0,0,0],[1.6,4.1,4.1]],['eyes',ball(10,7),glow,[eyeX,eyeY,middle+side*eyeZ],[0,0,0],[1.7,3.3,3.3]]);

  // The belly bin on its back: bigger for every level, and what is inside shows.
  const deep=[9,12,15][carry],wide=[17,21,26][carry],high=[10,13,16][carry],binX=end-deep/2,binY=y(3+high/2);
  part(boxShape(deep,1.6,wide),DARK_METAL,[binX,y(3),0]);part(boxShape(1.6,high,wide),trim,[binX-deep/2,binY,0],[0,0,.1]);
  for(const side of[-1,1])part(boxShape(deep,high,1.6),trim,[binX,binY,side*wide/2]);
  if(carry)part(boxShape(2.4,2.4,wide+3),paint,[binX-deep/2-1,y(3+high),0]);
  if(carry>1)for(const side of[-1,1])part(boxShape(2.4,high+2,2.4),paint,[binX-deep/2,binY,side*wide/2]);
  const pieces=GOLEM_LOAD,size=Math.min(8,wide/2.6);
  for(let i=0;i<pieces;i++){
    const at=[binX-.5,y(3.5+size*.6+(i>1?size*.9:0)),(i%2?1:-1)*(pieces===1?0:wide*.22)];
    bones['load'+i]=[...at,'body'];parts.push(['load'+i,boxShape(size,size,size),['#a08562','#8f9592','#8b6a55','#7f7060'][i],at,[.2*i,.5+i,.15]]);
  }

  // Wheels: small ones, then chunky ones, then tracks with an exhaust
  const thick=[3,5.5,4][fast],wheelZ=fast===2?11.5:9.5;
  for(const bone of['front','back'])for(const side of[-1,1]){
    const x=bones[bone][0],z=side*wheelZ;
    parts.push([bone,tube(wheel,wheel,thick,10),'#3f3b38',[x,wheel,z],[FLAT,0,0]],[bone,boxShape(wheel*1.1,2.4,thick+1),METAL,[x,wheel,z]],[bone,boxShape(2.4,wheel*1.1,thick+1),METAL,[x,wheel,z]]);
  }
  if(fast===2){
    for(const side of[-1,1]){const z=side*11.5;part(boxShape(16,1.8,6),'#3f3b38',[0,12.4,z]);part(boxShape(16,1.8,6),'#3f3b38',[0,.9,z]);part(boxShape(12,5,2.5),trim,[0,6.5,side*13.4]);for(const x of[-5,0,5])part(boxShape(2,1.4,6.6),'#77716a',[x,13.6,z])}
    for(const side of[-1,1]){part(tube(1.7,1.7,13,7),METAL,[end+1,top+2,side*6],[0,0,.25]);part(tube(2.3,1.9,3,7),DARK_METAL,[end-.8,top+9,side*6],[0,0,.25])}
  }

  // Arms: mittens, then pincers, then long claws
  const long=[7,9,12][grab],arm=[3,3.4,4][grab];
  for(const side of[-1,1]){
    const bone=side<0?'armL':'armR',z=side*(armZ+1.5),hand=armY-long;bones[bone]=[3,armY,side*armZ,'body'];
    parts.push([bone,ball(7,5),trim,[3,armY,z],[0,0,0],[arm*.95,arm*.95,arm*.95]],[bone,boxShape(arm,long,arm),METAL,[3,armY-long/2,z]]);
    if(!grab)parts.push([bone,boxShape(5.5,5,4.5),paint,[3.6,hand,z]]);
    else{
      const claw=grab>1?1.45:1;parts.push([bone,boxShape(4*claw,3.4*claw,4.4*claw),paint,[3,hand,z]]);
      for(const way of[-1,1])parts.push([bone,boxShape(2*claw,6*claw,3*claw),grab>1?'#d2ccbd':METAL,[3+way*3*claw,hand-3.6*claw,z],[0,0,way*.35]]);
      if(grab>1)parts.push([bone,tube(1.2,1.2,long*.8,6),GOLD,[.4,armY-long/2,z]]);
    }
  }

  const emits=[];golemLook(tier,bone=>wears(parts,bone,'golem'),emits,{armY,armZ,binTop:y(3+high),binWide:wide,binX,binY,body:look.body,end,long,paint,top,trim,y});

  // One cosmetic thing on top
  const on=(...p)=>parts.push(['extra',...p]);
  if(look.extra==='antenna'){on(tube(.7,.9,13,5),METAL,[-2,top+6.5,0]);on(ball(8,6),glow,[-2,top+14,0],[0,0,0],[2,2,2])}
  if(look.extra==='cone'){on(boxShape(13,1.6,13),'#b5694a',[-1,top+.8,0]);on(tube(.9,5,15,10),'#b5694a',[-1,top+9,0]);on(tube(2.6,3.7,4,10),'#eee4cf',[-1,top+8.6,0])}
  if(look.extra==='flag'){on(tube(.7,.7,19,5),METAL,[-2,top+9.5,0]);on(boxShape(11,6.5,.9),trim,[-8,top+15.5,0]);on(boxShape(11.2,1.7,1.1),paint,[-8,top+15.5,0])}
  return{bones,emits,parts};
}
/* What each look adds. end: the back of the body, top: its roof. Its face and the thing on top stay free. */
function golemLook(tier,on,emits,{armY,armZ,binTop,binWide,binX,binY,body,end,long,paint,top,trim,y}){
  const {bar,put}=on('body'),[deep,wide,mid]={washer:[19.9,20.9,0],drum:[20.6,20.6,0],telly:[17.7,23.7,0]}[body],sides=make=>[-1,1].forEach(make),half=wide/2;
  [()=>{ // Scrap: tape, a rusty patch, one odd shoulder, and a bent stovepipe
    if(body==='drum')put(tube(11.5,11.5,2.6,12),TAPE,[0,y(7),0],[.1,0,.06]);else put(boxShape(deep+.4,2.6,wide+.4),TAPE,[0,y(body==='telly'?12:5),0],[.07,0,.04]);
    put(boxShape(7,6,1),RUST[0],[3,y(13),-half-.2],[0,0,.25]);bar([end+2,top-4,-6],[end-1,top+7,-9],RUST[1],3.4,3.4,7);bar([end-1,top+6,-9],[end-7,top+12,-9],RUST[2],3.2,3.2,7);
    on('armL').put(boxShape(7,1.6,6),WOOD,[3,armY+3.4,-armZ-1.6],[-.3,0,.12]);emits.push({of:'golem',bone:'body',sparks:[[end-7,top+12,-9]]});
  },()=>{ // Salvaged: shoulder plates, a bumper of straight pipe, and a rolled tarp on its back
    sides(s=>{on(s<0?'armL':'armR').put(boxShape(9,2.2,7.5),s<0?BRASS:trim,[3,armY+4,s*(armZ+2)],[s*.35,0,0]);bar([6,y(1),s*half*.7],[14,y(1.4),s*half*.7],STEEL[0],2,2,6);bar([end+2,top-6,s*half*.7],[end-3,top+5,s*half*.7],STEEL[0],2,2,6)});
    bar([14,y(1.4),-half-2],[14,y(1.4),half+2],STEEL[0],3,3,8);put(boxShape(1,3,5),RUST[1],[15.6,y(1.4),5]);
    bar([end-3,top+4,-half-5],[end-3,top+4,half+5],trim,8.5,8.5,9);for(const z of[-half*.6,half*.6])bar([end-3,top+4,z-1],[end-3,top+4,z+1],RUST[0],9.3,9.3,9);
  },()=>{ // Refined: two chimneys with a little steam, lamps on the shoulders, and clean pipes
    sides(s=>{const z=s*(binWide/2+2.6);bar([binX,y(3),z],[binX,top+13,z],STEEL[0],4.4,4.4,8);put(tube(4,2.8,4,8),BRASS,[binX,top+14,z]);put(tube(2.9,2.9,2,8),s<0?RUST[1]:BRASS,[binX,y(12),z]);bar([binX,y(4),z],[end+3,y(4),s*half*.8],STEEL[0],3,3,7);
      put(tube(2.8,2.8,4,9),BRASS,[6.5,top-1.5,s*(half+2)],[0,0,FLAT]);put(ball(8,6),CREAM,[8.6,top-1.5,s*(half+2)],[0,0,0],[1.5,2.3,2.3],{glow:1})});
    put(boxShape(1.4,4.6,wide*.8),CREAM,[10.4,y(1),0]);emits.push({of:'golem',bone:'body',steam:[-1,1].map(s=>[binX,top+17,s*(binWide/2+2.6)])});
  },()=>{ // Advanced: a polished ring with pods that floats around its top, rams on the arms, and lines of light
    const ringAt=[0,top+7,0],wideRing=half+10;put(ring(wideRing,1.3,24,5),CHROME,ringAt,[FLAT,0,0],[1,1,1],{shine:.9,move:'hover'});
    for(const a of[.5,2.1,3.7,5.3])put(boxShape(5,6,4),a<1?RUST[1]:CREAM,[Math.cos(a)*wideRing,top+7,Math.sin(a)*wideRing],[0,-a,0],[1,1,1],{move:'hover',pivot:ringAt});for(const a of[1.3,2.9,4.5,6.1])put(ball(7,5),CREAM,[Math.cos(a)*wideRing,top+7,Math.sin(a)*wideRing],[0,0,0],[1.8,1.8,1.8],{glow:1,move:'hover',pivot:ringAt});
    if(body==='drum')put(tube(11.4,11.4,1.4,14),CREAM,[0,y(1.6),0],[0,0,0],[1,1,1],{glow:1});else put(boxShape(22,1.4,wide+1.6),CREAM,[0,y(1.8),0],[0,0,0],[1,1,1],{glow:1});
    sides(s=>{const arm=on(s<0?'armL':'armR');arm.bar([6.2,armY-1,s*(armZ+1.5)],[6.2,armY-long+1,s*(armZ+1.5)],CHROME,2,2,8,{shine:.9});put(boxShape(2,binTop-y(3),2),CREAM,[binX-7,binY,s*(binWide/2+1)],[0,0,0],[1,1,1],{glow:1})});
    emits.push({of:'golem',bone:'body',halo:[0,top+7,0,64]});
  },()=>{ // Legendary: an energy core over its bin, held by four claws, with cubes that circle it. A tire and some tape are still there
    const core=[binX-1,binTop+17,0];put(new THREE.IcosahedronGeometry(5.6,0),CREAM,core,[0,0,0],[1,1.25,1],{glow:1,move:'turn'});put(ring(10,1.2,18,5),CHROME,core,[0,0,0],[1,1,1],{shine:.9,move:'tumble'});
    sides(s=>{for(const way of[-1,1]){const from=[binX+way*5,binTop-3,s*binWide*.42],knee=[binX-1+way*10,binTop+13,s*16],tip=[binX-1+way*5,binTop+29,s*9];bar(from,knee,s>0&&way>0?RUST[1]:CREAM,4,3.4,6);bar(knee,tip,CHROME,2.8,2.6,6,{shine:.85});put(ball(7,5),STEEL[1],knee,[0,0,0],[2.7,2.7,2.7]);put(ball(7,5),CREAM,tip,[0,0,0],[1.9,1.9,1.9],{glow:1})}
      const arm=on(s<0?'armL':'armR');arm.put(boxShape(9,3,8),s<0?paint:CREAM,[3,armY+4.4,s*(armZ+2.4)],[s*.35,0,0]);arm.put(boxShape(9.4,1,8.4),CREAM,[3,armY+3,s*(armZ+2.2)],[s*.35,0,0],[1,1,1],{glow:1})});
    for(const a of[.4,2.5,4.6])put(boxShape(4.4,4.4,4.4),GOLD,[core[0]+Math.cos(a)*16,core[1],Math.sin(a)*16],[0,-a,0],[1,1,1],{shine:.5,move:'hover',pivot:core});
    put(ring(4.6,2.1,10,5),TIRE,[binX,binY+1,binWide/2+2.4]);if(body==='drum')put(tube(11.5,11.5,2,12),TAPE,[0,y(6),0],[.06,0,0]);else put(boxShape(deep+.3,2,wide+.3),TAPE,[0,y(4),0],[.05,0,0]);
    emits.push({of:'golem',bone:'body',halo:[...core,76],motes:[core[0],core[1],0,24]});
  }][tier]();
}

/* walk: see stepAlong. loaded: pieces in the bin. grab: 1 while it picks something up, then back to 0. blink: 0 to 1. */
function poseGolem(mesh,{walk,wheel,loaded,grab=0,blink=0,time=0}){
  const b=mesh.bones,bounce=Math.sin(walk.far/5)*walk.swing;
  b.front.rotation.z=b.back.rotation.z=-walk.far/wheel;
  liftBone(mesh,'body',Math.abs(bounce)*1.1);b.body.rotation.z=-grab*.22-walk.swing*.05;b.body.rotation.x=bounce*.05;
  b.armL.rotation.z=.25+grab*1.3+bounce*.25;b.armR.rotation.z=.25+grab*1.3-bounce*.25;
  b.extra.rotation.z=Math.sin(walk.far/6+time)*.1*walk.swing+grab*.2;
  b.eyes.scale.set(1,(1-.9*blink)*(1+.25*grab),1+.12*grab);
  for(let i=0;b['load'+i];i++)b['load'+i].scale.setScalar(i<loaded?1:.001);
}
const blinkAt=time=>{const t=time%3.7;return t>3.5?Math.sin((t-3.5)/.2*Math.PI):0};

let golemTurn=0,golemWas=null,golemLift=0;const golemWalk={far:0,swing:0};
function makeGolem(){view.golem=makeFigure(view.scene,golemFigure(G.save.golemLook,lookGoal('golem')));view.golem.shows=null;view.golem.matrixAutoUpdate=false}

/* It climbs over junk in its way instead of driving through it. How high: a smooth bump over every piece under it. */
function bumpUnder(at){
  let high=0;
  for(const i of junkNear(DATA,G,at,80)){const j=G.junk[i],d=apart(j.at,at)/(j.r+10);if(d<1)high=Math.max(high,VIEW.junkHeight[j.type]*Math.min(1,2.2*(1-d)))}
  return high;
}
function drawGolem(dt){
  const {companion:c,save:S,time}=G,mesh=view.golem;
  const gone=apart(c.at,G.player.at),moment=keepLook('golem',dt,gone<LOOKS_LADDER.tierUp.within&&inPicture(c.at)),{tier}=moment;
  if(mesh.look!==S.golemLook||mesh.shows!==tier){dressFigure(mesh,golemFigure(S.golemLook,tier),'golem');Object.assign(mesh,{look:S.golemLook,shows:tier})}
  stepAlong(golemWalk,golemWas?apart(c.at,golemWas):0,dt);golemWas=c.at;
  const turn=Math.atan2(Math.sin(c.a-golemTurn),Math.cos(c.a-golemTurn));golemTurn+=turn*(1-Math.exp(-dt*14));
  // Climbing over what it was stuck behind looks like a hop.
  const ride=c.riding&&view.ride,goal=ride?0:Math.max(bumpUnder(c.at),c.climb>0?22:0);golemLift+=(goal-golemLift)*(1-Math.exp(-dt*12));
  mesh.visible=gone<VIEW.farthestThings;if(!mesh.visible)return;
  // Riding along, it stands in the back of the vehicle.
  if(ride){const {x,y,z}=seatSpot('golem',playerTurn);golemTurn=playerTurn;golemWalk.swing=0;mesh.matrix.copy(spot(x,y,z,-playerTurn,.85).premultiply(frameOnPlanet(G.player)))}
  else mesh.matrix.copy(onGround(c,golemLift,-golemTurn));mesh.matrixWorldNeedsUpdate=true;
  poseGolem(mesh,{walk:golemWalk,wheel:WHEEL_SIZE[golemGear(tier).fast],loaded:Math.ceil(GOLEM_LOAD*S.golemUnits/golemRoom(DATA,S)),grab:Math.max(golemCrunch,Math.min(1,c.busy/BOTS.companion.grabSeconds*1.5)),blink:blinkAt(time),time});
  const glow=DATA.looks.glows[S.golemLook.eyes].color;paintFigure(mesh,dt,{glow,look:moment,tier,time,up:c.at});if(gone<LOOKS_LADDER.particles.within)figureHaze(mesh,{golem:tier},glow,time,moment,[0,22,0]);
}

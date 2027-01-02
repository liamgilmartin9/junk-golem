/* The Junk Golem: a boxy robot built from junk. Its choices are in data/looks.json, and every big jump of Golem power changes how it looks. */
const WHEEL_SIZE=[4.5,7,6],GOLEM_LOAD=4; // GOLEM_LOAD: how many pieces show in a full bin
/* its bin, wheels and arms after this many big jumps */
const golemGear=save=>{const n=looksLevel(DATA,save.golem,4);return{carry:[0,1,1,2,2][n],fast:[0,0,1,1,2][n],grab:[0,0,1,2,2][n]}};
function golemFigure(look,save){
  const {carry,fast,grab}=golemGear(save);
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

  // One cosmetic thing on top
  const on=(...p)=>parts.push(['extra',...p]);
  if(look.extra==='antenna'){on(tube(.7,.9,13,5),METAL,[-2,top+6.5,0]);on(ball(8,6),glow,[-2,top+14,0],[0,0,0],[2,2,2])}
  if(look.extra==='cone'){on(boxShape(13,1.6,13),'#b5694a',[-1,top+.8,0]);on(tube(.9,5,15,10),'#b5694a',[-1,top+9,0]);on(tube(2.6,3.7,4,10),'#eee4cf',[-1,top+8.6,0])}
  if(look.extra==='flag'){on(tube(.7,.7,19,5),METAL,[-2,top+9.5,0]);on(boxShape(11,6.5,.9),trim,[-8,top+15.5,0]);on(boxShape(11.2,1.7,1.1),paint,[-8,top+15.5,0])}
  return{bones,parts};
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

let golemTurn=0,golemWas=null,golemLift=0,golemDressedAs=null;const golemWalk={far:0,swing:0};
function makeGolem(){golemDressedAs=G.save;view.golem=makeFigure(view.scene,golemFigure(G.save.golemLook,G.save));view.golem.matrixAutoUpdate=false}

/* It climbs over junk in its way instead of driving through it. How high: a smooth bump over every piece under it. */
function bumpUnder(at){
  let high=0;
  for(const i of junkNear(DATA,G,at,80)){const j=G.junk[i],d=apart(j.at,at)/(j.r+10);if(d<1)high=Math.max(high,VIEW.junkHeight[j.type]*Math.min(1,2.2*(1-d)))}
  return high;
}
function drawGolem(dt){
  const {companion:c,save:S,time}=G,mesh=view.golem;
  if(golemDressedAs!==S&&(golemDressedAs.golemLook!==S.golemLook||looksLevel(DATA,golemDressedAs.golem,4)!==looksLevel(DATA,S.golem,4)))dressFigure(mesh,golemFigure(S.golemLook,S));
  golemDressedAs=S;
  stepAlong(golemWalk,golemWas?apart(c.at,golemWas):0,dt);golemWas=c.at;
  const turn=Math.atan2(Math.sin(c.a-golemTurn),Math.cos(c.a-golemTurn));golemTurn+=turn*(1-Math.exp(-dt*14));
  // Climbing over what it was stuck behind looks like a hop.
  const ride=c.riding&&view.ride,goal=ride?0:Math.max(bumpUnder(c.at),c.climb>0?22:0);golemLift+=(goal-golemLift)*(1-Math.exp(-dt*12));
  mesh.visible=apart(c.at,G.player.at)<VIEW.farthestThings;if(!mesh.visible)return;
  // Riding along, it stands in the back of the vehicle.
  if(ride){const {x,y,z}=seatSpot('golem',playerTurn);golemTurn=playerTurn;golemWalk.swing=0;mesh.matrix.copy(spot(x,y,z,-playerTurn,.85).premultiply(frameOnPlanet(G.player)))}
  else mesh.matrix.copy(onGround(c,golemLift,-golemTurn));mesh.matrixWorldNeedsUpdate=true;
  poseGolem(mesh,{walk:golemWalk,wheel:WHEEL_SIZE[golemGear(S).fast],loaded:Math.ceil(GOLEM_LOAD*S.golemUnits/golemRoom(DATA,S)),grab:Math.max(golemCrunch,Math.min(1,c.busy/BOTS.companion.grabSeconds*1.5)),blink:blinkAt(time),time});
}

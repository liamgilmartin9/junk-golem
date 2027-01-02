/* The astronaut. Species come from data/species.json and the other choices from data/looks.json. */
function astronautFigure(look,save){
  const {belly,magnet,tool,wheels}=gearOf(save);
  const {astronaut,colors,glows}=DATA.looks,kind=DATA.species[look.species],shape=astronaut.body[look.body],{head}=kind;
  const main=colors[look.primary].color,second=colors[look.secondary].color,accent=colors[look.accent].color,glow=glowing(glows[look.visor].color);
  const w=kind.width*shape.width,h=kind.height*shape.height,thick=shape.limbs,reach=11*kind.arms;
  const hip=11*h,shoulder=23.5*h,neck=25*h,s=12.5*head.size,top=neck+s*.9*head.tall;
  const grow=1+belly*.055,back=-9*w; // a bigger backpack for every big jump
  const bones={
    body:[0,hip,0],head:[0,neck,0,'body'],pack:[back,17*h,0,'body'],
    armL:[0,shoulder,-9.5*w,'body'],armR:[0,shoulder,9.5*w,'body'],tool:[2,shoulder-2,9.5*w+reach,'body'],magnet:[0,shoulder-reach,-10.5*w,'armL'],
    legL:[0,hip,-5.2*w],legR:[0,hip,5.2*w],
  };
  const parts=[
    ['body',ball(12,8),main,[0,18*h,0],[0,0,0],[9.6*w,9.8*h,10.6*w]],
    ['body',tube(9.6*w,9.9*w,3.4,12),second,[0,12.5*h,0]],['body',boxShape(3,3.6,4.4),accent,[9.3*w,12.5*h,0]],
    ['body',boxShape(3,6.4,9),second,[8.2*w,20*h,0],[0,0,.16]],['body',boxShape(1,1.8,1.8),glow,[9.9*w,21*h,-2.4]],['body',boxShape(1,1.8,3.4),accent,[9.9*w,21*h,1.4]],
    ['body',tube(7.4*head.size,8.4*w,3.4,12),second,[0,neck-1,0]],
  ];

  // The helmet
  const wide=s*head.wide,tall=s*head.tall,face={bubble:[.34,.84,.76,.87],porthole:[.44,.72,.6,.6],crest:[.34,.84,.5,.95]}[look.helmet];
  const [out,deep,high,broad]=face,faceX=out*s,rimX=faceX+(look.helmet==='porthole'?.3:.16)*s,part=(...p)=>parts.push(['head',...p]);
  part(ball(14,10),main,[0,top,0],[0,0,0],[s,tall,wide]);
  part(ball(14,10),glow,[faceX,top,0],[0,0,0],[deep*s,high*tall,broad*wide]);
  part(ring(1,look.helmet==='porthole'?.17:.1,16,5),look.helmet==='porthole'?second:accent,[rimX,top,0],[0,FLAT,0],[broad*wide*1.02,high*tall*1.05,s]);
  const eyes=head.eyes===3?[[-.36,-.02],[0,.16],[.36,-.02]]:[[-.27,0],[.27,0]],squash=look.helmet==='crest'?.8:1;
  for(const [z,y] of eyes)part(ball(8,6),DARK_GLASS,[faceX+deep*s*Math.sqrt(Math.max(0,1-(z/broad)**2-(y/high)**2))-.2,top+y*tall,z*wide*(look.helmet==='porthole'?.8:1)],[0,0,0],[.9,2.5*squash,1.5]);
  for(const side of[-1,1]){
    if(head.ears==='nubs')part(ball(8,6),second,[-1,top+tall*.74,side*wide*.66],[side*.5,0,0],[3.4,4.6,3.6]);
    else{part(new THREE.ConeGeometry(3.5,20,7),main,[-3,top+tall*1.2,side*wide*.66],[side*.42,0,.2]);part(ball(7,5),accent,[-5,top+tall*1.2+9,side*(wide*.66+4.2)],[0,0,0],[2.3,2.9,2.3])}
    part(tube(3.6,3.6,2.4,10),accent,[0,top-1,side*wide*.97],[FLAT,0,0]);
  }
  if(look.helmet==='porthole')for(let i=0;i<6;i++)part(boxShape(2,1.8,1.8),METAL,[rimX+1.4,top+Math.sin(i*Math.PI/3)*high*tall*1.05,Math.cos(i*Math.PI/3)*broad*wide*1.02]);
  if(look.helmet==='crest'){part(boxShape(s*1.5,6,3),accent,[-1,top+tall*.98,0]);part(boxShape(5,2.4,wide*1.5),second,[s*.84,top+tall*.5,0],[0,0,-.35])}

  // The backpack, with a gauge on the back that fills up
  const packY=18*h,packEnd=look.backpack==='tanks'?back-4-5*grow:back-9*grow;
  if(look.backpack==='tanks'){
    for(const side of[-1,1]){const z=side*5.6*grow,x=back-3;parts.push(['pack',tube(5*grow,5*grow,13*grow,10),second,[x,packY,z]],['pack',ball(10,6),second,[x,packY+6.5*grow,z],[0,0,0],[5*grow,4,5*grow]],['pack',ball(10,6),second,[x,packY-6.5*grow,z],[0,0,0],[5*grow,3,5*grow]],['pack',tube(5.3*grow,5.3*grow,2.2,10),accent,[x,packY+3,z]],['pack',tube(1.5,1.5,3,6),METAL,[x,packY+6.5*grow+4.6,z]])}
    parts.push(['pack',boxShape(6,11*grow,6),DARK_METAL,[back-4*grow,packY,0]]);
  }else parts.push(['pack',boxShape(9*grow,16*grow,18*grow),second,[back-4*grow,packY,0]],['pack',boxShape(9.6*grow,2.2,18.6*grow),accent,[back-4*grow,packY+3,0]],['pack',tube(4*grow,4*grow,20*grow,9),accent,[back-3.4*grow,packY+11*grow,0],[FLAT,0,0]],...[-6,6].map(z=>['pack',tube(4.3*grow,4.3*grow,1.8,9),DARK_METAL,[back-3.4*grow,packY+11*grow,z*grow],[FLAT,0,0]]));
  // every big jump adds a pair of pockets
  for(let i=0;i<belly;i++)for(const side of[-1,1])parts.push(['pack',boxShape(6*grow,4.4,4),i%2?accent:main,[back-4*grow,packY-6*grow+i*5,side*(look.backpack==='tanks'?11:10.5)*grow]]);
  const gaugeEnd=packEnd-.6,gaugeLow=packY-5.5;
  bones.fill=[gaugeEnd-.5,gaugeLow,0,'pack'];
  // Crunched cubes, stacked on top
  for(let i=0;i<DATA.cleaning.pack.cubes;i++){
    const x=back-4*grow,y=packY+15*grow+4+i*8.4;bones['cube'+i]=[x,y-4,0,'pack'];
    parts.push(['cube'+i,boxShape(8,8,8),GOLD,[x,y,0]],['cube'+i,boxShape(8.5,2,8.5),'#b98a25',[x,y,0]],['cube'+i,boxShape(2,8.5,8.5),'#b98a25',[x,y,0]]);
  }
  parts.push(['pack',boxShape(2.4,13,6),DARK_GLASS,[gaugeEnd,packY,0]],['fill',boxShape(1.8,11,4),GOLD,[gaugeEnd-.6,packY,0]]);

  // Arms and legs. Better boots are bigger, and the last ones have jets.
  const boot=1+wheels*.07;
  for(const side of[-1,1]){
    const arm=side<0?'armL':'armR',leg=side<0?'legL':'legR',z=side*10.2*w,legZ=side*5.2*w;
    parts.push([arm,ball(8,6),main,[0,shoulder,side*9.6*w],[0,0,0],[4.6*thick,4.6*thick,4.4*thick]],[arm,tube(3.7*thick,3.3*thick,reach,8),main,[0,shoulder-reach/2,z],[-side*.08,0,0]],[arm,tube(4.2*thick,4.2*thick,2.4,8),accent,[0,shoulder-reach+3.4,z]],[arm,ball(8,6),second,[0,shoulder-reach,z],[0,0,0],[4.4*thick,4.2*thick,4*thick]]);
    parts.push([leg,tube(4.3*thick,4.7*thick,hip-2,8),main,[0,hip/2+2,legZ]],[leg,boxShape(11*boot,5.5*boot,8*Math.min(1.15,thick)*boot),second,[1.8,2.75*boot,legZ]],[leg,boxShape(12*boot,1.8+wheels*.35,8.8*Math.min(1.15,thick)*boot),DARK_METAL,[1.8,.9+wheels*.17,legZ]]);
    if(wheels>1)parts.push([leg,tube(5.4*thick,5.4*thick,2,8),accent,[0,5.5*boot+1,legZ]]);
    if(wheels>3)parts.push([leg,tube(1.8,2.6,6,7),METAL,[-6*boot,5.5,legZ],[0,0,-.5]],[leg,ball(6,4),glowing('#ffb04f',1.6),[-7.6*boot,3.2,legZ],[0,0,0],[1.5,1.5,1.5]]);
  }
  parts.push(...toolParts(tool,[2,shoulder-2,9.5*w+reach]));
  if(magnet){const y=shoulder-reach-1,z=-10.5*w;parts.push(['magnet',new THREE.TorusGeometry(5,1.9,5,8,Math.PI),'#7d4f63',[5,y,z],[0,0,-FLAT]],...[-5,5].map(up=>['magnet',boxShape(4,3.8,3.8),glowing('#9ad7ff',1.3),[3.6,y+up,z]]),['magnet',boxShape(5,3,3),DARK_METAL,[8.5,y,z]])}
  return{bones,parts};
}

/* The tools, held in the right hand and pointing ahead: one for every tier in data/tools.json, each in its own color. Tier 0 is bare hands. */
function toolParts(tier,[x,y,z]){
  const color=TOOLS[tier].color,at=(px,py,pz=0)=>[x+px,y+py,z+pz],part=(...p)=>['tool',...p],both=make=>[-1,1].flatMap(make);
  const handle=long=>[part(boxShape(long,2.6,2.6),'#7b6447',at(long/2-7,0)),part(boxShape(3,4.6,6),color,at(-7,0))];
  return[
    ()=>[],
    // the Scoop: a wide shovel with teeth
    ()=>[...handle(22),part(boxShape(12,1.6,17),METAL,at(20,-4)),part(boxShape(2,10,17),color,at(14,0)),...both(side=>[part(boxShape(11,7,1.6),color,at(19,-1,side*8.5),[0,0,-.12])]),...[-6,-2,2,6].map(w=>part(boxShape(4,1.7,1.8),'#d2ccbd',at(27,-4,w)))],
    // the Compactor arm: a thick arm with two big jaws
    ()=>[...handle(14),part(tube(5.5,6.5,16,9),color,at(9,1),[0,0,-FLAT]),part(tube(7,7,3,9),DARK_METAL,at(17,1),[0,0,-FLAT]),part(boxShape(5,26,9),DARK_METAL,at(20,1)),
      ...both(side=>[part(boxShape(18,4,17),color,at(30,1+side*12),[0,0,-side*.2]),part(boxShape(3,5,15),'#d2ccbd',at(37,1+side*8)),part(tube(1.6,1.6,15,6),METAL,at(14,1+side*8),[0,0,FLAT-side*.25])])],
    // the Junk blaster: a fat barrel with glowing rings
    ()=>[part(boxShape(8,10,5),DARK_METAL,at(0,-3),[0,0,-.25]),part(tube(6.5,7.5,26,10),color,at(12,4),[0,0,-FLAT]),part(tube(12,7,9,10),DARK_METAL,at(28,4),[0,0,-FLAT]),part(tube(10,10,1,10),glowing('#cdb6ff',1.5),at(32.3,4),[0,0,-FLAT]),
      ...[4,12,20].map(far=>part(ring(8,1.5,12,5),far===12?glowing('#cdb6ff',1.5):GOLD,at(far,4),[0,FLAT,0])),part(boxShape(12,6,8),METAL,at(-5,10)),part(boxShape(10,3,3),GOLD,at(10,13))],
    // the Vacuum: a round tank, a hose and a very wide mouth
    ()=>[part(ball(12,8),color,at(-3,8),[0,0,0],[10,10,9]),part(tube(9.4,9.4,2.6,12),GOLD,at(-3,8),[.0,0,FLAT]),part(boxShape(3,4,3),glowing('#8ff0ff',1.6),at(-3,18)),...[7,11,15,19].map((far,i)=>part(tube(4.6,4.6,3.2,9),i%2?DARK_METAL:METAL,at(far,4-i*.6),[0,0,-FLAT])),
      part(boxShape(6,9,16),color,at(24,0)),part(boxShape(9,10,36),color,at(31,-1)),part(boxShape(1.4,7,32),DARK_GLASS,at(36,-1)),part(boxShape(10,2,38),GOLD,at(31,5)),part(boxShape(10,2,38),DARK_METAL,at(31,-7))],
  ][tier]();
}

/* sits: in a vehicle. walk: see stepAlong. full: how full the backpack is, 0 to 1. dig: 1 right after collecting something, then back to 0. idle: seconds, for breathing in the creator. cubes: how many on its back. pop: 1 right after something went into the backpack, then back to 0. */
const TOOL_OUT=1.4,TOOL_TURN=.3,TOOL_SIZE=1.45; // a tool is held out to the side, turned a little and a bit too big, so the astronaut's own back never hides it
function poseAstronaut(mesh,{walk,full,dig=0,armed,idle=0,cubes=0,pop=0,sits=false}){
  const b=mesh.bones,step=Math.sin(walk.far/8.5)*walk.swing,breath=idle?Math.sin(idle*2)*.5:0;
  b.legL.rotation.z=step*.75;b.legR.rotation.z=-step*.75;
  liftBone(mesh,'body',Math.abs(Math.cos(walk.far/8.5))*1.6*walk.swing+breath);
  b.body.rotation.x=step*.06;b.body.rotation.z=-.07*walk.swing-dig*.16;b.head.rotation.x=-step*.05;b.head.rotation.z=breath*.03;
  b.armL.rotation.z=.12-step*.7+dig*(armed?.1:1.1);b.armL.rotation.x=.16+breath*.04;b.armR.rotation.x=-(armed?TOOL_OUT:.16)-breath*.04;
  b.armR.rotation.z=armed?.2:.12+step*.7+dig*1.1;
  b.tool.rotation.z=.12-step*.06-dig*.5;b.tool.rotation.y=-TOOL_TURN;b.tool.scale.setScalar(TOOL_SIZE);
  if(sits){b.legL.rotation.z=b.legR.rotation.z=1.25;b.armL.rotation.z=1.15;b.body.rotation.z=.06}
  b.magnet.rotation.z=-b.armL.rotation.z;
  const bounce=FEEL.pickup.packBounce*Math.sin(pop*Math.PI);b.pack.scale.set((1+.12*full)*(1+bounce),(1+.12*full)*(1-bounce*.4),(1+.12*full)*(1+bounce));
  for(let i=0;b['cube'+i];i++)b['cube'+i].scale.setScalar(i<cubes?1:.001);
b.fill.scale.y=Math.max(.001,full);
}

let playerTurn=0,playerWas=null,dressedAs=null,digging=0;const playerWalk={far:0,swing:0};
/* What is worn and held: it changes with every big jump, and the Boots every two levels. */
const gearOf=save=>({tool:toolTier(DATA,save),belly:looksLevel(DATA,save.belly,4),wheels:Math.floor(save.wheels/2),magnet:save.magnet}),gearText=save=>Object.values(gearOf(save)).join();
function makePlayer(){dressedAs=G.save;view.player=makeFigure(view.here,astronautFigure(G.save.look,G.save))}
/* It turns smoothly, and a vehicle with it. */
function turnPlayer(dt){
  const {a}=G.player,turn=Math.atan2(Math.sin(a-playerTurn),Math.cos(a-playerTurn));
  playerTurn=Math.abs(turn)<.001?a:playerTurn+turn*(1-Math.exp(-dt*18));
}
function drawPlayer(dt){
  const {save:S}=G,{at:place}=G.player,{fadeBodyFrom,hideBodyUnder}=VIEW.camera,{at}=view.cam,mesh=view.player;
  if(dressedAs!==S&&(dressedAs.look!==S.look||gearText(dressedAs)!==gearText(S)))dressFigure(mesh,astronautFigure(S.look,S));
  dressedAs=S;
  stepAlong(playerWalk,playerWas?apart(place,playerWas):0,dt);playerWas=place;
  digging=Math.max(sweeping?.45:0,digging-dt*5);

  // Close to the camera it fades away, and in first person it is gone.
  const away=Math.hypot(at.x,at.y-VIEW.eyeHeight,at.z),seen=Math.min(1,(away-hideBodyUnder)/(fadeBodyFrom-hideBodyUnder));
  mesh.visible=seen>0;if(!mesh.visible)return;
  if(mesh.material.transparent!==seen<1){mesh.material.transparent=seen<1;mesh.material.needsUpdate=true}
  mesh.material.opacity=seen;
  view.playerFill=Math.min(1,looseJunk(DATA,S)/cap());
  const ride=view.ride;if(ride){mesh.position.copy(seatSpot('player',playerTurn));mesh.rotation.set(0,-playerTurn,0);playerWalk.swing=0}else mesh.position.set(0,0,0);
  mesh.rotation.y=-playerTurn;
  poseAstronaut(mesh,{sits:Boolean(ride),walk:playerWalk,full:view.playerFill,dig:digging,armed:toolNow()>0,cubes:cubesOnBack(DATA,S),pop:packPop});
}

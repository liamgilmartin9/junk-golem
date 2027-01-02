/* The astronaut. Species come from data/species.json and the other choices from data/looks.json. */
function astronautFigure(look,{scoop,belly,wheels,magnet}){
  const {astronaut,colors,glows}=DATA.looks,kind=DATA.species[look.species],shape=astronaut.body[look.body],{head}=kind;
  const main=colors[look.primary].color,second=colors[look.secondary].color,accent=colors[look.accent].color,glow=glowing(glows[look.visor].color);
  const w=kind.width*shape.width,h=kind.height*shape.height,thick=shape.limbs,reach=11*kind.arms;
  const hip=11*h,shoulder=23.5*h,neck=25*h,s=12.5*head.size,top=neck+s*.9*head.tall;
  const grow=1+belly*.035,back=-9*w; // a bigger backpack for every level
  const bones={
    body:[0,hip,0],head:[0,neck,0,'body'],pack:[back,17*h,0,'body'],
    armL:[0,shoulder,-9.5*w,'body'],armR:[0,shoulder,9.5*w,'body'],tool:[0,shoulder-reach,10.5*w,'armR'],magnet:[0,shoulder-reach,-10.5*w,'armL'],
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
  parts.push(...scoopParts(scoop,[0,shoulder-reach,10.5*w],accent));
  if(magnet){const y=shoulder-reach-1,z=-10.5*w;parts.push(['magnet',new THREE.TorusGeometry(5,1.9,5,8,Math.PI),'#7d4f63',[5,y,z],[0,0,-FLAT]],...[-5,5].map(up=>['magnet',boxShape(4,3.8,3.8),glowing('#9ad7ff',1.3),[3.6,y+up,z]]),['magnet',boxShape(5,3,3),DARK_METAL,[8.5,y,z]])}
  return{bones,parts};
}

/* The Scoop, held in the right hand and pointing ahead. It gets wider, and then teeth, pistons and a motor. Level 0 is bare hands. */
function scoopParts(level,[x,y,z],accent){
  if(!level)return[];
  const size=[0,1,1.3,1.65,2][level]??2,long=13+level*1.5,wide=10*size,deep=8*size,tip=x+long+deep/2,at=(px,py,pz=0)=>[x+px,y+py,z+pz];
  return[
    ['tool',boxShape(long+7,2+level*.3,2+level*.3),'#7b6447',at(long/2-3.5,0)],['tool',boxShape(3,4.4,6),accent,at(-7,0)],
    ['tool',boxShape(deep,1.5,wide),METAL,[tip,y-2.6*size,z]],['tool',boxShape(1.5,6*size,wide),METAL,[tip-deep/2,y,z]],
    ...[-1,1].map(side=>['tool',boxShape(deep*.9,4.6*size,1.3),level>2?accent:METAL,[tip-1,y-.6*size,z+side*wide/2],[0,0,-.12]]),
    ...(level>1?Array.from({length:level+2},(_,i)=>['tool',boxShape(3.4,1.6,1.6),'#d2ccbd',[tip+deep/2+1,y-2.6*size,z+(i/(level+1)-.5)*(wide-1.6)]]):[]),
    ...(level>2?[-1,1].flatMap(side=>[['tool',tube(1.3,1.3,long*.8,6),DARK_METAL,at(long*.6,3.2,side*4),[0,0,FLAT-.16]],['tool',tube(.7,.7,long,6),'#d2ccbd',at(long*.6,3.2,side*4),[0,0,FLAT-.16]]]):[]),
    ...(level>3?[['tool',tube(4,4,8,9),DARK_METAL,at(2,4.5),[FLAT,0,0]],['tool',tube(4.3,4.3,2,9),GOLD,at(2,4.5),[FLAT,0,0]],['tool',tube(1,1.3,7,6),METAL,at(-1,10)]]:[]),
  ];
}

/* walk: see stepAlong. full: how full the backpack is, 0 to 1. dig: 1 right after collecting something, then back to 0. idle: seconds, for breathing in the creator. cubes: how many on its back. pop: 1 right after something went into the backpack, then back to 0. */
function poseAstronaut(mesh,{walk,full,dig=0,armed,idle=0,cubes=0,pop=0}){
  const b=mesh.bones,step=Math.sin(walk.far/8.5)*walk.swing,breath=idle?Math.sin(idle*2)*.5:0;
  b.legL.rotation.z=step*.75;b.legR.rotation.z=-step*.75;
  liftBone(mesh,'body',Math.abs(Math.cos(walk.far/8.5))*1.6*walk.swing+breath);
  b.body.rotation.x=step*.06;b.body.rotation.z=-.07*walk.swing-dig*.16;b.head.rotation.x=-step*.05;b.head.rotation.z=breath*.03;
  b.armL.rotation.z=.12-step*.7+dig*(armed?.1:1.1);b.armL.rotation.x=.16+breath*.04;b.armR.rotation.x=-.16-breath*.04;
  b.armR.rotation.z=armed?.75+step*.12+dig*.75:.12+step*.7+dig*1.1;
  b.tool.rotation.z=-.42-b.armR.rotation.z+dig*.5;
  b.magnet.rotation.z=-b.armL.rotation.z;
  const bounce=FEEL.pickup.packBounce*Math.sin(pop*Math.PI);b.pack.scale.set((1+.12*full)*(1+bounce),(1+.12*full)*(1-bounce*.4),(1+.12*full)*(1+bounce));
  for(let i=0;b['cube'+i];i++)b['cube'+i].scale.setScalar(i<cubes?1:.001);
b.fill.scale.y=Math.max(.001,full);
}

let playerTurn=0,playerWas=null,dressedAs=null,digging=0;const playerWalk={far:0,swing:0};
const GEAR=['scoop','belly','wheels','magnet'];
function makePlayer(){dressedAs=G.save;view.player=makeFigure(view.here,astronautFigure(G.save.look,G.save))}
function drawPlayer(dt){
  const {save:S}=G,{at:place,a}=G.player,{fadeBodyFrom,hideBodyUnder}=VIEW.camera,{at}=view.cam,mesh=view.player;
  if(dressedAs!==S&&(dressedAs.look!==S.look||GEAR.some(id=>dressedAs[id]!==S[id])))dressFigure(mesh,astronautFigure(S.look,S));
  dressedAs=S;
  stepAlong(playerWalk,playerWas?apart(place,playerWas):0,dt);playerWas=place;
  const turn=Math.atan2(Math.sin(a-playerTurn),Math.cos(a-playerTurn));
  playerTurn=Math.abs(turn)<.001?a:playerTurn+turn*(1-Math.exp(-dt*18));
  digging=Math.max(sweeping?.45:0,digging-dt*5);

  // Close to the camera it fades away, and in first person it is gone.
  const away=Math.hypot(at.x,at.y-VIEW.eyeHeight,at.z),seen=Math.min(1,(away-hideBodyUnder)/(fadeBodyFrom-hideBodyUnder));
  mesh.visible=seen>0;if(!mesh.visible)return;
  if(mesh.material.transparent!==seen<1){mesh.material.transparent=seen<1;mesh.material.needsUpdate=true}
  mesh.material.opacity=seen;
  view.playerFill=Math.min(1,S.slots/cap());
  mesh.rotation.y=-playerTurn;
  poseAstronaut(mesh,{walk:playerWalk,full:view.playerFill,dig:digging,armed:S.scoop>0,cubes:S.crunched.length,pop:packPop});
}

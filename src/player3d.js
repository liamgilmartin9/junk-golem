/* The astronaut. Species come from data/species.json and the other choices from data/looks.json. */
/* gear: the looks of what is worn and held, see gearGoal() */
function astronautFigure(look,{belly,magnet,part:more,tool,wheels}){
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
  const emits=[],parts=[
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
  packLook(belly,wears(parts,'pack','belly'),emits,{second,accent,main,x:back-4*grow,y:packY,end:packEnd,g:grow});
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
  if(tool===0)for(const side of[-1,1])handLook(wears(parts,side<0?'armL':'armR','scoop'),[0,shoulder-reach,side*10.2*w],thick,side);
  if(tool===0&&more)handPart(wears(parts,'armR','part'),[0,shoulder-reach,10.2*w],thick);
  for(const side of[-1,1]){
    const arm=side<0?'armL':'armR',leg=side<0?'legL':'legR',z=side*10.2*w,legZ=side*5.2*w;
    parts.push([arm,ball(8,6),main,[0,shoulder,side*9.6*w],[0,0,0],[4.6*thick,4.6*thick,4.4*thick]],[arm,tube(3.7*thick,3.3*thick,reach,8),main,[0,shoulder-reach/2,z],[-side*.08,0,0]],[arm,tube(4.2*thick,4.2*thick,2.4,8),accent,[0,shoulder-reach+3.4,z]],[arm,ball(8,6),second,[0,shoulder-reach,z],[0,0,0],[4.4*thick,4.2*thick,4*thick]]);
    parts.push([leg,tube(4.3*thick,4.7*thick,hip-2,8),main,[0,hip/2+2,legZ]],[leg,boxShape(11*boot,5.5*boot,8*Math.min(1.15,thick)*boot),second,[1.8,2.75*boot,legZ]],[leg,boxShape(12*boot,1.8+wheels*.35,8.8*Math.min(1.15,thick)*boot),DARK_METAL,[1.8,.9+wheels*.17,legZ]]);
    if(wheels>1)parts.push([leg,tube(5.4*thick,5.4*thick,2,8),accent,[0,5.5*boot+1,legZ]]);
    bootLook(wheels,wears(parts,leg,'wheels'),{z:legZ,side,boot,accent,thick,knee:hip-2});
  }
  parts.push(...toolParts(tool,[2,shoulder-2,9.5*w+reach],more));if(tool===4)emits.push({of:'scoop',bone:'tool',halo:[-1,shoulder+6,9.5*w+reach,34],motes:[-1,shoulder+10,9.5*w+reach,18]});
  if(magnet!==null){const y=shoulder-reach-1,z=-10.5*w;parts.push(['magnet',new THREE.TorusGeometry(5,1.9,5,8,Math.PI),'#7d4f63',[5,y,z],[0,0,-FLAT]],...[-5,5].map(up=>['magnet',boxShape(4,3.8,3.8),glowing('#9ad7ff',1.3),[3.6,y+up,z]]),['magnet',boxShape(5,3,3),DARK_METAL,[8.5,y,z]]);
    const {bar,put}=wears(parts,'magnet','magnet');for(const s of[-1,1])bar([9,y,z],[5.4,y+s*6.6,z],CHROME,1.5,1.5,6,{shine:.8});put(ring(2.6,.9,10,4),PIPE_END,[9,y,z],[0,FLAT,0]);put(ball(7,5),CREAM,[11.4,y,z],[0,0,0],[1.5,1.5,1.5],{glow:1});put(boxShape(3,2,4.4),RUST[0],[7,y+4,z],[0,0,.3])}
  return{bones,emits,parts};
}

/* ---- the Backpack's five looks. x, y: its middle, end: how far back it goes, g: how big it is. The gauge in the middle of the back and the room for cubes on top stay free. ---- */
function packLook(tier,{bar,put},emits,{accent,end,g,main,second,x,y}){
  const sides=make=>[-1,1].forEach(make);
  [()=>{ // Scrap: tape around it, a rusty patch, and a can and a pan that hang on a crooked stick
    put(boxShape(13*g,2.6,24*g),TAPE,[x+1,y-4,0],[.09,0,.05]);put(boxShape(1.4,6.5,5),RUST[0],[end+.2,y+4,-7.5],[.25,0,0]);
    bar([x,y-9,-12*g],[x-4,y+27,-17*g],WOOD,2);put(tube(3.4,3.4,7,8),RUST[1],[x-4,y+27,-17*g],[.3,0,.1]);put(tube(3.5,3.5,2,8),TAPE,[x-4,y+28,-17*g],[.3,0,.1]);
    put(tube(5.2,5.2,1.6,9),STEEL[2],[x-1,y-3,13.5*g],[FLAT,0,.1]);bar([x-1,y+1,13.5*g],[x+1,y+10,12*g],STEEL[2],1.3);
    emits.push({of:'belly',bone:'pack',sparks:[[x-4,y+22,-16*g]]});
  },()=>{ // Salvaged: a frame of straight pipes, and a wide bedroll under it
    sides(s=>{bar([x+2,y-11,s*11.5*g],[x+2,y+18,s*11.5*g],STEEL[0],2.2,2.2,6);bar([x+2,y+18,s*11.5*g],[x+2,y+22,s*7*g],STEEL[0],2.2,2.2,6);put(boxShape(2.8,3.4,2.8),s<0?BRASS:RUST[1],[x+2,y+4,s*11.5*g])});
    bar([x+2,y+22,-7.5*g],[x+2,y+22,7.5*g],STEEL[0],2.2,2.2,6);put(tube(4.2,4.2,35*g,9),main,[x-1,y-13,0],[FLAT,0,0]);for(const z of[-11,0,11])put(tube(4.6,4.6,2,9),z?accent:RUST[0],[x-1,y-13,z*g],[FLAT,0,0]);
    put(tube(3.4,3.4,8,8),CREAM,[x-1,y-3,15*g]);put(tube(1.6,1.6,2,6),RUST[1],[x-1,y+2,15*g]);
  },()=>{ // Refined: closed side tanks, and two chimneys with a little steam
    sides(s=>{
      put(boxShape(10*g,15*g,4.6),second,[x,y-1,s*13*g]);put(boxShape(10.6*g,2,5.2),PIPE_END,[x,y+6*g,s*13*g]);put(ball(7,5),CREAM,[x-5.2*g,y-4,s*13*g],[0,0,0],[1.4,1.7,1.7],{glow:1});
      bar([x,y-2,s*17.5*g],[x,y+30,s*17.5*g],STEEL[0],4,4,8);put(tube(3.6,2.5,4,8),BRASS,[x,y+31,s*17.5*g]);put(tube(2.6,2.6,2,8),s<0?RUST[1]:BRASS,[x,y+12,s*17.5*g]);bar([x,y-2,s*17.5*g],[x,y-7,s*11*g],STEEL[0],3.4,3.4,7);
    });
    emits.push({of:'belly',bone:'pack',steam:[[x,y+34,-17.5*g],[x,y+34,17.5*g]]});
  },()=>{ // Advanced: two folded wings with lines of light, on polished joints, and fans that turn
    sides(s=>{
      const hub=[x,y-4,s*16*g];put(ring(5.6,1.3,14,5),STEEL[0],hub,[0,FLAT,0]);for(const a of[0,1,2])put(boxShape(1.2,10,2),CHROME,hub,[a*Math.PI/3,0,0],[1,1,1],{move:'tumble',pivot:hub,shine:.8});
      put(ball(9,6),CHROME,[x,y+7,s*13*g],[0,0,0],[3.2,3.2,3.2],{shine:.9});bar([x,y+7,s*13*g],[x-1,y+15,s*19*g],CHROME,2.4,2.4,7,{shine:.9});
      put(boxShape(2,24,9),s<0?second:CREAM,[x-1,y+18,s*23*g],[s*.42,0,0]);put(boxShape(2.4,25,1.4),CREAM,[x-1,y+20,s*27.6*g],[s*.42,0,0],[1,1,1],{glow:1});put(boxShape(2.2,13,6),accent,[x-1,y+5,s*22*g],[s*1.15,0,0]);
      put(boxShape(2.6,2.6,9.4),s<0?RUST[1]:STEEL[1],[x-1,y+20,s*23.6*g],[s*.42,0,0]);
    });
    put(tube(2,2,2,8),CREAM,[end,y-10,0],[0,0,FLAT],[1,1,1],{glow:1});emits.push({of:'belly',bone:'pack',halo:[x-3,y+10,0,62]});
  },()=>{ // Legendary: an energy core with a ring around it, and four claws that fold up like wings. An old tire is still on it
    const core=[end-4,y-12,0];put(new THREE.IcosahedronGeometry(4.2,0),CREAM,core,[0,0,0],[1,1,1],{glow:1,move:'turn'});put(ring(7.4,1,16,5),CHROME,core,[0,0,0],[1,1,1],{shine:.9,move:'tumble'});sides(s=>bar([x,y-9,s*6],[core[0],core[1],s*8.6],STEEL[1],2.2,2.2,6));
    sides(s=>{
      const high=[[x,y+5,s*10],[x-5,y+15,s*23],[x-4,y+31,s*26],[x,y+41,s*19]],low=[[x,y-4,s*10],[x-4,y-3,s*23],[x-4,y+7,s*31]];
      for(const way of[high,low])way.slice(1).forEach((to,i)=>{const last=i===way.length-2;bar(way[i].map((n,j)=>j===2?n*g:n),to.map((n,j)=>j===2?n*g:n),last?CHROME:i?BRASS:s>0&&way===low?RUST[1]:second,4-i*.8,3.4-i*.6,6,{shine:last?.85:0});put(ball(7,5),last?CREAM:STEEL[1],to.map((n,j)=>j===2?n*g:n),[0,0,0],Array(3).fill(last?2:2.5),{glow:last?1:0})});
      const cube=[x-4,y+19,s*18*g];put(boxShape(4.6,4.6,4.6),GOLD,cube,[.5,.4,0],[1,1,1],{shine:.5,move:'hover',pivot:cube});
    });
    put(ring(4.4,2,10,5),TIRE,[x-3,y-5,15*g],[0,.3,0]);put(boxShape(5,2,5),TAPE,[x-4,y+14,-22*g],[.2,0,.1]);
    emits.push({of:'belly',bone:'pack',halo:[x-6,y-1,0,66],motes:[x-6,y+20,0,30]});
  }][tier]();
}

/* ---- the Boots, on one leg. They get bigger too. ---- */
function bootLook(tier,{bar,put},{accent,boot,knee,side,thick,z}){
  const out=z+side*4.6*boot;
  [()=>{ // Scrap: held together with tape, and one sole comes loose
    put(boxShape(4,6.2,9.4*boot),TAPE,[2.6,3,z],[0,0,side*.12]);if(side>0)put(boxShape(7,1.3,9),RUST[1],[6.4,.4,z],[0,.15,.16]);else put(tube(5,5.4,3,7),RUST[0],[0,7.4,z],[.1,0,.1]);
  },()=>{ // Salvaged: steel toes and straps
    put(ball(9,6),STEEL[0],[7.4*boot,3,z],[0,0,0],[5.4,4.6,5.2*boot]);put(boxShape(3.4,6.4*boot,9*boot),side>0?RUST[1]:BRASS,[1,3.2,z]);put(tube(7.4*thick,4.8*thick,5,8),side>0?STEEL[1]:RUST[0],[0,knee-1,z]);
  },()=>{ // Refined: shin plates with a small lamp, and springs under the heel
    put(boxShape(2.4,knee*.8,7.4),CREAM,[5.2*thick,knee*.62+2,z],[0,0,-.08]);put(boxShape(3,2,8),BRASS,[5.4*thick,knee*.9+2,z]);put(ball(7,5),CREAM,[10*boot,4.4,z],[0,0,0],[1.5,1.5,1.5],{glow:1});put(boxShape(13*boot,1.8,9.8*boot),STEEL[0],[6*boot,1,z]);put(boxShape(6,1.6,9.8*boot),STEEL[0],[14.4*boot,2.7,z],[0,0,.7]);
    bar([-5*boot,0,z],[-9*boot,11,z],STEEL[2],2.6,2.6,7);for(const up of[2,4.5,7,9.5])put(tube(2.8,2.8,1,8),PIPE_END,[-5.2*boot-up*.36,up,z],[0,0,.34]);
  },()=>{ // Advanced: a line of light around the sole, polished ankles, and a small jet on each heel
    put(boxShape(12.8*boot,1.2,9.6*Math.min(1.15,thick)*boot),CREAM,[1.8,3.4,z],[0,0,0],[1,1,1],{glow:1});put(tube(5.9*thick,5.9*thick,2.2,12),CHROME,[0,8.6,z],[0,0,0],[1,1,1],{shine:.9});put(boxShape(2.4,knee*.7,7),STEEL[1],[5*thick,knee*.66+2,z],[0,0,-.1]);
    put(tube(2.2,3.2,8,8),STEEL[0],[-7*boot,6.5,z],[0,0,-.55]);put(ball(7,5),glowing('#ffb04f',1.6),[-9.2*boot,2.8,z],[0,0,0],[1.9,1.9,1.9]);put(boxShape(4,8,1.2),side>0?RUST[1]:CREAM,[-4,10,out],[0,0,.5]);
  },()=>{ // Legendary: a ring that floats around each ankle, three jets and a fin
    put(boxShape(13.4*boot,1.3,10*Math.min(1.15,thick)*boot),CREAM,[1.8,3.6,z],[0,0,0],[1,1,1],{glow:1});put(boxShape(2.6,knee*.8,7.6),CREAM,[5.2*thick,knee*.66+2,z],[0,0,-.1]);put(boxShape(3,knee*.55,1.6),CREAM,[5.9*thick,knee*.66+2,z],[0,0,-.1],[1,1,1],{glow:1});
    const around=[0,10.5,z];put(ring(8.2*thick,1.1,16,5),CHROME,around,[FLAT,0,0],[1,1,1],{shine:.9,move:'hover'});for(const a of[.4,2.5,4.6])put(boxShape(2.6,3.4,2.6),a<1?RUST[1]:BRASS,[Math.cos(a)*8.2*thick,10.5,z+Math.sin(a)*8.2*thick],[0,-a,0],[1,1,1],{move:'hover',pivot:around});
    for(const far of[-3.4,0,3.4]){put(tube(1.7,2.5,8,7),far?STEEL[0]:CHROME,[-7.4*boot,6.5,z+far],[0,0,-.6],[1,1,1],{shine:far?0:.8});put(ball(6,4),glowing('#ffb04f',1.7),[-9.8*boot,3,z+far],[0,0,0],[1.6,1.6,1.6])}
    put(boxShape(11,9,1.4),side>0?RUST[1]:CREAM,[-7,12,out+side*1.4],[side*.2,0,.75]);
  }][tier]();
}

/* Bare hands are wrapped in tape and rags. Later one gets knuckles from an old pipe. */
function handLook({put},[x,y,z],thick,side){
  put(boxShape(8.6*thick,2.4,8.4*thick),TAPE,[x,y+1,z],[side*.12,.3,.1]);put(boxShape(6.6*thick,2,7.6*thick),side>0?RUST[1]:WOOD,[x+.4,y+4.6,z],[-side*.1,0,-.14]);put(boxShape(3,1.6,5),TAPE,[x-4*thick,y+5,z],[.3,0,.7]);
}
function handPart({bar,put},[x,y,z],thick){
  for(const far of[-2.7,0,2.7])put(tube(1.5,1.5,3.4,6),STEEL[0],[x+4.6*thick,y-1,z+far],[0,0,FLAT]);bar([x+3.6*thick,y+1.4,z-4.4],[x+3.6*thick,y+1.4,z+4.4],RUST[0],2.2);put(boxShape(8,7,1.4),STEEL[2],[x,y+8,z+4.6*thick],[0,0,.08]);
}
/* A model of what is worn for one upgrade, and the rest of that part of the body, for its picture */
function wornShape(id,tier){
  const key={scoop:'tool'}[id]??id,bones={scoop:[tier?'tool':'armR'],belly:['pack','fill'],wheels:['legL','legR'],magnet:['magnet']}[id];
  return ladderShape(astronautFigure(G.save.look,{...gearNow(),part:false,[key]:tier}).parts.filter(([bone])=>bones.includes(bone)).map(([,...part])=>part),()=>false);
}

/* The tools, held in the right hand and pointing ahead: one for every tier in data/tools.json, each in its own color, and each one look on the ladder. Tier 0 is bare hands. more: with the part it gets halfway to the next tool */
function toolParts(tier,[x,y,z],more=false){
  const color=TOOLS[tier].color,light=glowing(color,1.9),at=(px,py,pz=0)=>[x+px,y+py,z+pz],part=(g,c,p,turn,stretch=[1,1,1],traits={})=>['tool',g,c,p,turn??[0,0,0],stretch,{of:'scoop',...traits}],extra=(g,c,p,turn,traits={})=>['tool',g,c,p,turn??[0,0,0],[1,1,1],{...traits,of:'part'}],both=make=>[-1,1].flatMap(make);
  const handle=long=>[part(boxShape(long,2.6,2.6),'#7b6447',at(long/2-7,0)),part(boxShape(3,4.6,6),color,at(-7,0))];
  return[
    ()=>[],
    // the Scoop: a wide shovel with teeth
    ()=>[...handle(22),part(boxShape(12,1.6,17),METAL,at(20,-4)),part(boxShape(2,10,17),color,at(14,0)),...both(side=>[part(boxShape(11,7,1.6),color,at(19,-1,side*8.5),[0,0,-.12])]),...[-6,-2,2,6].map(w=>part(boxShape(4,1.7,1.8),'#d2ccbd',at(27,-4,w))),
      part(boxShape(5,3.4,3.4),TAPE,at(4,0),[.1,0,0]),part(boxShape(8,.9,6),RUST[1],at(18,-4.9,3),[0,.2,0]),part(boxShape(12,1.8,1.8),STEEL[0],at(9,3.4),[0,0,-.42]),...both(side=>[part(tube(1.1,1.1,2,6),PIPE_END,at(16,1,side*9.6),[FLAT,0,0])]),
      ...(more?[extra(boxShape(3,16,2.4),STEEL[1],at(3,8)),extra(boxShape(3,2.6,15),STEEL[1],at(3,16)),...[-6,-2,2,6].map(w=>extra(boxShape(7,1.5,1.4),'#d2ccbd',at(6,15,w),[0,0,-.5]))]:[])],
    // the Compactor arm: a thick arm with two big jaws
    ()=>[...handle(14),part(tube(5.5,6.5,16,9),color,at(9,1),[0,0,-FLAT]),part(tube(7,7,3,9),DARK_METAL,at(17,1),[0,0,-FLAT]),part(boxShape(5,26,9),DARK_METAL,at(20,1)),
      ...both(side=>[part(boxShape(18,4,17),color,at(30,1+side*12),[0,0,-side*.2]),part(boxShape(3,5,15),'#d2ccbd',at(37,1+side*8)),part(tube(1.6,1.6,15,6),METAL,at(14,1+side*8),[0,0,FLAT-side*.25])]),
      part(boxShape(13,2,10),CREAM,at(8,7.4)),part(tube(2.2,2.2,13,7),BRASS,at(7,10),[0,0,FLAT]),part(tube(6.9,6.9,2,10),BRASS,at(3,1),[0,0,-FLAT]),part(ball(8,6),light,at(19.6,15.5),[0,0,0],[2.2,2.2,2.2]),part(boxShape(5.6,3,9.6),BRASS,at(20,-11)),...both(side=>[part(boxShape(19,1.3,5),CREAM,at(30,1+side*14.4),[0,0,-side*.2])]),
      ...(more?[...both(side=>[extra(tube(1.9,1.9,17,7),STEEL[0],at(-1,11,side*5),[0,0,.3]),extra(tube(2.9,2.1,3.4,7),BRASS,at(-3.6,20,side*5),[0,0,.3])]),extra(boxShape(6,5,13),RUST[0],at(1,4.5))]:[])],
    // the Junk blaster: a fat barrel with glowing rings
    ()=>[part(boxShape(8,10,5),DARK_METAL,at(0,-3),[0,0,-.25]),part(tube(6.5,7.5,26,10),color,at(12,4),[0,0,-FLAT]),part(tube(12,7,9,10),DARK_METAL,at(28,4),[0,0,-FLAT]),part(tube(10,10,1,10),glowing('#cdb6ff',1.5),at(32.3,4),[0,0,-FLAT]),
      ...[4,12,20].map(far=>part(ring(8,1.5,12,5),far===12?glowing('#cdb6ff',1.5):GOLD,at(far,4),[0,FLAT,0])),part(boxShape(12,6,8),METAL,at(-5,10)),part(boxShape(10,3,3),GOLD,at(10,13)),
      ...[8,16,24].map((far,i)=>{const pivot=at(far,4);return part(ring(11-i*.6,1.1,14,5),CHROME,pivot,[0,FLAT,0],[1,1,1],{shine:.9,move:'tumble',pivot})}),...[8,16,24].flatMap((far,i)=>[0,2.1,4.2].map(a=>part(boxShape(3,3.2,3.2),a?STEEL[1]:RUST[1],at(far,4+Math.sin(a+i)*(11-i*.6),Math.cos(a+i)*(11-i*.6)),[a,0,0],[1,1,1],{move:'tumble',pivot:at(far,4)}))),
      part(boxShape(9,2,3),light,at(2,-2.6)),part(tube(12.6,12.6,1.2,14),light,at(30.8,4),[0,0,-FLAT]),
      ...(more?[extra(boxShape(3,7,3),STEEL[1],at(18,14)),extra(tube(3.4,3.4,17,9),CHROME,at(17,19),[0,0,-FLAT],{shine:.85}),extra(tube(3,3,1,9),light,at(26,19),[0,0,-FLAT]),...both(side=>[extra(boxShape(12,8,1.2),CREAM,at(4,4,side*10),[side*.3,0,.3])])]:[])],
    // the Vacuum: a round tank, a hose and a very wide mouth
    ()=>[part(ball(12,8),color,at(-3,8),[0,0,0],[10,10,9]),part(tube(9.4,9.4,2.6,12),GOLD,at(-3,8),[.0,0,FLAT]),part(boxShape(3,4,3),glowing('#8ff0ff',1.6),at(-3,18)),...[7,11,15,19].map((far,i)=>part(tube(4.6,4.6,3.2,9),i%2?DARK_METAL:METAL,at(far,4-i*.6),[0,0,-FLAT])),
      part(boxShape(6,9,16),color,at(24,0)),part(boxShape(9,10,36),color,at(31,-1)),part(boxShape(1.4,7,32),DARK_GLASS,at(36,-1)),part(boxShape(10,2,38),GOLD,at(31,5)),part(boxShape(10,2,38),DARK_METAL,at(31,-7)),
      // a core in a cage on the tank, with a ring and cubes around it, and light along the mouth. The tape and a rusty handle are still there
      part(new THREE.IcosahedronGeometry(5.4,0),light,at(-3,26),[0,0,0],[1,1.2,1],{move:'turn'}),part(ring(9.4,1,16,5),CHROME,at(-3,26),[0,0,0],[1,1,1],{shine:.9,move:'tumble'}),...[0,1,2,3].map(i=>{const a=i*FLAT+.8;return part(boxShape(1.6,15,1.6),i?STEEL[0]:RUST[1],at(-3+Math.cos(a)*8.4,21,Math.sin(a)*8.4),[Math.sin(a)*.3,0,-Math.cos(a)*.3])}),
      ...[0,2.1,4.2].map(a=>part(boxShape(3.6,3.6,3.6),GOLD,at(-3+Math.cos(a)*14,26,Math.sin(a)*14),[0,-a,0],[1,1,1],{shine:.5,move:'hover',pivot:at(-3,26)})),part(boxShape(1.6,1.4,37),light,at(36.4,3.4)),part(boxShape(1.6,1.4,37),light,at(36.4,-5.4)),...both(side=>[part(boxShape(12,8,2),CHROME,at(31,-1,side*19),[0,-side*.2,0],[1,1,1],{shine:.85})]),
      part(tube(5,5,2.4,9),TAPE,at(13,3),[.1,0,-FLAT]),part(boxShape(11,2.4,2.4),RUST[0],at(22,8.6),[0,0,-.2])],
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

let playerTurn=0,playerWas=null,digging=0;const playerWalk={far:0,swing:0};
/* Which look everything that is worn and held has: what belongs to its level, and what is shown now, which can be a moment later. part: see toolHasPart() */
const WORN=['belly','wheels','magnet'];
const gearGoal=()=>({tool:lookGoal('scoop'),part:looksForced.scoop===undefined&&toolHasPart(DATA,G.save),...Object.fromEntries(WORN.map(id=>[id,lookGoal(id)]))});
const gearNow=()=>({...gearGoal(),...Object.fromEntries(WORN.map(id=>[id,id in looksNow?looksNow[id].tier:lookGoal(id)]))});
function makePlayer(){view.player=makeFigure(view.here,astronautFigure(G.save.look,gearNow()));view.player.shows=null}
let partShown=null,partLook=calmLook(0); // the part a tool gets halfway just flies on, without a name on the screen
/* One frame of new looks: dresses the astronaut again when something changed. Returns what is going on. */
function dressPlayer(dt,near){
  const mesh=view.player,{look}=G.save;for(const id of WORN)keepLook(id,dt,near);
  const gear=gearNow();
  if(partShown!==null&&gear.part&&!partShown&&!feel.calm)partLook={tier:0,from:0,age:0};else if(partLook.age!==null)partLook=stepLook(DATA,partLook,{dt,goal:0,near}).state;
  partShown=gear.part;
  const worn=WORN.find(id=>looksNow[id].age!==null),building=worn??(partLook.age!==null?'part':null),shows=Object.values(gear).join();
  if(mesh.shows!==shows||mesh.look!==look||building&&mesh.building!==building){dressFigure(mesh,astronautFigure(look,gear),building);Object.assign(mesh,{building,look,shows})}
  return{gear,moment:worn?looksNow[worn]:partLook};
}
/* It turns smoothly, and a vehicle with it. */
function turnPlayer(dt){
  const {a}=G.player,turn=Math.atan2(Math.sin(a-playerTurn),Math.cos(a-playerTurn));
  playerTurn=Math.abs(turn)<.001?a:playerTurn+turn*(1-Math.exp(-dt*18));
}
function drawPlayer(dt){
  const {save:S}=G,{at:place}=G.player,{fadeBodyFrom,hideBodyUnder}=VIEW.camera,{at}=view.cam,mesh=view.player;
  stepAlong(playerWalk,playerWas?apart(place,playerWas):0,dt);playerWas=place;
  digging=Math.max(sweeping?.45:0,digging-dt*5);

  // Close to the camera it fades away, and in first person it is gone.
  const away=Math.hypot(at.x,at.y-VIEW.eyeHeight,at.z),seen=Math.min(1,(away-hideBodyUnder)/(fadeBodyFrom-hideBodyUnder));
  const {gear,moment}=dressPlayer(dt,seen>.5);mesh.visible=seen>0;if(!mesh.visible)return;
  const glow=glowOfPlayer(),tiers={...gear,scoop:gear.tool};paintFigure(mesh,dt,{glow,look:moment,tier:Math.max(gear.tool,gear.belly,gear.wheels),time:G.time,up:place});
  if(mesh.material.transparent!==seen<1){mesh.material.transparent=seen<1;mesh.material.needsUpdate=true}
  mesh.material.opacity=seen;
  view.playerFill=Math.min(1,looseJunk(DATA,S)/cap());
  const ride=view.ride;if(ride){mesh.position.copy(seatSpot('player',playerTurn));mesh.rotation.set(0,-playerTurn,0);playerWalk.swing=0}else mesh.position.set(0,0,0);
  mesh.rotation.y=-playerTurn;
  poseAstronaut(mesh,{sits:Boolean(ride),walk:playerWalk,full:view.playerFill,dig:digging,armed:toolNow()>0,cubes:cubesOnBack(DATA,S),pop:packPop});
  if(seen>=1)figureHaze(mesh,tiers,glow,G.time,moment,[0,24,0]);
}

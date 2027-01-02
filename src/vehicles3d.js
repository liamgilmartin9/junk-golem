/* Vehicles in 3D: chunky things built from junk. Every upgrade track has its own looks on the look ladder, for its own parts. They face +x, and stand at 0,0,0. */
const ROVER_WHEELS=[[20,24],[-20,24]]; // [ahead, aside] for the front and the back pair
function roverFigure({look},{cargo:bed,power:jets,speed:fast}){
  const emits=[],{colors}=DATA.looks,paint=colors[look.paint].color,trim=colors[look.trim].color;
  const wheel=[10.5,11.5,12.5,13,13.5][fast],fat=[9,10.5,12,12.5,13][fast],six=fast>1,parts=[],bones={body:[0,wheel,0],ornament:[29,wheel+16,0,'body'],flame:[-33,wheel+11,0,'body']},y=up=>wheel+up,part=(...p)=>parts.push(['body',...p]),both=make=>[-1,1].forEach(make);

  // balloon wheels with a cross of scrap on the hub
  const pairs=six?[...ROVER_WHEELS,[0,25]]:ROVER_WHEELS;
  pairs.forEach(([x,z],i)=>both(side=>{
    const bone='wheel'+i+(side<0?'L':'R'),at=[x*(six?1.16:1),wheel,side*z];bones[bone]=at;
    parts.push([bone,tube(wheel*.9,wheel*.9,fat,12),'#3f3b38',at,[FLAT,0,0]],[bone,tube(wheel,wheel,fat*.62,12),'#4a4541',at,[FLAT,0,0]],[bone,tube(wheel*.5,wheel*.5,fat+1.4,8),trim,at,[FLAT,0,0]],[bone,boxShape(wheel*1.5,2.6,fat+2.2),METAL,at],[bone,boxShape(2.6,wheel*1.5,fat+2.2),METAL,at]);
    for(let k=0;k<3;k++)part(tube(3.4,3.4,1.5,8),METAL,[at[0],y(3.5+k*3),side*(z-fat*.5-3.5)],[side*.18,0,0]); // the springs
  }));

  // the frame, the hood with two lamps, and a seat from an old couch
  part(boxShape(56,4,26),DARK_METAL,[0,y(3),0]);both(side=>part(boxShape(50,5,5),trim,[0,y(5),side*15]));
  part(boxShape(21,10,27),paint,[21,y(11),0],[0,0,-.1]);part(boxShape(3,8,29),trim,[32,y(9),0]);part(boxShape(2,2,20),DARK_METAL,[33.8,y(9),0]);
  both(side=>{part(tube(4,4,4,10),METAL,[33,y(13.5),side*9],[0,0,FLAT]);part(tube(3.1,3.1,1,10),glowing('#fff0c4',1.7),[35.2,y(13.5),side*9],[0,0,FLAT])});
  part(boxShape(12,4,22),'#7d4f63',[1,y(8),0]);part(boxShape(4,15,22),'#7d4f63',[-6,y(15),0],[0,0,.16]);both(side=>part(boxShape(13,6,3.4),'#6b4636',[1,y(11),side*12]));
  part(tube(.9,.9,11,6),METAL,[12.5,y(14),0],[0,0,.75]);part(ring(4.6,.95,12,5),DARK_METAL,[9,y(18),0],[0,FLAT,0]);
  // a cage of bent pipes, open at the top so you see who drives
  both(side=>{part(tube(1.5,1.5,24,6),trim,[-9,y(18),side*14.5]);part(tube(1.5,1.5,15,6),trim,[-16,y(23),side*14.5],[0,0,-.95])});part(tube(1.5,1.5,31,6),trim,[-9,y(30),0],[FLAT,0,0]);

  // the cargo bed: higher sides, then a rack, then drums on the sides
  const high=[6,10,14,16,18][bed],deep=[20,22,24,25,26][bed],x=-12-deep/2;
  part(boxShape(deep,2,28),DARK_METAL,[x,y(7),0]);both(side=>part(boxShape(deep,high,2),paint,[x,y(7+high/2),side*14]));part(boxShape(2,high,30),paint,[x-deep/2,y(7+high/2),0]);
  if(bed)part(boxShape(3,3,32),trim,[x-deep/2,y(8+high),0]);
  if(bed>1)both(side=>{part(boxShape(deep+2,2.4,2.4),trim,[x,y(9+high),side*14.5]);part(boxShape(2.4,high+4,2.6),trim,[x,y(8+high/2),side*15])});
  if(bed>2)both(side=>{part(tube(4.6,4.6,17,9),trim,[x,y(9),side*19.5],[0,0,FLAT]);for(const by of[-5,5])part(tube(5,5,1.6,9),METAL,[x+by,y(9),side*19.5],[0,0,FLAT])});

  // the engine hangs under the back, and grows; the boost adds exhaust pipes
  const end=x-deep/2,many=[1,2,2,4,4][jets],fatPipe=[1.7,2.1,3,3.1,3.2][jets];
  part(boxShape(7+fast*1.4,8,16+fast*2),METAL,[end-1,y(0),0]);for(let i=0;i<=fast;i++)part(boxShape(8+fast*1.4,1.2,18+fast*2),DARK_METAL,[end-1,y(-2.5+i*2.2),0]);
  for(let i=0;i<many;i++){
    const side=many===1?1:i%2?1:-1,up=i>1?8:0,z=side*(many===1?10:16.5);
    part(tube(fatPipe,fatPipe,15,8),METAL,[end-5,y(6+up),z],[0,0,FLAT-.25]);part(tube(fatPipe*1.45,fatPipe,4,8),jets>1?PIPE_END:DARK_METAL,[end-13,y(8+up),z],[0,0,FLAT-.25]);
    parts.push(['flame',new THREE.ConeGeometry(fatPipe*1.3,15,7),glowing('#ffb04f',1.9),[end-22,y(10+up),z],[0,0,FLAT-.25]],['flame',new THREE.ConeGeometry(fatPipe*.7,8,6),glowing('#fff0c4',1.9),[end-19,y(9.4+up),z],[0,0,FLAT-.25]]);
  }
  roverLook({bed,fast,jets},(bone,of)=>wears(parts,bone,of),emits,{bones,deep,end,fat,fatPipe,high,paint,pairs,trim,wheel,wide:six?1.16:1,x,y});
  bones.flame=[end-15,y(8),0,'body'];

  // the decal is on the hood and on the back
  const hood=(shape,z=0,turn=0)=>parts.push(['body',shape,trim,[21,y(16.4),z],[0,turn,-.1]]),back=(shape,z=0)=>parts.push(['body',shape,trim,[end-1.3,y(7+high/2),z],[0,-FLAT,0]]);
  if(look.decal==='stripe'){for(const z of[-4,4])hood(boxShape(21.4,.6,3.6),z);for(const z of[-4,4])back(boxShape(3.6,high,.6),z)}
  if(look.decal==='star'||look.decal==='bolt'){const flat=(size,lay)=>{const shape=decalShape(look.decal,size);return lay?shape.rotateX(-FLAT).rotateY(-FLAT):shape};hood(flat(8,true));back(flat(Math.max(4,high*.48)))}

  // on the hood
  const on=(...p)=>parts.push(['ornament',...p]),o=(up,ahead=0,z=0)=>[27+ahead,y(15)+up,z];bones.ornament=[27,y(15),0,'body'];
  if(look.ornament==='golem'){on(tube(1.1,1.1,5,6),METAL,o(2.5));on(boxShape(9,8.5,10),colors.straw.color,o(9));on(boxShape(9.6,2,10.6),colors.slate.color,o(13));both(side=>{on(ball(8,6),DARK_METAL,o(9.6,4.2,side*2.5),[0,0,0],[1,2.2,2.2]);on(ball(8,6),glowing('#fff0c4',1.8),o(9.6,4.7,side*2.5),[0,0,0],[1,1.6,1.6])});on(tube(.4,.4,5,5),METAL,o(16.4))}
  if(look.ornament==='cone'){on(boxShape(10,1.4,10),colors.clay.color,o(.7));on(tube(.9,4,14,9),colors.clay.color,o(8));on(tube(2,2.9,3.6,9),colors.bone.color,o(7.6))}
  if(look.ornament==='flag'){on(tube(.6,.6,24,5),METAL,o(12));on(boxShape(12,7.5,.8),trim,o(20,-6));on(boxShape(12.2,2,1),paint,o(20,-6))}
  return{bones,emits,parts};
}
/* What each look of each track adds. end: the back of the bed, x: its middle. The seat, the golem in the bed and the hood stay free. */
function roverLook({bed,fast,jets},on,emits,{bones,deep,end,fat,fatPipe,high,paint,pairs,trim,wheel,wide,x,y}){
  const sides=make=>[-1,1].forEach(make),hubs=make=>pairs.forEach(([ahead,aside],i)=>sides(s=>make(on('wheel'+i+(s<0?'L':'R'),'rover.speed'),[ahead*wide,wheel,s*aside],s,i)));
  { // Engine: the wheels, the mudguards, and the engine under the back
    const {bar,put}=on('body','rover.speed'),low=[end-1,y(0),0],mudguard=(color,traits)=>pairs.forEach(([ahead,aside])=>sides(s=>{for(const a of[-.7,0,.7])put(boxShape(wheel*.82,1.6,fat+3),color(s,ahead),[ahead*wide+Math.sin(a)*(wheel+3),wheel+Math.cos(a)*(wheel+3.4),s*aside],[0,0,-a],[1,1,1],traits)}));
    [()=>{ // Scrap: wheels that don't match, with rope and tape
      hubs(({put:add},at,s,i)=>{if((i+(s>0?1:0))%2)add(boxShape(5,wheel*2.06,fat*.5),TAPE,at,[0,0,.7]);else add(tube(wheel*.62,wheel*.62,fat+1,6),RUST[1],at,[FLAT,0,0])});put(boxShape(9,3,13),RUST[0],[end-2,y(4.6),3],[0,.15,.1]);emits.push({of:'rover.speed',bone:'body',sparks:[low]});
    },()=>{ // Salvaged: steel bumpers in front, and mudguards over every wheel
      mudguard((s,a)=>s*a>0?BRASS:STEEL[0]);bar([38,y(4),-17],[38,y(4),17],STEEL[0],3.4,3.4,8);sides(s=>bar([30,y(3),s*11],[38,y(4),s*11],STEEL[1],3,3,6));put(boxShape(11,3,14),BRASS,[end-2,y(4.8),0]);
    },()=>{ // Refined: closed hubs, clean mudguards with side lamps, and a snorkel
      hubs(({put:add},at,s)=>{add(tube(wheel*.66,wheel*.66,fat+2.6,14),CREAM,at,[FLAT,0,0]);add(tube(wheel*.3,wheel*.3,fat+4,8),BRASS,at,[FLAT,0,0])});mudguard(()=>CREAM);sides(s=>put(ball(7,5),CREAM,[40,y(6),s*13],[0,0,0],[1.6,2.4,2.4],{glow:1}));bar([38,y(4),-16],[38,y(4),16],STEEL[1],4,4,8);
      bar([24,y(12),-15],[14,y(36),-16],STEEL[0],3.6,3.6,8);put(boxShape(6,5,5),BRASS,[15,y(37),-16]);put(boxShape(12,4,16),STEEL[0],[end-2,y(5),0]);emits.push({of:'rover.speed',bone:'body',steam:[[end-4,y(7),0]]});
    },()=>{ // Advanced: rims of light and polished springs, and fans on the sides of the engine
      hubs(({put:add},at,s)=>{add(ring(wheel*.68,1.1,18,4),CREAM,[at[0],wheel,at[2]+s*(fat*.5+.6)],[0,0,0],[1,1,1],{glow:1});add(tube(wheel*.4,wheel*.3,fat+4,6),CHROME,at,[FLAT,0,0],[1,1,1],{shine:.9})});pairs.forEach(([ahead,aside])=>sides(s=>{const at=[ahead*wide-4,wheel*2+5,s*(aside+1)],c=s>0&&ahead>0?RUST[1]:STEEL[1];put(boxShape(20,2,fat),c,[ahead*wide,wheel*2+1,s*aside],[0,0,-.18]);put(boxShape(17,10,1.8),c,at,[0,0,-.5]);put(boxShape(17,1.6,2.4),CREAM,[at[0]+2.6,at[1]+5,at[2]],[0,0,-.5],[1,1,1],{glow:1})}));
      pairs.forEach(([ahead,aside])=>sides(s=>bar([ahead*wide,wheel+2,s*(aside-fat*.5-3)],[ahead*wide*.8,y(13),s*11],CHROME,3,3,8,{shine:.9})));bar([40,y(3),-18],[40,y(3),18],CREAM,2.4,2.4,8,{glow:1});bar([38,y(5.6),-17],[38,y(5.6),17],STEEL[1],4,4,8);
      sides(s=>{const hub=[end+2,y(1),s*13];put(ring(6,1.4,14,5),STEEL[0],hub);for(const a of[0,1,2])put(boxShape(11,2,1),CHROME,hub,[0,0,a*Math.PI/3],[1,1,1],{move:'wheel',shine:.8})});
    },()=>{ // Legendary: rings that float beside the wheels, and a glowing core in the engine. One wheel still has its old hub
      hubs(({put:add},at,s,i)=>{const far=at[2]+s*(fat*.5+3.4);add(ring(wheel*.8,1.1,20,5),CHROME,[at[0],wheel,far],[0,0,0],[1,1,1],{shine:.9});add(ring(wheel*.56,1.2,16,4),CREAM,[at[0],wheel,at[2]+s*(fat*.5+.8)],[0,0,0],[1,1,1],{glow:1});if(i===1&&s>0){add(tube(wheel*.44,wheel*.44,fat+3,6),RUST[1],at,[FLAT,0,0]);add(boxShape(4,wheel*1.4,fat+3.6),TAPE,at,[0,0,.5])}else add(new THREE.IcosahedronGeometry(wheel*.34,0),CREAM,[at[0],wheel,far],[0,0,0],[1,1,.7],{glow:1})});
      mudguard((s,a)=>s<0&&a<0?RUST[1]:CREAM);sides(s=>{bar([32,y(4),s*9],[44,y(1),s*13],STEEL[1],5,4,6);bar([44,y(1),s*13],[45,y(21),s*18],CHROME,3.4,3.4,6,{shine:.85});put(ball(7,5),CREAM,[45,y(22),s*18],[0,0,0],[2,2,2],{glow:1})});bar([41,y(3),-14],[41,y(3),14],CREAM,2.4,2.4,8,{glow:1});
      const core=[end-3,y(1),0];put(new THREE.IcosahedronGeometry(7,0),CREAM,core,[0,0,0],[1,1,1],{glow:1,move:'turn'});put(ring(11,1.3,18,5),CHROME,core,[0,0,0],[1,1,1],{shine:.9,move:'tumble'});emits.push({of:'rover.speed',bone:'body',halo:[...core,64],motes:[...core,24]});
    }][fast]();
  }
  { // Cargo bed
    const {bar,put}=on('body','rover.cargo'),top=y(7+high);
    [()=>{put(boxShape(deep*.7,high+3,1.4),WOOD,[x+1,y(8+high/2),15.4],[0,0,.09]);put(boxShape(1.4,high+2,11),RUST[0],[x-deep/2-1.2,y(7+high/2),-6],[.1,0,0]);put(boxShape(4,high+1.4,31),TAPE,[x+4,y(7+high/2),0],[0,0,.05])
    },()=>{sides(s=>{for(const by of[-.42,.42])bar([x+by*deep,y(5),s*15.4],[x+by*deep,top+4,s*15.4],STEEL[0],2.6);bar([x-deep*.42,top+4,s*15.4],[x+deep*.42,top+4,s*15.4],s<0?BRASS:RUST[1],2.6)});put(boxShape(deep*.5,4,2.4),BRASS,[x,y(9),15.6])
    },()=>{sides(s=>{put(boxShape(deep*.72,high*.62,5),CREAM,[x,y(8+high*.4),s*18]);put(boxShape(deep*.76,1.8,5.6),BRASS,[x,y(8+high*.74),s*18]);put(ball(7,5),CREAM,[x-deep*.5-1.6,top-3,s*12],[0,0,0],[1.4,2.2,2.2],{glow:1});bar([x-deep/2,top,s*15.5],[x-deep/2,top+15,s*15.5],STEEL[0],2.6,2.6,6)});bar([x-deep/2,top+15,-15.5],[x-deep/2,top+15,15.5],STEEL[0],2.6,2.6,6)
    },()=>{sides(s=>{put(boxShape(deep*.9,1.6,1),CREAM,[x,y(10+high*.4),s*15.6],[0,0,0],[1,1,1],{glow:1});bar([x-deep*.4,top-2,s*16],[x-deep*.4,top+13,s*23],CHROME,3,3,8,{shine:.9});bar([x+deep*.3,top-2,s*16],[x+deep*.3,top+13,s*23],CHROME,3,3,8,{shine:.9});put(boxShape(deep*1.05,2,11),s<0?CREAM:paint,[x,top+15,s*23],[s*.5,0,0]);put(boxShape(deep*1.05,2.2,1.4),CREAM,[x,top+17.6,s*28],[s*.5,0,0],[1,1,1],{glow:1})});put(boxShape(6,2.4,11.6),RUST[1],[x-4,top+15,23],[.5,0,0])
    },()=>{ // four claws that hold the load with light, and crates that float beside it
      sides(s=>{for(const by of[-1,1]){const foot=[x+by*deep*.44,top-4,s*16],knee=[x+by*deep*.6,top+13,s*26],tip=[x+by*deep*.4,top+29,s*19];bar(foot,knee,s>0&&by<0?RUST[1]:CREAM,5,4.4,6);bar(knee,tip,CHROME,3.6,3.2,6,{shine:.85});put(ball(8,6),STEEL[1],knee,[0,0,0],[3.4,3.4,3.4]);put(ball(7,5),CREAM,tip,[0,0,0],[2.2,2.2,2.2],{glow:1})}
        bar([x-deep*.4,top+29,s*19],[x+deep*.4,top+29,s*19],CREAM,1,1,6,{glow:1});const crate=[x,top+6,s*27];put(boxShape(8,8,8),s<0?GOLD:WOOD,crate,[0,.4,0],[1,1,1],{shine:s<0?.5:0,move:'hover'});put(boxShape(deep*.9,1.6,1),CREAM,[x,y(9),s*15.6],[0,0,0],[1,1,1],{glow:1})});
      put(boxShape(4,high+1,31.4),TAPE,[x+5,y(7+high/2),0]);emits.push({of:'rover.cargo',bone:'body',halo:[x,top+20,0,92],motes:[x,top+14,0,30]});
    }][bed]();
  }
  { // Boost: the pipes at the back
    const {bar,put}=on('body','rover.power'),up=y(8);
    [()=>{put(tube(3,3,4,7),TAPE,[end-6,y(6.6),10],[0,0,FLAT-.3]);bar([end-9,y(2),10],[end-4,y(-2),10],RUST[1],2)
    },()=>{sides(s=>{put(tube(3.4,3.4,2.4,8),s<0?BRASS:RUST[1],[end-7,y(6.8),s*16.5],[0,0,FLAT-.25]);bar([end-6,y(5),s*16.5],[end+1,y(3),s*12],STEEL[1],2.4,2.4,6)});put(boxShape(5,6,18),STEEL[0],[end-3,y(11),0])
    },()=>{sides(s=>{bar([end-7,y(7),s*16.5],[end-7,y(30),s*16.5],STEEL[0],5.4,5.4,8);put(tube(5,3.4,5,8),BRASS,[end-7,y(32),s*16.5])});put(tube(6,6,20,10),CREAM,[end-5,y(13),0],[FLAT,0,0]);for(const z of[-6,6])put(tube(6.5,6.5,2,10),BRASS,[end-5,y(13),z],[FLAT,0,0]);emits.push({of:'rover.power',bone:'body',steam:[-1,1].map(s=>[end-7,y(36),s*16.5])});
    },()=>{sides(s=>{for(const more of[0,8])put(tube(fatPipe*1.25,fatPipe*1.25,2.2,10),CREAM,[end-9,y(7+more),s*16.5],[0,0,FLAT-.25],[1,1,1],{glow:1});put(boxShape(20,13,2),s<0?paint:CREAM,[end-7,y(25),s*19],[s*.25,0,.5]);put(boxShape(20,1.8,2.4),CREAM,[end-10.4,y(31),s*20.6],[s*.25,0,.5],[1,1,1],{glow:1})});put(tube(8,6.4,12,12),CHROME,[end-8,y(11),0],[0,0,FLAT],[1,1,1],{shine:.85});put(tube(6.4,6.4,1,12),CREAM,[end-14.4,y(11),0],[0,0,FLAT],[1,1,1],{glow:1})
    },()=>{ // one big turbine with a fan that turns in front of its light, and two wide fins
      const hub=[end-19.6,up+5,0];put(tube(12,8.4,17,16),CREAM,[end-9.4,up+5,0],[0,0,FLAT]);put(ring(12,1.8,18,5),CHROME,hub,[0,FLAT,0],[1,1,1],{shine:.9});put(tube(10.6,10.6,1,16),CREAM,[end-18.2,up+5,0],[0,0,FLAT],[1,1,1],{glow:1});for(const a of[0,1,2])put(boxShape(1.4,20,4),STEEL[1],hub,[a*Math.PI/3,.3,0],[1,1,1],{move:'tumble',pivot:hub});put(tube(2.6,2.6,4,8),RUST[1],hub,[0,0,FLAT]);
      sides(s=>{bar([end-4,up+6,s*9],[end-12,up+25,s*25],s>0?RUST[1]:paint,13,2.4);bar([end-12,up+25,s*25],[end-20,up+37,s*26],CHROME,8,2.2,0,{shine:.85});put(ball(7,5),CREAM,[end-20,up+38,s*26],[0,0,0],[2,2,2],{glow:1})});put(boxShape(3,4,25),TAPE,[end-9,up+14.6,0],[0,0,.1]);emits.push({of:'rover.power',bone:'body',halo:[...hub,70]});
    }][jets]();
  }
}
/* the looks of a vehicle's tracks, as they show now */
const vehicleTiers=id=>Object.fromEntries(Object.keys(KINDS[id].tracks).map(track=>{const item=trackItem(id,track);return[track,item in looksNow?looksNow[item].tier:lookGoal(item)]}));
const PIPE_END='#b9a98f'; // gold is only for cubes
/* a star or a bolt of lightning, this big, standing up and seen from +z */
function decalShape(kind,size){
  const points=kind==='star'?Array.from({length:10},(_,i)=>[Math.sin(i*Math.PI/5)*(i%2?.42:1),Math.cos(i*Math.PI/5)*(i%2?.42:1)]):[[.15,1],[-.6,-.1],[-.08,-.1],[-.25,-1],[.6,.2],[.08,.2],[.45,1]];
  return new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x*size,y*size))),{depth:.7,bevelEnabled:false});
}
const VEHICLE_FIGURES={rover:roverFigure};
/* where the player and the golem sit */
const SEATS={rover:{player:[1,4,0],golem:[-23,20,0]}};

/* wobble: the soft springs. They are only for show; to the rules a vehicle is a circle that never leaves the ground. */
const wobbles={};
const newWobble=()=>({up:0,upSpeed:0,lean:0,leanSpeed:0,tip:0,tipSpeed:0,far:0,was:null,turn:0,speed:0,drop:0,dropSpeed:0});
const wobbleOf=id=>wobbles[id]??=newWobble();
/* it lands from above, with a bounce */
function dropIn(id){Object.assign(wobbleOf(id),{drop:feel.calm?0:150,dropSpeed:0,was:null})}
function springTo(w,name,goal,stiff,damp,dt){const speed=name+'Speed';for(let left=dt;left>0;left-=1/120){const step=Math.min(left,1/120);w[speed]+=(stiff*(goal-w[name])-damp*w[speed])*step;w[name]+=w[speed]*step}}
function wobble(id,place,turn,dt){
  const w=wobbleOf(id),moved=w.was?apart(w.was,place.at):0,going=moved<120&&dt?moved/dt:0,hard=Math.max(dt,1/240),push=(going-w.speed)/hard,turning=Math.atan2(Math.sin(turn-w.turn),Math.cos(turn-w.turn))/hard,share=Math.min(1,going/600);
  w.was=place.at;w.turn=turn;w.speed+=(going-w.speed)*(1-Math.exp(-dt*14));if(moved<120)w.far+=moved;
  const calm=feel.calm,rough=calm?0:share*(Math.sin(w.far/41)*2.2+Math.sin(w.far/17)*1.1),limit=(n,most)=>Math.max(-most,Math.min(most,n));
  springTo(w,'up',Math.min(13,bumpUnder(place.at)*.34)+rough,calm?200:150,calm?28:9,dt);
  springTo(w,'lean',calm?0:limit(turning*going/5200,.2)+share*Math.sin(w.far/53)*.025,120,8,dt);
  springTo(w,'tip',calm?0:limit(push/9000,.13)+share*Math.sin(w.far/33)*.022,110,7.5,dt);
  if(w.drop||w.dropSpeed){w.dropSpeed-=900*dt;w.drop+=w.dropSpeed*dt;if(w.drop<=0){w.drop=0;w.upSpeed+=w.dropSpeed*.25;if(w.dropSpeed<-120){w.dropSpeed*=-.34;nudge(FEEL.shake.crunch)}else w.dropSpeed=0}}
  return w;
}
function poseVehicle(mesh,w,time,flame=0){
  const b=mesh.bones,radius=mesh.rest.body[1];
  for(const name in b)if(name.startsWith('wheel'))b[name].rotation.z=-w.far/radius;
  liftBone(mesh,'body',Math.max(-5,w.up*.55));b.body.rotation.set(w.lean,0,w.tip);
  b.ornament.rotation.set(-w.leanSpeed*.05-w.lean,0,-w.tipSpeed*.07+(feel.calm?0:Math.sin(time*9)*.02*Math.min(1,w.speed/200)));
  b.flame.scale.setScalar(Math.max(.001,flame*(feel.calm?1:.85+.25*Math.sin(time*47))));
}

/* Each vehicle is one mesh. The player and the golem are drawn in their seats from `view.ride`. */
function makeVehicles(copies){
  view.vehicles={};view.ride=null;
  view.glints=copies(glintShape(),Object.keys(DATA.vehicles.parts).length,new THREE.MeshBasicMaterial({color:'#fff6df',transparent:true,opacity:.95,depthWrite:false,side:THREE.DoubleSide,fog:false}));view.glints.count=0;
}
const seatAt=new THREE.Vector3(),seatTurn=new THREE.Matrix4(),vehicleMatrix=new THREE.Matrix4();let flameNow=0;
function drawVehicles(dt){
  const {vehicles:owned,driving}=G.save;view.ride=null;
  for(const id in view.vehicles)if(!owned[id]){view.vehicles[id].geometry.dispose();view.scene.remove(view.vehicles[id]);delete view.vehicles[id]}
  flameNow+=((G.drive.boosting?1:0)-flameNow)*(1-Math.exp(-dt*12));
  for(const id in owned){
    const mesh=view.vehicles[id]??=makeVehicle(id,owned[id]),mine=driving===id,place=mine?G.player:G.parked[id],gone=mine?0:apart(place.at,G.player.at),turn=mine?playerTurn:place.a,w=wobble(id,place,turn,dt);
    const items=Object.keys(KINDS[id].tracks).map(track=>trackItem(id,track)),seen=mine?!firstPerson():gone<LOOKS_LADDER.tierUp.within&&inPicture(place.at);for(const item of items)keepLook(item,dt,seen);
    const tiers=vehicleTiers(id),building=items.find(item=>looksNow[item].age!==null)??null,text=Object.values(owned[id].look).join()+Object.values(tiers).join();
    if(mesh.shows!==text||building&&mesh.building!==building){dressFigure(mesh,VEHICLE_FIGURES[id](owned[id],tiers),building);Object.assign(mesh,{building,shows:text})}
    mesh.visible=mine||gone<VIEW.fogEndsAt*1.5;if(!mesh.visible)continue;
    mesh.matrix.copy(onGround(place,w.drop+Math.max(0,w.up)*.45,-turn));mesh.matrixWorldNeedsUpdate=true;
    poseVehicle(mesh,w,G.time,mine?flameNow:0);
    const glow=glowOfPlayer(),moment=building&&looksNow[building];paintFigure(mesh,dt,{glow,look:moment,tier:Math.max(...Object.values(tiers)),time:G.time,up:place.at});if(gone<LOOKS_LADDER.particles.within)figureHaze(mesh,Object.fromEntries(items.map(item=>[item,looksNow[item].tier])),glow,G.time,moment,[0,24,0]);
    if(mine)view.ride={id,w,low:mesh.rest.body[1]+w.drop+Math.max(0,w.up)*.45+Math.max(-5,w.up*.55)};
  }
  engineSound(driving?Math.min(1.6,G.drive.speed/topSpeed(DATA,G.save,driving)):-1);
}
function makeVehicle(id,vehicle){const mesh=makeFigure(view.scene,VEHICLE_FIGURES[id](vehicle,vehicleTiers(id)));mesh.matrixAutoUpdate=false;mesh.shows=null;return mesh}
/* A seat as it moves with the springs: where it is in `here`, when the vehicle faces `turn`. */
function seatSpot(who,turn){
  const {id,low,w}=view.ride,[x,y,z]=SEATS[id][who];
  seatAt.set(x,y,z).applyMatrix4(seatTurn.makeRotationFromEuler(flyLean.set(w.lean,0,w.tip)));seatAt.y+=low;
  return seatAt.applyAxisAngle(UP_AXIS,-turn);
}

/* the view gets a little wider with speed */
let widened=0;
function widenView(dt){
  const {driving}=G.save,{smoothing,widenDegrees}=VEHICLES.camera,goal=driving&&!feel.calm?widenDegrees*Math.min(1,G.drive.speed/(1.5*topSpeed(DATA,G.save,driving))):0;
  widened+=(goal-widened)*(1-Math.exp(-dt*smoothing));if(widened<.01&&!goal)widened=0;
  const fov=Math.min(108,view.fov+widened);if(Math.abs(fov-view.camera.fov)>.02||!widened&&view.camera.fov!==view.fov){view.camera.fov=fov;view.camera.updateProjectionMatrix()}
}

/* A glint: a four-pointed star over the pile that hides something. Life samples can use it too. */
function glintShape(){
  const star=turn=>{const s=new THREE.Shape(Array.from({length:8},(_,i)=>new THREE.Vector2(Math.sin(i*Math.PI/4)*(i%2?.17:1),Math.cos(i*Math.PI/4)*(i%2?.17:1))));return new THREE.ShapeGeometry(s).rotateY(turn)};
  return join([[star(0),'#ffffff'],[star(Math.PI/3),'#ffffff'],[star(-Math.PI/3),'#ffffff']]);
}
function drawGlints(){
  const mesh=view.glints;mesh.count=0;
  for(const {patch,region} of glintSpots(DATA,G)){
    const {at,pieces}=G.patches[patch],far=apart(at,G.player.at);if(far>FEEL.glow.within*1.6||!regionOpen(DATA,G.save,region))continue;
    const i=pieces.find(k=>G.junk[k].alive),j=G.junk[i];if(!j)continue;
    const beat=feel.calm?1:.72+.5*Math.max(0,Math.sin(G.time*2.6+patch))**6+.08*Math.sin(G.time*9);
    mesh.setMatrixAt(mesh.count++,onGround(frameAt(j.at),VIEW.junkHeight[j.type]+16+far*.012,feel.calm?0:G.time*.9,(13+far*.022)*beat));
  }
  mesh.visible=mesh.count>0;if(mesh.count)mesh.instanceMatrix.needsUpdate=true;
}

/* the Garage: a tin shed with a dark door, and a mat in front of it. It is part of the shape of the base, so it costs nothing extra to draw. */
const GARAGE_FACES=Math.atan2(-VEHICLES.garage.shed.y,-VEHICLES.garage.shed.x);
const garageShape=()=>{const shape=join([
  [boxShape(58,54,76),'#6f8580',[0,27,0]],[boxShape(36,5,84),'#4f6173',[15,61,0],[0,0,-.3]],[boxShape(36,5,84),'#5a6d7f',[-16,61,0],[0,0,.3]],
  [boxShape(2,42,48),'#2b2733',[29,21,0]],[boxShape(3,5,54),'#b5694a',[30,44,0]],...[-26,26].map(z=>[boxShape(4,46,5),'#b5694a',[30,23,z]]),
  ...[0,1,2].map(i=>[boxShape(2.6,3,48),'#5c7086',[29.6,40-i*5,0]]),[boxShape(2,16,62),'#4a4038',[30,58,0]],
  ...[0,1,2].map(i=>[ring(11,5.5,10,5),i%2?'#4a4541':'#3f3b38',[10,6+i*9,-52],[FLAT,0,0]]),[tube(9,9,26,10),'#b5694a',[14,13,52]],[tube(9.5,9.5,2,10),'#8f9592',[14,19,52]],[tube(3,4,30,7),'#8f9592',[-18,76,22]],[tube(5,5,4,7),'#55595a',[-18,92,22]],
]);return shape.rotateY(-GARAGE_FACES)};
const garageMat=()=>join([[tube(40,42,1.6,24),'#8d7460',[0,.8,0]],[tube(34,34,1,24),'#5f5a52',[0,1.6,0]],...[-1,1].map(s=>[boxShape(50,.8,4),'#cfae7e',[0,2.2,s*13],[0,-GARAGE_FACES,0]])]);

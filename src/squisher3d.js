/* The SQUISH pads on the look ladder: the big squisher at the base, and a smaller one in each region. Sell value sets the look of them all.
   Every look has its own shape, and keeps a few odd parts, because it is still built from junk. The deck, the roof and the press are always equally high, so the camera and the signs fit every one. */
const SQUISHER={roof:122,press:90,slam:20};
const RUST=['#8e5638','#a0683f','#774a33'],STEEL=['#6d716d','#5f6360','#4b4f4d'],BRASS='#c9a24a',CREAM='#d9cdb2',TAPE='#ddd2b4',CHROME='#d3d5d2',TIRE='#4a4541',WOOD='#8a6a4a';
/* for each look: (size) => {pieces, emit}. size: {r: of the deck, post: from the middle to a corner, k: how big the things on the roof are} */
const CORNERS=[[-1,-1],[1,-1],[-1,1],[1,1]];
const SQUISHERS=[
  // Scrap: crooked posts that don't match, tape, a press on a chain, and a big crank that turns in jerks
  ({k,post,r})=>{
    const {roof,press}=SQUISHER,up=(x,y,z)=>[x*k,roof+y*k,z*k],p=[],wheel={move:'wheel',pivot:up(0,34,post/k+16)};
    p.push([tube(r,r+4,2.4,9),RUST[0],[0,1.2,0],[0,.2,0],[1,1,1],{stays:true}],[tube(r-9,r-9,2,9),'#6d6a62',[0,2.2,0],[0,.5,0],[1,1,1],{stays:true}]);
    for(const [x,z,turn,color] of[[.35,.2,.3,WOOD],[-.3,-.35,-.5,'#7f6a52'],[-.1,.5,1.3,RUST[1]]])p.push([boxShape(r*.75,1.4,r*.24),color,[x*r,3.4,z*r],[0,turn,0]]);
    [[7,WOOD,5,-4],[9,STEEL[0],-6,2],[6,RUST[1],3,6],[10,RUST[2],-3,-7]].forEach(([thick,color,dx,dz],i)=>{
      const [x,z]=CORNERS[i],foot=[x*post+dx,0,z*post+dz],top=[x*post-dx,roof,z*post-dz];
      p.push(barFrom(foot,top,color,thick,thick+2,i%2?7:0));
      const at=barFrom(foot,top,TAPE),h=.3+i*.14;p.push([boxShape(thick+4,7,thick+5),TAPE,foot.map((f,j)=>f+(top[j]-f)*h),at[3]]);
    });
    p.push([boxShape(post*2+22,8,13),WOOD,[0,roof,-post],[0,.04,.05]],[boxShape(post*2+14,9,12),RUST[1],[0,roof+1,post],[0,-.05,-.04]],[boxShape(11,8,post*2+18),RUST[2],[-post,roof+6,0],[.05,0,0]],[boxShape(11,8,post*2+12),WOOD,[post,roof+5,0],[-.05,0,0]]);
    p.push([boxShape(post*1.25,3,post*2.1),RUST[0],[-post*.42,roof+13,0],[.05,.1,.16]],[boxShape(post*.8,3,post*1.5),'#7f8a86',[post*.5,roof+10,6],[-.1,-.2,-.08]]);
    // the press: a rusty crate on a chain
    for(let i=0;i<4;i++)p.push([boxShape(5,8,2.6),STEEL[2],[0,roof-4-i*7,0],[0,i*FLAT,0],[1,1,1],{move:'press'}]);
    p.push([boxShape(50,13,46),RUST[1],[0,press,0],[.04,.1,-.05],[1,1,1],{move:'press'}],[boxShape(53,4,12),TAPE,[1,press-3,5],[.04,.1,-.05],[1,1,1],{move:'press'}]);
    // the crank
    p.push([ring(25*k,3.4*k,9,4),RUST[2],wheel.pivot,[0,0,0],[1,1,1],wheel],[boxShape(48*k,4.5*k,4*k),WOOD,wheel.pivot,[0,0,.4],[1,1,1],wheel],[boxShape(4.5*k,48*k,4*k),STEEL[0],wheel.pivot,[0,0,.5],[1,1,1],wheel]);
    p.push([tube(3.2*k,3.2*k,20*k,6),WOOD,[wheel.pivot[0]+22*k,wheel.pivot[1]+8*k,wheel.pivot[2]+10*k],[FLAT,0,0],[1,1,1],wheel],barFrom([0,wheel.pivot[1],0],wheel.pivot,STEEL[2],7*k,7*k,6),barFrom(up(0,0,post/k-4),up(0,36,post/k-4),RUST[0],9*k));
    // a leaning pole with a tire, to find home by
    p.push(barFrom(up(-post/k,0,0),up(-post/k-24,118,8),WOOD,7*k,9*k,6),[ring(15*k,7*k,9,5),TIRE,up(-post/k-22,104,8),[FLAT+.2,0,.18]],[boxShape(3*k,13*k,30*k),TAPE,up(-post/k-14,68,22),[.25,0,.18]]);
    return{pieces:p,emit:{sparks:[up(6,34,post/k+8),[post,roof+6,-post]]}};
  },
  // Salvaged: straight posts with braces, fresh paint, and two wheels with a belt
  ({k,post,r})=>{
    const {roof,press}=SQUISHER,up=(x,y,z)=>[x*k,roof+y*k,z*k],p=[],side=post/k+5,big={move:'wheel',pivot:up(-16,54,side)},small={move:'wheel',pivot:up(50,24,side)};
    p.push([tube(r,r+4,2.4,20),BRASS,[0,1.2,0],[0,0,0],[1,1,1],{stays:true}],[tube(r-7,r-7,2,20),'#7c7a70',[0,2.2,0],[0,0,0],[1,1,1],{stays:true}],[boxShape(r*.6,1.2,r*.34),RUST[1],[r*.3,3.3,r*.25],[0,.4,0]]);
    CORNERS.forEach(([x,z],i)=>{
      p.push([boxShape(9,roof,9),STEEL[1],[x*post,roof/2,z*post]],[boxShape(12,10,12),STEEL[2],[x*post,5,z*post]],barFrom([x*post,roof-30,z*post],[x*(post-26),roof-4,z*post],BRASS,5),barFrom([x*post,roof-30,z*post],[x*post,roof-4,z*(post-26)],BRASS,5));
      p.push([boxShape(11,16,11),[RUST[0],CREAM,BRASS,RUST[1]][i],[x*post,34+i*13,z*post]]);
    });
    p.push([boxShape(post*2+16,9,post*2+16),STEEL[0],[0,roof,0]],[boxShape(post*2+20,4,post*2+20),BRASS,[0,roof+5,0]],[boxShape(post*.7,3,post*.9),RUST[0],[post*.45,roof+8,-post*.4],[0,.2,0]]);
    p.push([tube(8,8,30),STEEL[2],[0,press+18,0],[0,0,0],[1,1,1],{move:'press'}],[boxShape(56,12,56),'#8a8478',[0,press,0],[0,0,0],[1,1,1],{move:'press'}],[boxShape(58,4,58),BRASS,[0,press-4,0],[0,0,0],[1,1,1],{move:'press'}]);
    // the engine, with a belt from its small wheel to the big one
    p.push([boxShape(40*k,24*k,34*k),CREAM,up(30,19,side-26)],[boxShape(42*k,5*k,36*k),BRASS,up(30,31,side-26)],[tube(5*k,5*k,24*k,7),STEEL[2],up(40,44,side-34)],barFrom(up(-44,4,side-13),up(-16,56,side-13),STEEL[1],8*k),barFrom(up(12,4,side-13),up(-16,56,side-13),STEEL[1],8*k));
    p.push([ring(44*k,5.5*k,16,5),BRASS,big.pivot,[0,0,0],[1,1,1],big],[tube(7*k,7*k,9*k,8),STEEL[2],big.pivot,[FLAT,0,0],[1,1,1],big]);for(const a of[0,1,2])p.push([boxShape(84*k,5*k,4*k),CREAM,big.pivot,[0,0,a*Math.PI/3],[1,1,1],big]);
    p.push([tube(11*k,11*k,8*k,10),CREAM,small.pivot,[FLAT,0,0],[1,1,1],small],[boxShape(5*k,18*k,9*k),RUST[0],small.pivot,[0,0,0],[1,1,1],small],barFrom(up(-2,98,side),up(53,37,side),TIRE,3*k,6*k),barFrom(up(-14,8,side),up(49,12,side),TIRE,3*k,6*k));
    p.push(barFrom(up(-post/k,0,0),up(-post/k,172,0),STEEL[1],7*k,11*k,8),[boxShape(5*k,5*k,58*k),STEEL[1],up(-post/k,146,0)],...[-1,1].map(s=>[boxShape(3*k,20*k,18*k),s<0?CREAM:RUST[1],up(-post/k,133,s*19),[0,0,s*.1]]),[boxShape(28*k,28*k,28*k),BRASS,up(-post/k,184,0),[0,.3,0]],[boxShape(30*k,6*k,30*k),TAPE,up(-post/k,186,0),[0,.3,0]]);
    return{pieces:p,emit:{}};
  },
  // Refined: closed panels, a hood with a boiler, pipes, small lamps and two chimneys with light steam
  ({k,post,r})=>{
    const {roof,press}=SQUISHER,up=(x,y,z)=>[x*k,roof+y*k,z*k],p=[];
    p.push([tube(r,r+4,2.4,28),BRASS,[0,1.2,0],[0,0,0],[1,1,1],{stays:true}],[tube(r-7,r-7,2,28),'#77766e',[0,2.2,0],[0,0,0],[1,1,1],{stays:true}],[tube(r-20,r-20,2,28),'#8a887e',[0,2.8,0]]);
    CORNERS.forEach(([x,z],i)=>{
      p.push([tube(8,12,roof,4),CREAM,[x*post,roof/2,z*post],[0,Math.PI/4,0]],[tube(14,16,12,4),STEEL[1],[x*post,6,z*post],[0,Math.PI/4,0]],[boxShape(14,7,14),BRASS,[x*post,roof-22,z*post]]);
      p.push([ball(8,6),CREAM,[x*(post-9),roof-12,z*(post-9)],[0,0,0],[4.5,4.5,4.5],{glow:1}]);
      // a pipe up each corner and into the hood
      p.push(barFrom([x*(post+11),12,z*post],[x*(post+11),roof+10,z*post],i===2?RUST[1]:STEEL[0],5,5,7),barFrom([x*(post+11),roof+9,z*post],up(x*30,46,z*26),i===2?RUST[1]:STEEL[0],5,5,7));
    });
    p.push([boxShape(post*2+18,12,post*2+18),STEEL[0],[0,roof,0]],[boxShape(post*2+22,4,post*2+22),BRASS,[0,roof+7,0]],[tube(40*k,(post+6)*1.35,34*k,4),CREAM,up(0,26,0),[0,Math.PI/4,0]],[boxShape(28*k,20*k,2),RUST[0],up(0,26,post/k-9),[-.45,0,.06]]);
    p.push([tube(11,11,30,12),CHROME,[0,press+19,0],[0,0,0],[1,1,1],{move:'press',shine:.8}],[boxShape(58,11,58),'#8f8a7e',[0,press,0],[0,0,0],[1,1,1],{move:'press'}],[boxShape(61,4,61),BRASS,[0,press-4,0],[0,0,0],[1,1,1],{move:'press'}]);
    // the boiler, with a gauge, and a fan that turns
    p.push([tube(23*k,23*k,74*k,12),BRASS,up(0,62,0),[FLAT,0,0]],...[-26,0,26].map(z=>[tube(24.4*k,24.4*k,5*k,12),STEEL[1],up(0,62,z),[FLAT,0,0]]),[tube(13*k,13*k,4*k,12),CREAM,up(23,66,13),[0,0,FLAT]]);
    const fan={move:'wheel',pivot:up(0,62,41)};for(const a of[0,1,2])p.push([boxShape(38*k,7*k,2*k),STEEL[2],fan.pivot,[.3,0,a*Math.PI/3],[1,1,1],fan]);
    for(const z of[-24,22])p.push([tube(7*k,9*k,52*k,9),STEEL[0],up(0,104,z)],[tube(11*k,8*k,9*k,9),BRASS,up(0,132,z)]);
    p.push(barFrom(up(-post/k,0,0),up(-post/k,188,0),CREAM,7*k,16*k,8),[tube(13*k,13*k,6*k,10),BRASS,up(-post/k,120,0)],[tube(11*k,15*k,9*k,10),BRASS,up(-post/k,186,0)],[ball(10,8),CREAM,up(-post/k,199,0),[0,0,0],[10*k,12*k,10*k],{glow:1}],[tube(3*k,13*k,8*k,10),STEEL[1],up(-post/k,213,0)]);
    return{pieces:p,emit:{steam:[up(0,138,-24),up(0,138,22)],halo:[...up(-post/k,199,0),44*k]}};
  },
  // Advanced: legs of polished rams that lean out, a round roof with a line of light, and rings that hover over it
  ({k,post,r})=>{
    const {roof,press}=SQUISHER,up=(x,y,z)=>[x*k,roof+y*k,z*k],p=[],middle=up(0,92,0),wide=post*1.5;
    p.push([tube(r,r+4,2.4,32),STEEL[1],[0,1.2,0],[0,0,0],[1,1,1],{stays:true}],[tube(r-4,r-4,2,32),BRASS,[0,2,0],[0,0,0],[1,1,1],{glow:1}],[tube(r-8,r-8,2.4,32),'#6f706b',[0,2.4,0],[0,0,0],[1,1,1],{stays:true}]);
    CORNERS.forEach(([x,z],i)=>{
      const foot=[x*(post+4),0,z*(post+4)],knee=[x*(post+17),66,z*(post+17)],top=[x*(post-3),roof+2,z*(post-3)];
      p.push(barFrom(foot,knee,i===1?RUST[1]:'#76797a',15,11),barFrom(knee,top,CHROME,9,9,10).concat([[1,1,1],{shine:.9}]),[tube(11,11,14,8),BRASS,knee,[FLAT,0,Math.PI/4*x*z]],[boxShape(20,8,20),STEEL[2],[foot[0],4,foot[2]],[0,Math.PI/4,0]]);
      p.push([boxShape(3,34,3),BRASS,[x*(post+20),36,z*(post+20)],[0,Math.PI/4,0],[1,1,1],{glow:1}]);
    });
    p.push([tube(wide*.94,wide*.8,12,20),'#76797a',[0,roof+2,0]],[tube(wide*.97,wide*.97,3.4,20),BRASS,[0,roof+8,0],[0,0,0],[1,1,1],{glow:1}],[tube(wide*.5,wide*.96,20*k,20),CREAM,up(0,19,0)],[boxShape(30*k,3*k,22*k),RUST[0],up(36,24,20),[.25,.5,-.34]],[boxShape(34*k,2*k,7*k),TAPE,up(36,26,20),[.25,.5,-.34]]);
    p.push([tube(13,13,36,14),CHROME,[0,press+20,0],[0,0,0],[1,1,1],{move:'press',shine:.9}],[tube(36,39,12,20),'#76797a',[0,press,0],[0,0,0],[1,1,1],{move:'press'}],[tube(39.5,39.5,3,20),BRASS,[0,press-5,0],[0,0,0],[1,1,1],{move:'press',glow:1}]);
    // a hub, and three rings that float around it
    p.push([tube(13*k,24*k,38*k,10),STEEL[1],up(0,46,0)],[ball(12,8),BRASS,middle,[0,0,0],[15*k,15*k,15*k],{glow:1,move:'turn'}]);
    for(const [size,y,move,thick] of[[52,92,'hover',5.5],[38,118,'back',4.5],[38,66,'back',4.5]]){
      const pivot=up(0,y,0);p.push([ring(size*k,thick*k,20,6),y===92?CHROME:'#a5a69f',pivot,[FLAT,0,0],[1,1,1],{move,pivot,shine:y===92?.9:0}]);
      for(const a of[0,1,2,3])p.push([boxShape(12*k,13*k,12*k),[STEEL[1],CREAM,STEEL[1],RUST[1]][a],[pivot[0]+Math.cos(a*FLAT)*size*k,pivot[1],pivot[2]+Math.sin(a*FLAT)*size*k],[0,-a*FLAT,0],[1,1,1],{move,pivot}]);
    }
    p.push([tube(1.5*k,8*k,74*k,8),'#76797a',up(0,168,0)],[boxShape(4*k,36*k,30*k),CREAM,up(0,152,0)],[ball(8,6),CREAM,up(0,207,0),[0,0,0],[6*k,9*k,6*k],{glow:1}]);
    return{pieces:p,emit:{halo:[...middle,78*k]}};
  },
  // Legendary: four claws around a spinning core, with polished cubes that circle it. An old tire, a cone, tape and the very first crank are still on it
  ({k,post,r})=>{
    const {roof,press}=SQUISHER,up=(x,y,z)=>[x*k,roof+y*k,z*k],p=[],middle=up(0,104,0),out=post/k*1.18;
    p.push([tube(r,r+4,3,36),STEEL[1],[0,1.5,0],[0,0,0],[1,1,1],{stays:true}],[tube(r-3,r-3,2,36),BRASS,[0,2.4,0],[0,0,0],[1,1,1],{glow:1}],[tube(r-7,r-7,2.4,36),'#6b6a66',[0,2.8,0],[0,0,0],[1,1,1],{stays:true}],[tube(r-24,r-24,2,6),BRASS,[0,3.4,0],[0,0,0],[1,1,1],{glow:1}],[tube(r-27,r-27,2.2,6),'#7d7b75',[0,3.6,0]]);
    CORNERS.forEach(([x,z],i)=>{
      const side=i*Math.PI/2,c=x*Math.SQRT1_2,s=z*Math.SQRT1_2,at=(far,y)=>up(c*far,y,s*far),shell=[CREAM,CREAM,RUST[1],CREAM][i];
      p.push([tube(8,15,roof,6),shell,[x*post,roof/2,z*post]],[tube(17,20,12,6),STEEL[1],[x*post,6,z*post]],[tube(10.5,10.5,5,10),CHROME,[x*post,roof*.62,z*post],[0,0,0],[1,1,1],{shine:.9}],[boxShape(3.4,46,3.4),BRASS,[x*(post+10),48,z*(post+10)],[-z*.05,0,x*.05],[1,1,1],{glow:1}]);
      // the claw: out, up, and in over the core
      const way=[at(out*1.35,0),at(out*1.85,46),at(out*1.8,104),at(out*1.3,156),at(out*.5,188)];
      way.slice(1).forEach((to,j)=>p.push(barFrom(way[j],to,j===1?BRASS:j===3?CHROME:shell,(20-j*3.4)*k,(15-j*2)*k,6).concat([[1,1,1],{shine:j===3?.85:0}])));
      way.slice(1,4).forEach((joint,j)=>p.push([ball(8,6),STEEL[1],joint,[0,side,0],[(11-j)*k,(11-j)*k,(11-j)*k]]));
      p.push([ball(8,6),CREAM,at(out*.42,190),[0,0,0],[6*k,6*k,6*k],{glow:1}]);
    });
    p.push([boxShape(post*2+18,12,post*2+18),STEEL[0],[0,roof,0]],[boxShape(post*2+22,3.6,post*2+22),BRASS,[0,roof+7,0],[0,0,0],[1,1,1],{glow:1}],[tube(34*k,(post+4)*1.36,26*k,8),CREAM,up(0,21,0),[0,Math.PI/8,0]],[tube(20*k,32*k,22*k,8),STEEL[1],up(0,44,0)],[tube(24*k,24*k,5*k,12),CHROME,up(0,56,0),[0,0,0],[1,1,1],{shine:.9}]);
    p.push([tube(14,14,36,14),CHROME,[0,press+20,0],[0,0,0],[1,1,1],{move:'press',shine:.9}],[tube(38,42,12,8),'#8f8a7e',[0,press,0],[0,Math.PI/8,0],[1,1,1],{move:'press'}],[tube(42.5,42.5,3,8),BRASS,[0,press-5,0],[0,Math.PI/8,0],[1,1,1],{move:'press',glow:1}]);
    // the core, two rings that tumble around it, and the cubes
    p.push([new THREE.IcosahedronGeometry(23*k,0),BRASS,middle,[0,0,0],[1,1.25,1],{glow:1,move:'turn'}],[ring(38*k,3.6*k,20,5),CHROME,middle,[0,0,0],[1,1,1],{shine:.9,move:'tumble'}],[ring(47*k,3.6*k,22,5),BRASS,middle,[FLAT,0,0],[1,1,1],{move:'hover'}]);
    for(let i=0;i<4;i++){const a=i*FLAT+.4;p.push([boxShape(15*k,15*k,15*k),GOLD,[middle[0]+Math.cos(a)*64*k,middle[1]+(i%2?16:-16)*k,middle[2]+Math.sin(a)*64*k],[0,-a,0],[1,1,1],{shine:.55,move:'hover',pivot:middle}])}
    p.push([boxShape(24*k,24*k,24*k),GOLD,up(0,232,0),[FLAT/2,0,.615],[1,1,1],{shine:.55,move:'hover'}]);
    // what is left of the old days
    const crank={move:'wheel',pivot:up(0,18,post/k+16)};
    p.push([ring(17*k,2.6*k,9,4),RUST[2],crank.pivot,[0,0,0],[1,1,1],crank],[boxShape(33*k,3.4*k,3*k),WOOD,crank.pivot,[0,0,.4],[1,1,1],crank],barFrom([0,crank.pivot[1],post-6],crank.pivot,STEEL[2],6*k,6*k,6));
    p.push([ring(13*k,6*k,10,5),TIRE,up(-out*1.33,62,-out*1.33),[0,Math.PI/4,0]],[tube(1.5*k,8*k,26*k,8),'#b5694a',up(post/k-4,24,-post/k+4),[0,0,-.12]],[tube(4*k,5.6*k,6*k,8),CREAM,up(post/k-4,25,-post/k+4),[0,0,-.12]],[boxShape(19,8,19),TAPE,[post,roof*.35,post],[0,.1,.06]]);
    return{pieces:p,emit:{halo:[...middle,120*k],motes:[...middle,92*k]}};
  },
];
const SQUISHER_SIZES={base:{r:BASE.squishRadius,post:BASE.squishRadius*.72,k:1},pad:{r:DATA.cleaning.pads.radius,post:DATA.cleaning.pads.radius*.72,k:.72}};
const squisherModels=new Map(); // made once for each look, and kept
function squisherModel(tier,size='base'){
  const key=size+tier;
  if(!squisherModels.has(key)){const {emit,pieces}=SQUISHERS[tier](SQUISHER_SIZES[size]);squisherModels.set(key,{emit,shape:ladderShape(pieces)})}
  return squisherModels.get(key);
}

function makePads(copies){
  const paint=view.squishPaint=ladderPaint(),{shape}=squisherModel(0,'pad');
  view.squisher=copies(squisherModel(0).shape,1,paint);view.pads=copies(shape,REGIONS.length,paint);
  // Where one can be built, a see-through one shows the spot.
  view.padGhost=copies(shape,1,new THREE.MeshBasicMaterial({color:'#f2b632',transparent:true,opacity:.34,depthWrite:false}));
  view.squisher.count=view.pads.count=view.padGhost.count=0;
}
/* the press comes down when something is sold: fast down, and slowly up */
let pressAge=null,squishTurn=0;
function slamPress(){pressAge??=0}
const squisherAt=new THREE.Matrix4();
function drawPads(dt){
  const near=at=>apart(at,G.player.at)<VIEW.farthestThings,{padGhost,pads,squishPaint:{now},squisher}=view,{time}=G;
  const closest=nearestPad(DATA,G.save,G.player.at),look=keepLook('squish',dt,closest.away<LOOKS_LADDER.tierUp.within&&!menuOpen()&&!unlocking&&(closest.away<closest.radius*1.5||inPicture(closest.at))),{tier}=look,built=lookProgress(DATA,look);
  keepLookCard(dt);
  const big=squisherModel(tier),small=squisherModel(tier,'pad'),looks=LOOKS_LADDER.tiers[tier];
  squisher.geometry=big.shape;pads.geometry=padGhost.geometry=small.shape;

  // how it moves now
  squishTurn=(squishTurn+dt*Math.PI*2*turnSpeed(DATA,tier,time,feel.calm))%(Math.PI*200);
  if(pressAge!==null&&(pressAge+=dt/looks.pressSeconds)>=1)pressAge=null;
  const down=pressAge===null?0:pressAge<.25?(pressAge/.25)**2:1-(pressAge-.25)/.75,beat=feel.calm?1:1+.07*Math.sin(time*2.4);
  const glow=glowOfPlayer();
  now.uBuild.value=built;now.uPress.value=-SQUISHER.slam*down*(feel.calm?.4:1);now.uTurn.value=squishTurn;now.uBob.value=feel.calm?0:Math.sin(time*1.7)*3;
  now.uGlow.value.set(glow).multiplyScalar(1.25*beat);now.uUp.value.set(...G.player.at);

  view.haze.count=0;squisher.count=pads.count=padGhost.count=0;
  const closeBy=away=>away<=closest.away+1,add=(mesh,frame,emit,k)=>{
    squisherAt.copy(onGround(frame));mesh.setMatrixAt(mesh.count++,squisherAt);mesh.instanceMatrix.needsUpdate=true;
    if(emit.halo&&looks.halo){const [x,y,z,size]=emit.halo;addHaze(squisherAt,[x,y,z],size*beat,glow,looks.halo*built)}
    const away=apart(frame.at,G.player.at);if(away<LOOKS_LADDER.particles.within&&closeBy(away))addParticles(squisherAt,tier,emit,glow,time);
    // one soft flash when a new look arrives
    if(look.age!==null&&!feel.calm&&closeBy(away))addHaze(squisherAt,[0,110*k,0],200*k*(.5+built),'#fff3d6',.4*(1-built)**2);
  };
  if(near(BASE_FRAME.at))add(squisher,BASE_FRAME,big.emit,1);
  REGIONS.forEach((_,z)=>{const at=padSpot(DATA,z);if(at&&G.save.pads[z]&&near(at.at))add(pads,at,small.emit,.72)});
  const z=padToBuild(DATA,G);if(z!==null&&near(padSpot(DATA,z).at)){padGhost.setMatrixAt(padGhost.count++,onGround(padSpot(DATA,z)));padGhost.instanceMatrix.needsUpdate=true}
  view.haze.visible=view.haze.count>0;if(view.haze.count){view.haze.instanceMatrix.needsUpdate=true;view.haze.instanceColor.needsUpdate=true}
  humSound(looks.hum,menuOpen()?0:Math.max(0,1-closest.away/420));
}
/* Is the middle of something that stands here on the screen? */
const inPicture=at=>{const {x,y}=fromPlayer(at);onScreen(popAt.set(x,70-(x*x+y*y)/(2*RUSTY.radius),y));return popAt.z<1&&Math.abs(popAt.x)<.95&&Math.abs(popAt.y)<.95};

/* The blocks over a squisher that can hide the player from the camera: [width, height, depth, how high]. The same for every look. */
const roofsOf=({post})=>[[post*2+16,12,post*2+16,SQUISHER.roof],[56,12,56,SQUISHER.press]];

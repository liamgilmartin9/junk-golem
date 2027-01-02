/* The windmills on the look ladder. Every windmill has the look of the Shop upgrade, also the ones you build. The hub is always at 130, and the blades turn in front of it.
   Windmill has three levels, so only three looks are used: Scrap, Refined and Legendary (data/lookladder.json). */
const MILL_LOOKS={
  // Scrap: a crooked pole with tape, and blades from whatever was there
  0:()=>({pole:[barFrom([-4,0,3],[2,66,-2],'#8f8574',11,10,7),barFrom([2,62,-2],[0,130,0],WOOD,7,7,6),[tube(6.4,6.4,9,7),TAPE,[2,64,-2],[.05,0,.04]],barFrom([16,0,-10],[2,46,-1],RUST[1],4.5),[boxShape(20,11,11),RUST[0],[3,130,0],[.06,0,.05]],[boxShape(1.6,16,13),RUST[2],[-14,133,0],[0,0,.15]]],
    blades:[[tube(5,5,6,7),RUST[2],[0,0,0],[0,0,FLAT]],...[['#d2ccbd',46,12],[RUST[1],40,9],[WOOD,48,10]].map(([color,long,wide],i)=>{const a=i*Math.PI*2/3+[0,.12,-.08][i];return[boxShape(2,long,wide),color,[0,Math.cos(a)*(long/2+3),Math.sin(a)*(long/2+3)],[a,0,0]]}),[boxShape(2.8,6,13),TAPE,[0,24,0]]]}),
  // Refined: a lattice tower, a clean housing with a tail and a lamp, and six curved blades in a hoop
  2:()=>({pole:[...CORNERS.map(([x,z],i)=>barFrom([x*15,0,z*15],[x*3.4,122,z*3.4],i===2?RUST[1]:STEEL[0],3.6)),...[24,52,80,104].flatMap(up=>{const r=15-up*.095;return[[boxShape(r*2,2,r*2),up===52?BRASS:STEEL[1],[0,up,0]]]}),[boxShape(30,13,13),CREAM,[-2,130,0]],[boxShape(31,3,13.6),BRASS,[-2,125,0]],barFrom([-16,131,0],[-34,136,0],STEEL[0],3),[boxShape(14,19,2),CREAM,[-38,138,0],[0,0,-.1]],[ball(8,6),CREAM,[-4,140,0],[0,0,0],[3.4,4,3.4],{glow:1}]],
    blades:[[tube(6.5,4,9,10),BRASS,[1,0,0],[0,0,-FLAT]],[ring(33,1.1,26,4),STEEL[0],[0,0,0],[0,FLAT,0]],...Array.from({length:6},(_,i)=>{const a=i*Math.PI/3;return[boxShape(1.6,42,11),i===1?RUST[1]:CREAM,[0,Math.cos(a)*27,Math.sin(a)*27],[a,.35,0]]})]}),
  // Legendary: three legs that lean in, a core in the hub, and swept blades with light along their edge. One blade is still the old one
  4:()=>({pole:[...[0,1,2].flatMap(i=>{const a=i*Math.PI*2/3+.5,c=Math.cos(a),s=Math.sin(a);return[barFrom([c*19,0,s*19],[c*13,52,s*13],i?CREAM:RUST[1],7,5.6,6),barFrom([c*13,52,s*13],[c*4,120,s*4],CHROME,4.6,4.6,8).concat([[1,1,1],{shine:.9}]),[ball(8,6),STEEL[1],[c*13,52,s*13],[0,0,0],[5,5,5]],[boxShape(2,30,2),CREAM,[c*20.4,28,s*20.4],[s*.11,0,-c*.11],[1,1,1],{glow:1}]]}),
      [ring(15,1.6,22,5),CHROME,[0,84,0],[FLAT,0,0],[1,1,1],{shine:.9,move:'hover'}],[new THREE.IcosahedronGeometry(6.5,0),CREAM,[0,84,0],[0,0,0],[1,1.4,1],{glow:1,move:'turn'}],[tube(8,11,20,10),CREAM,[-4,130,0],[0,0,-FLAT]],[tube(11.4,11.4,3,12),CHROME,[6,130,0],[0,0,-FLAT],[1,1,1],{shine:.9}],barFrom([-13,133,0],[-34,148,0],CREAM,3,12),[boxShape(4,8,12),TAPE,[-10,130,0]]],
    blades:[[new THREE.IcosahedronGeometry(8.5,0),CREAM,[3,0,0],[0,0,0],[.8,1,1],{glow:1}],...[0,1,2].flatMap(i=>{const a=i*Math.PI*2/3,at=(out,side)=>[0,Math.cos(a)*out-Math.sin(a)*side,Math.sin(a)*out+Math.cos(a)*side];return[[boxShape(2.2,32,15),i?CREAM:RUST[1],at(23,0),[a,.2,0]],[boxShape(2,30,10),i?STEEL[1]:'#d2ccbd',at(50,-5),[a+.18,.2,0]],[boxShape(2.6,60,1.8),CREAM,at(36,7),[a+.1,0,0],[1,1,1],{glow:1}]]})]}),
};
const millModels=new Map(); // made once for each look, and kept
function millModel(tier){
  const like=Object.keys(MILL_LOOKS).filter(t=>t<=(tier??0)).at(-1);
  if(!millModels.has(like)){const {blades,pole}=MILL_LOOKS[like]();millModels.set(like,{blades:ladderShape(blades),pole:ladderShape(pole)})}
  return millModels.get(like);
}
/* pole and blades together, for its picture */
function millPicture(tier){const like=Object.keys(MILL_LOOKS).filter(t=>t<=tier).at(-1),{blades,pole}=MILL_LOOKS[like]();return ladderShape([...pole,...blades.map(([g,color,[x,y,z]=[0,0,0],...rest])=>[g,color,[x+16,y+130,z],...rest])])}
function nearestMill(){
  const {built,wind}=G.save,{places}=factoryNet(DATA,built),all=[...MILLS.slice(0,wind),...places.filter((_,i)=>built[i].kind==='windmill')];
  return all.reduce((best,at)=>{const away=apart(at,G.player.at);return away<best.away?{at,away}:best},{at:null,away:Infinity});
}
function makeMills(copies){
  const many=MILLS.length+AUTO.limits.machines,{blades,pole}=millModel(0),paint=view.millPaint=ladderPaint();
  view.poles=copies(pole,many,paint);view.blades=copies(blades,many,paint);
  MILLS.forEach((at,i)=>view.poles.setMatrixAt(i,onGround(frameAt(at))));
}
const millAt=new THREE.Matrix4();
function drawMills(dt){
  const {time}=G,near=nearestMill(),look=keepLook('wind',dt,near.away<LOOKS_LADDER.tierUp.within&&inPicture(near.at)),tier=look.tier??0,{now}=view.millPaint,{blades,pole}=millModel(tier),glow=glowOfPlayer(),built=lookProgress(DATA,look);
  view.poles.geometry=view.factory.ghosts.windmill.geometry=pole;view.blades.geometry=blades;
  now.uBuild.value=built;now.uTurn.value=feel.calm?.5:time*1.2;now.uBob.value=feel.calm?0:Math.sin(time*1.7)*3;now.uGlow.value.set(glow).multiplyScalar(1.25);now.uUp.value.set(...G.player.at);
  const {halo}=LOOKS_LADDER.tiers[tier];if(near.at===null||near.away>LOOKS_LADDER.particles.within)return;
  millAt.copy(onGround(frameAt(near.at)));if(tier===4)addHaze(millAt,[18,130,0],44,glow,halo*.7*built);else if(tier===2)addHaze(millAt,[-4,140,0],20,glow,halo*built);
  if(look.age!==null&&!feel.calm)addHaze(millAt,[0,90,0],200*(.5+built),'#fff3d6',.4*(1-built)**2);
}

/* the player's body: plain boxes, drawn together as copies of one box. It faces +x, and its middle is at 0,0. */
const PLAYER_COLORS={body:'#c9a75a',head:'#d4b56c',metal:'#5f6360',hands:'#8f9a96',glass:'#3a342e',fill:'#f2b632',wheel:'#4a4541',hub:'#77716a'};
const EYE_GLOW=[3,2.8,1.9]; // brighter than white, so the light can't dim it
const WHEELS=[[-9,-14],[9,-14],[-9,14],[9,14]],WHEEL_HIGH=6.5;
let playerTurn=0,playerRoll=0,playerWas=null;

/* Each part: [width, height, depth, x, y, z, color, turn of the wheel]. full: how full the Belly is, 0 to 1. */
function playerParts(full,roll){
  const c=PLAYER_COLORS,fat=1+.18*full,level=14*full; // the Belly swells, and its four windows fill up
  return[
    [28,5,20,0,9,0,c.metal],[24*fat,22,26*fat,0,22.5,0,c.body],
    [24*fat+1,16,15,0,22,0,c.glass],[13,16,26*fat+1,0,22,0,c.glass],
    [24*fat+2,level,13,0,15+level/2,0,c.fill],[11,level,26*fat+2,0,15+level/2,0,c.fill],
    [17,10,20,2,39,0,c.head],[3,5.5,5.5,11,40,-5,EYE_GLOW],[3,5.5,5.5,11,40,5,EYE_GLOW],
    [11,9,7,9,19,-18-2*full,c.hands],[11,9,7,9,19,18+2*full,c.hands],
    // Two crossed boxes look like a chunky wheel, and show that it rolls.
    ...WHEELS.flatMap(([x,z])=>[[10.5,10.5,5,x,WHEEL_HIGH,z,c.wheel,roll],[10.5,10.5,5.6,x,WHEEL_HIGH,z,c.hub,roll+Math.PI/4]]),
  ];
}
function makePlayer(){
  const count=playerParts(0,0).length,mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial(),count),color=new THREE.Color();
  playerParts(0,0).forEach((p,i)=>mesh.setColorAt(i,Array.isArray(p[6])?color.setRGB(...p[6]):color.set(p[6])));
  mesh.frustumCulled=false;view.here.add(mesh);view.player=mesh;
}

const playerPlace=new THREE.Matrix4(),playerPart=new THREE.Matrix4(),ROLL_AXIS=new THREE.Vector3(0,0,1);
function drawPlayer(dt){
  const {at:place,a}=G.player,{fadeBodyFrom,hideBodyUnder}=VIEW.camera,{at}=view.cam,mesh=view.player;
  const moved=playerWas?apart(place,playerWas):0;playerWas=place;
  if(moved<60)playerRoll-=moved/WHEEL_HIGH; // more than that is a loaded game, not driving
  const turn=Math.atan2(Math.sin(a-playerTurn),Math.cos(a-playerTurn));
  playerTurn=Math.abs(turn)<.001?a:playerTurn+turn*(1-Math.exp(-dt*18));

  // Close to the camera it fades away, and in first person it is gone.
  const away=Math.hypot(at.x,at.y-VIEW.eyeHeight,at.z),seen=Math.min(1,(away-hideBodyUnder)/(fadeBodyFrom-hideBodyUnder));
  mesh.visible=seen>0;if(!mesh.visible)return;
  if(mesh.material.transparent!==seen<1){mesh.material.transparent=seen<1;mesh.material.needsUpdate=true}
  mesh.material.opacity=seen;

  view.playerFill=Math.min(1,G.save.slots/cap());
  playerPlace.copy(spot(0,0,0,-playerTurn));
  playerParts(view.playerFill,playerRoll).forEach(([w,h,d,px,py,pz,,roll=0],i)=>{
    playerPart.compose(spotAt.set(px,py,pz),spotTurn.setFromAxisAngle(ROLL_AXIS,roll),spotSize.set(w,Math.max(.01,h),d));
    mesh.setMatrixAt(i,playerPart.premultiply(playerPlace));
  });
  mesh.instanceMatrix.needsUpdate=true;
}

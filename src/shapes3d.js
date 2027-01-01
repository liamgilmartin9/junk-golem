/* 3D shapes: plain boxes, cylinders and rings, in flat greys and browns.
   Sizes are in map units: x and y on the map are x and z in 3D, and y is up. */

/* Joins simple shapes into one, so they are drawn together.
   Each part: [geometry, color, [x,y,z], [turn x,y,z], [stretch x,y,z]] */
function join(parts){
  const position=[],color=[],c=new THREE.Color();
  for(const [shape,hex,at=[0,0,0],turn=[0,0,0],stretch=[1,1,1]] of parts){
    const g=shape.index?shape.toNonIndexed():shape.clone(),p=g.attributes.position;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at),new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),new THREE.Vector3(...stretch)));
    c.set(hex);
    for(let i=0;i<p.count;i++){position.push(p.getX(i),p.getY(i),p.getZ(i));color.push(c.r,c.g,c.b)}
  }
  const whole=new THREE.BufferGeometry();
  whole.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  whole.setAttribute('color',new THREE.Float32BufferAttribute(color,3));
  whole.computeVertexNormals();
  return whole;
}
const boxShape=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
const tube=(top,bottom,h,sides=10)=>new THREE.CylinderGeometry(top,bottom,h,sides);
const ring=(r,thick,around=8,sides=4)=>new THREE.TorusGeometry(r,thick,sides,around); // simple, because there are hundreds of tires
const FLAT=Math.PI/2;

/* junk, standing on the ground at 0,0,0. About as wide as its radius in data/junk.json, and as high as junkHeight in data/view3d.json */
const JUNK_SHAPES={
  can:()=>join([[tube(6,6,16,8),'#a3a19c',[0,8,0]],[tube(6.3,6.3,6,8),'#7d6a58',[0,8,0]]]),
  box:()=>join([[boxShape(24,24,24),'#a08562',[0,12,0]],[boxShape(25,2,6),'#7b6447',[0,24,0]],[boxShape(6,25,25),'#8c7353',[0,12,0]]]),
  tire:()=>join([[ring(10,5),'#4a4541',[0,5,0],[FLAT,0,0]],[ring(9.5,4),'#5a544e',[2,11,1],[FLAT+.12,0,0]]]),
  bike:()=>join([
    [ring(9,1.6,10,3),'#4a4541',[-10,10,0]],[ring(9,1.6,10,3),'#4a4541',[10,10,0]],
    [boxShape(18,2.4,2.4),'#8a6a50',[-1,17,0],[0,0,-.3]],[boxShape(2.4,18,2.4),'#8a6a50',[-5,18,0],[0,0,.2]],[boxShape(2.4,20,2.4),'#8a6a50',[8,19,0],[0,0,.2]],
    [boxShape(8,2.5,4),'#5a544e',[-7,27,0]],[boxShape(2.4,2.4,16),'#5a544e',[6,28.5,0]],
  ]),
  car:()=>join([
    [boxShape(60,17,32),'#8b6a55',[0,17,0]],[boxShape(32,17,28),'#77716a',[-3,33.5,0]],[boxShape(33,3,29),'#7d5f4c',[-3,41,0]],[boxShape(3,6,30),'#a3a19c',[30,13,0]],
    ...[[-18,-15],[18,-15],[-18,15],[18,15]].map(([x,z])=>[tube(9,9,6),'#3f3b38',[x,9,z],[FLAT,0,0]]),
  ]),
  chunk:()=>join([
    [new THREE.DodecahedronGeometry(40),'#6f6253',[0,34,0],[.3,.4,0],[1,1.05,1]],[new THREE.DodecahedronGeometry(27),'#7f7060',[5,78,-3],[.8,0,.5]],[new THREE.DodecahedronGeometry(15),'#8d7d69',[-2,105,2],[0,.5,.2]],
    [boxShape(34,16,20),'#8b6a55',[20,52,20],[.4,.7,.5]],[boxShape(18,18,18),'#a08562',[-26,60,14],[.5,.3,.8]],[ring(10,5),'#4a4541',[-24,40,-28],[.5,.6,0]],[tube(3,3,46,6),'#a3a19c',[14,98,8],[.3,0,-.6]],
  ]),
};

/* a helper bot, facing +x */
const helperShape=()=>join([
  [boxShape(18,14,18),'#8f9a96',[0,14,0]],[boxShape(14,8,14),'#a9b3ae',[0,25,0]],[boxShape(2,4,4),'#fff8d8',[7.5,26,-3.5]],[boxShape(2,4,4),'#fff8d8',[7.5,26,3.5]],
  [boxShape(22,8,5),'#4a4541',[0,4,-9]],[boxShape(22,8,5),'#4a4541',[0,4,9]],
]);
const millPole=()=>join([[tube(3,6,130,8),'#a9a294',[0,65,0]],[boxShape(20,10,10),'#7d6a58',[3,130,0]]]);
const millBlades=()=>join([[tube(5,5,6,8),'#7d6a58',[0,0,0],[0,0,FLAT]],...[0,1,2].map(i=>{const a=i*Math.PI*2/3;return[boxShape(2,48,11),'#d2ccbd',[0,Math.cos(a)*27,Math.sin(a)*27],[a,0,0]]})]);
const sproutShape=()=>join([[new THREE.ConeGeometry(3,11,4),'#5f8f4a',[0,5.5,0],[0,0,.15]],[new THREE.ConeGeometry(2.5,8,4),'#6fae4f',[4,4,2],[0,0,-.3]]]);
const treeShape=()=>join([[tube(3,4,22,6),'#7d6a58',[0,11,0]],[new THREE.ConeGeometry(18,34,7),'#4f8a44',[0,36,0]],[new THREE.ConeGeometry(13,26,7),'#5f9a4c',[0,54,0]]]);

/* the SQUISH pad: a flat ring you walk onto, a press overhead, and a tall mast to find home by */
function baseShape(){
  const at=(x,y,z)=>[BASE.x+x,y,BASE.y+z],post=BASE.squishRadius*.72;
  return[
    [tube(BASE.squishRadius,BASE.squishRadius+4,2.4,28),'#c9a24a',at(0,1.2,0)],[tube(BASE.squishRadius-7,BASE.squishRadius-7,2,28),'#7c7a70',at(0,2.2,0)],
    ...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>[boxShape(8,120,8),'#5f6360',at(x*post,60,z*post)]),
    [boxShape(post*2+16,12,post*2+16),'#6d716d',at(0,122,0)],[tube(9,9,26),'#a3a19c',at(0,106,0)],[boxShape(56,12,56),'#8a8478',at(0,90,0)],
    [tube(4,7,230,8),'#5f6360',at(-post,240,0)],[boxShape(34,16,34),'#c9a24a',at(-post,352,0)],
  ];
}

/* everything that never changes: far ground, walls round the map, gates between zones, the base and small stones */
const SOLIDS=[]; // the walls and blocks that can hide the golem from the camera (see clearShare in src/logic/camera.js)
function worldShape(){
  // turned blocks count as the box around them
  const solid=(w,h,d,color,[x,y,z],turn=0)=>{
    const c=Math.abs(Math.cos(turn)),s=Math.abs(Math.sin(turn)),wide=(w*c+d*s)/2,deep=(w*s+d*c)/2;
    SOLIDS.push({x0:x-wide,x1:x+wide,y0:y-h/2,y1:y+h/2,z0:z-deep,z1:z+deep});
    return[boxShape(w,h,d),color,[x,y,z],[0,turn,0]];
  };
  const post=BASE.squishRadius*.72;solid(post*2+16,12,post*2+16,'',[BASE.x,122,BASE.y]);solid(56,12,56,'',[BASE.x,90,BASE.y]); // the roof and press of the base, drawn by baseShape
  const gateHalf=95,edge='#6e5744',parts=[
    [boxShape(W+6000,4,H+6000),'#7a6350',[W/2,-6,H/2]],
    solid(W+120,46,50,edge,[W/2,20,-27]),solid(W+120,46,50,edge,[W/2,20,H+27]),solid(50,46,H,edge,[-27,20,H/2]),solid(50,46,H,edge,[W+27,20,H/2]),
    ...baseShape(),
  ];
  for(let z=1;z<ZONES.length;z++)for(const side of[-1,1])parts.push([boxShape(12,150,12),'#5f5348',[z*ZW,75,H/2+side*gateHalf]]);
  // Bigger blocks beyond the walls and small stones on the ground, so you can feel yourself moving.
  const random=seededRandom(RUSTY.layout.seed);
  for(let i=0;i<26;i++){
    const h=80+random()*200,x=-300+(W+600)*i/25;
    parts.push(solid(90+random()*160,h,120,i%2?'#8a7461':'#7d6858',[x,h/2-6,i%2?-230-random()*200:H+230+random()*200],random()*.6-.3));
  }
  for(let i=0;i<260;i++)parts.push([boxShape(3+random()*6,2+random()*2,3+random()*5),i%3?'#7b6650':'#8f7a62',[random()*W,1,random()*H],[0,random()*3,0]]);
  return join(parts);
}

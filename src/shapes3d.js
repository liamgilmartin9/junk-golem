/* 3D shapes: plain boxes, cylinders and rings, in flat greys and browns.
   Sizes are in map units: x and y on the map are x and z in 3D, and y is up. */

/* Joins simple shapes into one, so they are drawn together.
   Each part: [geometry, color, [x,y,z], [turn x,y,z], [stretch x,y,z]] */
function join(parts){
  const position=[],color=[],c=new THREE.Color();
  for(const [shape,hex,at=[0,0,0],turn=[0,0,0],stretch=[1,1,1]] of parts){
    const g=shape.index?shape.toNonIndexed():shape.clone(),p=g.attributes.position;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at),new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),new THREE.Vector3(...stretch)));
    Array.isArray(hex)?c.setRGB(...hex):c.set(hex);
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

/* The big things that stay in each region, at size 1. Their radius and height are in data/rusty.json. */
const PAINTS=['#b9a98f','#8fa39a','#b08c84','#a59c72','#8c97a3'];
const ROCK_SHAPES={
  // Rust Flats: low tables of rust, and a leaning power pylon
  mesa:()=>join([[tube(95,125,70,7),'#8e4f2e',[0,33,0]],[tube(70,90,45,6),'#a86238',[12,88,-8],[0,.5,0]]]),
  pylon:()=>join([
    ...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>[boxShape(7,300,7),'#6b3d27',[x*13,148,z*13],[-z*.06,0,x*.06]]),
    [boxShape(150,8,8),'#6b3d27',[6,285,0],[0,0,.14]],[boxShape(100,8,8),'#6b3d27',[-6,235,0],[0,0,-.1]],[boxShape(20,60,20),'#7d4a30',[0,312,0],[0,0,.1]],
  ]),
  // Tire Swamp: crooked towers of giant tires, and tires half sunk in the mud
  tireStack:()=>join([0,1,2,3,4,5].map(i=>[ring(50-i*2,24,9,5),i%2?'#35352a':'#3f4030',[Math.sin(i*1.7)*14,20+i*47,Math.cos(i*2.3)*14],[FLAT+Math.sin(i)*.14,0,0]])),
  tireArch:()=>join([[ring(95,34,12,5),'#3a3b2c',[0,42,0],[.12,0,.1]],[new THREE.SphereGeometry(120,8,4),'#57572f',[0,-6,0],[0,0,0],[1,.16,.8]]]),
  // Scrap Canyon: tall cold steel cliffs in layers, and leaning plates
  cliff:()=>join([[boxShape(230,190,170),'#4f6173',[0,90,0],[0,.1,.03]],[boxShape(200,120,150),'#5f7386',[14,240,-6],[0,-.12,-.03]],[boxShape(150,130,120),'#566a7d',[-16,355,8],[0,.2,.05]],[boxShape(240,14,180),'#3f4d5b',[0,183,0],[0,.1,.03]]]),
  slab:()=>join([[boxShape(130,230,22),'#74889a',[0,95,0],[.3,0,.12]],[boxShape(90,150,18),'#5a6d7f',[44,60,36],[-.35,.5,-.15]]]),
  // Car Graveyard: cars piled up in faded colors, and cars stuck nose down
  carTower:()=>join([0,1,2,3,4].flatMap(i=>{const y=28+i*64,turn=i*.9+(i%2)*.5,x=Math.sin(i*2.1)*12;return[[boxShape(128,36,66),PAINTS[i],[x,y,0],[0,turn,(i%2?-1:1)*.05]],[boxShape(66,26,58),'#5f6467',[x,y+29,0],[0,turn,0]]]})),
  carNose:()=>join([[boxShape(40,136,70),PAINTS[1],[0,62,0],[0,0,.22]],[boxShape(28,64,60),'#5f6467',[30,74,0],[0,0,.22]],...[[40,-34],[40,34],[108,-34],[108,34]].map(([y,z])=>[tube(17,17,12,8),'#33302d',[-20-(y-62)*.2,y,z],[FLAT,0,0]])]),
  // Junk Mountain: jagged dark iron peaks and bent girders
  peak:()=>join([[new THREE.ConeGeometry(190,400,6),'#37302f',[0,195,0],[0,0,.05]],[new THREE.ConeGeometry(115,270,5),'#433a37',[105,125,50],[.1,.6,-.16]],[new THREE.ConeGeometry(95,210,5),'#2e2829',[-110,95,-55],[0,.3,.2]],[boxShape(26,150,26),'#54433b',[40,330,30],[.5,0,-.5]]]),
  girders:()=>join([[boxShape(20,290,20),'#4a3c37',[0,125,0],[.14,0,.3]],[boxShape(18,230,18),'#3a3130',[14,100,20],[-.28,.3,-.25]],[boxShape(150,16,16),'#54433b',[-6,160,8],[0,.4,.35]]]),
};
/* one heap of the ridge around a closed region. Its color comes from the region. */
const ridgeShape=()=>join([[boxShape(100,62,74),'#ffffff',[0,26,0],[.1,0,.14]],[boxShape(58,54,52),'#d8d8d8',[20,68,-6],[.3,.6,.3]],[boxShape(12,110,12),'#b9b9b9',[-34,52,12],[.3,0,.35]]]);

/* The crashed colony ship, nose down in the mountain. Its foot is at 0,0,0. */
function shipShape(){
  const hull=join([
    [boxShape(560,2300,440),'#5d5956',[0,900,0]],[boxShape(640,620,520),'#4f4b49',[0,1560,0]],[boxShape(420,420,340),'#6a6561',[0,2200,0]],
    // the big living ring, broken open
    [new THREE.TorusGeometry(900,115,5,16,4.5),'#6f6963',[0,1180,0],[FLAT,0,.5]],[boxShape(1700,90,110),'#4f4b49',[0,1180,0],[0,.35,0]],
    // engines up in the air, and two fins
    ...[[-150,-110],[150,-110],[0,150]].map(([x,z])=>[tube(190,110,330,8),'#4c4745',[x,2540,z]]),
    [boxShape(1250,520,70),'#57524f',[0,2020,0],[0,0,.1]],[boxShape(70,420,980),'#4a4644',[0,1960,0]],
    [boxShape(34,560,34),'#4c4745',[0,2800,0]],
  ]);
  hull.rotateZ(-.42);hull.rotateY(SHIP_TURN);
  const mound=[[700,520,0,0],[520,760,-330,210],[460,600,300,-320],[430,460,380,330],[380,680,-250,-380]].map(([r,h,x,z],i)=>[new THREE.ConeGeometry(r,h,6),i%2?'#37302f':'#433a37',[x,h/2-30,z],[0,i,0]]);
  return joinShapes([hull,join(mound),join([[boxShape(80,80,80),LAMP_GLOW,SHIP_LAMP]])]);
}
const LAMP_GLOW=[3.2,1.7,.7]; // brighter than white, like the player's eyes
const SHIP_TURN=1.2; // so it leans sideways as seen from the base
const SHIP_LAMP=new THREE.Vector3(0,3100,0).applyEuler(new THREE.Euler(0,0,-.42)).applyAxisAngle(new THREE.Vector3(0,1,0),SHIP_TURN).toArray(); // on top of the mast
/* several joined shapes as one */
function joinShapes(shapes){
  const whole=new THREE.BufferGeometry();
  for(const name of['position','color','normal'])whole.setAttribute(name,new THREE.Float32BufferAttribute(shapes.flatMap(s=>Array.from(s.attributes[name].array)),3));
  return whole;
}

/* The ground: a round planet of squares, each split in two. Its corners are a little high, so its flat faces are on average where the ground is. */
function planetShape(){
  const n=VIEW.groundSquares,position=[],normal=[],index=[],places=[];
  for(const [out,right] of[[[0,1,0],[1,0,0]],[[0,-1,0],[1,0,0]],[[1,0,0],[0,0,1]],[[-1,0,0],[0,0,1]],[[0,0,1],[0,1,0]],[[0,0,-1],[0,1,0]]]){
    const down=cross(out,right),first=places.length;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const u=Math.tan((i/n*2-1)*Math.PI/4),v=Math.tan((j/n*2-1)*Math.PI/4),at=unit(out.map((o,k)=>o+right[k]*u+down[k]*v));
      places.push(at);normal.push(...at);position.push(...at.map(a=>a*(RUSTY.radius+.6)));
      if(i<n&&j<n){const a=first+j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;index.push(a,b,d,a,d,c)}
    }
  }
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute(position,3));shape.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
  shape.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(position.length),3));shape.setIndex(index);
  return{shape,places};
}

/* the SQUISH pad: a flat ring you walk onto, a press overhead, and a tall mast to find home by. The base is at 0,0,0. */
function baseShape(){
  const at=(x,y,z)=>[x,y,z],post=BASE.squishRadius*.72;
  return[
    [tube(BASE.squishRadius,BASE.squishRadius+4,2.4,28),'#c9a24a',at(0,1.2,0)],[tube(BASE.squishRadius-7,BASE.squishRadius-7,2,28),'#7c7a70',at(0,2.2,0)],
    ...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>[boxShape(8,120,8),'#5f6360',at(x*post,60,z*post)]),
    [boxShape(post*2+16,12,post*2+16),'#6d716d',at(0,122,0)],[tube(9,9,26),'#a3a19c',at(0,106,0)],[boxShape(56,12,56),'#8a8478',at(0,90,0)],
    [tube(4,7,230,8),'#5f6360',at(-post,240,0)],[boxShape(34,16,34),'#c9a24a',at(-post,352,0)],
  ];
}

/* The blocks over the base that can hide the player from the camera: [width, height, depth, how high]. */
const ROOFS=[[BASE.squishRadius*1.44+16,12,BASE.squishRadius*1.44+16,122],[56,12,56,90]];

/* The factory in 3D: belts, machines, the junk on the belts, the see-through preview while building, and the small signs over what is stuck.
   Every piece points along x, the side things come out on. */
const MACHINE_SHAPES={
  belt:()=>join([
    [boxShape(57,7,42),'#3f3c39',[0,4.5,0]],...[-1,1].map(side=>[boxShape(57,11,4),'#8d8578',[0,5.5,side*22]]),
    ...[-14,14].flatMap(x=>[-1,1].map(side=>[boxShape(17,1,5),'#cdd2d0',[x,8.3,side*5.8],[0,side*Math.PI/4,0]])),
  ]),
  extractor:()=>join([
    [boxShape(46,8,44),'#4f5a58',[0,4,0]],...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>[boxShape(5,82,5),'#6f8580',[x*11,42,z*11],[-z*.13,0,x*.13]]),
    [boxShape(20,10,20),'#8ba39d',[0,84,0]],[boxShape(18,20,30),'#6f8580',[-16,18,0]],[tube(3,3,16,6),'#4f5a58',[-18,34,9]],
    [boxShape(28,4,22),'#8ba39d',[20,15,0],[0,0,-.3]],...[-1,1].map(side=>[boxShape(13,1,4),'#cdd2d0',[22,17.6,side*4.4],[0,side*Math.PI/4,-.3]]),
  ]),
  compactor:()=>join([
    [boxShape(50,14,50),'#5f6360',[0,7,0]],...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([x,z])=>[boxShape(7,58,7),'#4b4f4d',[x*20,40,z*20]]),
    [boxShape(52,16,52),'#7c7a70',[0,72,0]],[boxShape(53,4,53),'#c9a24a',[0,67,0]],[tube(6,6,10,8),'#a3a19c',[0,84,0]],
  ]),
};
const drillShape=()=>join([[tube(2.6,2.6,60,6),'#a3a19c',[0,46,0]],[new THREE.ConeGeometry(9,20,7),'#c8c4ba',[0,12,0],[Math.PI,0,0]],[boxShape(13,7,13),'#5f6360',[0,60,0],[0,.4,0]]]);
const pressShape=()=>join([[boxShape(36,9,36),'#a3a19c',[0,0,0]],[tube(5,5,30,8),'#8f9592',[0,18,0]]]);

const builtFrames=new Map(); // square and side: where it stands, and how long and wide its square is
function squareFrame(square,dir){
  const key=square*4+dir;
  if(!builtFrames.has(key)){
    const at=squarePlace(DATA,square),round=frameAt(at),to=side=>localSpot(DATA,round,squarePlace(DATA,nextSquare(DATA,square,side))),ahead=to(dir),aside=to((dir+1)%4);
    const a=Math.atan2(ahead.y,ahead.x),right=rightOf(round),east=round.east.map((e,k)=>e*Math.cos(a)+right[k]*Math.sin(a)),size=NEAT_SQUARE;
    builtFrames.set(key,{at,east,long:Math.hypot(ahead.x,ahead.y)/size,wide:Math.hypot(aside.x,aside.y)/size});
  }
  return builtFrames.get(key);
}
const NEAT_SQUARE=RUSTY.radius*Math.PI/2/AUTO.grid.squares; // how wide most squares are
const onSquare=({square,dir})=>{const f=squareFrame(square,dir);return spotMatrix.makeScale(f.long,1,f.wide).premultiply(frameOnPlanet(f))};

function makeFactory(copies){
  const{machines,belts}=AUTO.limits,see=(opacity,color='#f6f0e1')=>new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false});
  const kinds={belt:belts,extractor:machines,compactor:machines},shapes=Object.fromEntries(Object.keys(kinds).map(kind=>[kind,MACHINE_SHAPES[kind]()]));
  const meshes=Object.fromEntries(Object.entries(kinds).map(([kind,n])=>[kind,copies(shapes[kind],n)]));
  const ghostPaint=see(.62),ghosts=Object.fromEntries(Object.entries({...kinds,extractor:1,compactor:1}).map(([kind,n])=>[kind,copies(shapes[kind],n,ghostPaint)]));
  ghosts.windmill=copies(millModel(0).pole,1,ghostPaint);
  const way=copies(join([[boxShape(30,2,9),'#ffffff',[44,4,0]],...[-1,1].map(side=>[boxShape(30,2,9),'#ffffff',[57,4,side*7.5],[0,side*Math.PI/4,0]])]),1,see(.9));
  const plate=copies(boxShape(NEAT_SQUARE-3,1.5,NEAT_SQUARE-3),belts,see(.4)),dots=copies(boxShape(5,1.5,5),81,see(.55)),reach=copies(reachRing(AUTO.pieces.extractor.reach),1,see(.7));
  view.factory={
    meshes,ghosts,ghostPaint,plate,dots,reach,way,drills:copies(drillShape(),machines),presses:copies(pressShape(),machines),shown:null,signWait:0,signs:[],
    items:Object.fromEntries(Object.keys(JUNK_SHAPES).map(type=>[type,copies(JUNK_SHAPES[type](),belts)])),
  };
  for(const mesh of[...Object.values(meshes),...Object.values(ghosts),...Object.values(view.factory.items),plate,dots,reach,way,view.factory.drills,view.factory.presses])mesh.count=0;
  $('flags').innerHTML='<span></span>'.repeat(14);
}
/* A dashed ring around an extractor, bent down with the ground. */
function reachRing(far){
  const down=far*far/(2*RUSTY.radius);
  return join(Array.from({length:40},(_,i)=>{const a=i/40*Math.PI*2;return[boxShape(26,2,5),'#ffffff',[Math.cos(a)*far,4-down,Math.sin(a)*far],[0,Math.PI/2-a,0]]}));
}

const ITEM_SIZE=Object.fromEntries(Object.entries(JUNK.types).map(([type,{radius}])=>[type,Math.min(1,15/radius)]));
/* between two squares, as a frame */
function partWay(from,to,share){const f=squareFrame(from.square,from.dir);return share?moveFrame(DATA,f,share*(apart(f.at,squarePlace(DATA,to))),0):f}

function drawFactory(dt){
  const{save:{built,wind,tripped},line,time,player:p}=G,f=view.factory;
  if(f.shown!==built){
    f.shown=built;f.signWait=0;
    const list=built.filter(({kind})=>kind!=='windmill').map(piece=>({...piece,at:squarePlace(DATA,piece.square)}));
    view.near.factory={...nearby(list,piece=>f.meshes[piece.kind],onSquare,{tall:90}),meshes:Object.values(f.meshes)};
  }
  const{places,next}=factoryNet(DATA,built),near=nearnessOf(DATA,Math.min(VIEW.farthestThings,1500+4*view.cam.distance)),count={};
  const add=(mesh,matrix)=>{const n=count[mesh.uuid]??0;if((n+1)*16>mesh.instanceMatrix.array.length)return;mesh.setMatrixAt(n,matrix);count[mesh.uuid]=n+1};
  let mills=wind;
  built.forEach((piece,i)=>{
    const{kind,square,dir}=piece,one=line[i];
    if(!isNear(places[i],p.at,near))return;
    const frame=squareFrame(square,dir);
    if(kind==='windmill'){
      view.poles.setMatrixAt(mills,onGround(frame));
      view.blades.setMatrixAt(mills++,spot(16,130,0,0).multiply(bladeTurn.makeRotationX(time*3+i)).premultiply(frameOnPlanet(frame)));
    }else if(kind==='extractor'){
      const digs=!tripped&&one.target!==null&&one.wait===0;
      add(f.drills,onGround(frame,digs?Math.sin(time*9+i)*5-2:0,digs?time*5:0));
    }else if(kind==='compactor'){
      const share=one.has?one.t*AUTO.pieces.compactor.perMinute/60:0; // down fast, up slowly
      add(f.presses,onGround(frame,share<.4?52-27*(share/.4)**2:25+27*(share-.4)/.6));
      if(one.has&&share<.4)add(f.items[one.has],onGround(frame,14,0,ITEM_SIZE[one.has]));
    }else if(one.has){
      const into=next[i]===null?nextSquare(DATA,square,dir):built[next[i]].square;
      add(f.items[one.has],onGround(partWay(piece,into,one.t*(next[i]===null?.4:built[next[i]].kind==='compactor'?.55:1)),8,i*1.3,ITEM_SIZE[one.has]));
    }
  });
  view.poles.count=view.blades.count=mills;view.poles.instanceMatrix.needsUpdate=true;
  for(const mesh of[f.drills,f.presses,...Object.values(f.items)]){mesh.count=count[mesh.uuid]??0;if(mesh.count)mesh.instanceMatrix.needsUpdate=true}
  drawFlags(dt);
}

/* Signs over what is stuck. In a full belt only the square that is the cause gets one. */
function drawFlags(dt){
  const f=view.factory,{built}=G.save,{places,next}=factoryNet(DATA,built),spans=$('flags').children;
  f.signWait-=dt;
  if(f.signWait<=0){
    f.signWait=.4;
    const near=nearnessOf(DATA,500+view.cam.distance*1.5);
    const status=built.map(({kind},i)=>kind!=='windmill'&&isNear(places[i],G.player.at,near)?statusOf(DATA,G,i):null);
    f.signs=status.flatMap((s,i)=>!s||!STATE_ICONS[s.state]||built[i].kind==='belt'&&(s.state==='off'||next[i]!==null&&status[next[i]]?.state==='backedUp')?[]:[{i,...s,d:apart(places[i],G.player.at)}]).sort((a,b)=>a.d-b.d).slice(0,spans.length);
  }
  for(let k=0;k<spans.length;k++){
    const sign=f.signs[k],span=spans[k],there=sign&&built[sign.i];
    if(!there||menuOpen()){if(span.style.display!=='none')span.style.display='none';continue}
    const{x,y}=fromPlayer(places[sign.i]),high=(there.kind==='belt'?34:104)-(x*x+y*y)/(2*RUSTY.radius);
    onScreen(popAt.set(x,high,y));
    const seen=popAt.z<1&&Math.abs(popAt.x)<1&&Math.abs(popAt.y)<1,near=sign.d<400+view.cam.distance*.5,words=near&&!(there.kind==='extractor'&&sign.why==='fullAhead')?{backedUp:'Backed up',starved:sign.why==='emptyPile'?'Pile is empty':'Starved',off:''}[sign.state]:''; // words only where the cause is
    span.style.display=seen?'':'none';
    if(span.says!==sign.state+words){span.says=sign.state+words;span.innerHTML=STATE_ICONS[sign.state]+words}
    span.style.transform='translate('+((popAt.x+1)/2*view.width).toFixed(1)+'px,'+((1-popAt.y)/2*view.height).toFixed(1)+'px) translate(-50%,-100%)';
  }
}

/* The preview. ghost: {pieces, ok, plates: squares to light up, reach: a square for the ring}, or null. middle: the square the grid of dots is around. */
function drawGhost(ghost,middle){
  const f=view.factory,pieces=ghost?.pieces??[],at=(mesh,list,matrixOf)=>{mesh.count=Math.min(list.length,mesh.instanceMatrix.count);for(let i=0;i<mesh.count;i++)mesh.setMatrixAt(i,matrixOf(list[i]));mesh.instanceMatrix.needsUpdate=true};
  const color=!ghost||ghost.ok?'#f6f0e1':'#ff5a36';
  f.ghostPaint.color.set(color);f.plate.material.color.set(color);f.reach.material.color.set(color);f.way.material.color.set(color);
  for(const kind in f.ghosts)at(f.ghosts[kind],pieces.filter(piece=>piece.kind===kind),onSquare);
  at(f.plate,ghost?.plates??[],square=>onSquare({square,dir:0}).multiply(raise));
  at(f.way,pieces.filter(({kind})=>kind==='extractor'),onSquare); // the side junk comes out on
  at(f.reach,ghost?.reach===undefined?[]:[ghost.reach],square=>onGround(squareFrame(square,0)));
  at(f.dots,middle===null?[]:squaresAround(middle),square=>onSquare({square,dir:0}).multiply(raise));
}
const raise=new THREE.Matrix4().makeTranslation(0,2,0);
let dotsAround=null,dotSquares=[];
function squaresAround(middle){
  if(dotsAround!==middle){
    dotsAround=middle;const far=4,step=(square,dir,n)=>{for(let i=0;i<n;i++)square=nextSquare(DATA,square,dir);return square},corner=step(step(middle,2,far),3,far);
    dotSquares=Array.from({length:81},(_,k)=>step(step(corner,0,k%9),1,Math.floor(k/9)));
  }
  return dotSquares;
}

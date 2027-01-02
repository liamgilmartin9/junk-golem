/* Sounds, all made here from simple waves and noise. Browsers, and iPhones most of all, only allow sound after a tap, so nothing is set up before the first one. */
let speaker=null; // {context, out: where sounds go, hiss: a second of noise, sweep: the running sound of sweeping}
let chain=null,pickupAt=-1;

function wakeSound(){
  if(speaker){if(speaker.context.state!=='running')speaker.context.resume?.()?.catch?.(()=>{});return}
  const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
  try{
    const context=new Context(),out=context.createGain(),soft=context.createDynamicsCompressor(); // many sounds at once stay soft
    out.connect(soft);soft.connect(context.destination);
    const hiss=context.createBuffer(1,context.sampleRate,context.sampleRate),wave=hiss.getChannelData(0);
    for(let i=0;i<wave.length;i++)wave[i]=Math.random()*2-1;
    speaker={context,out,hiss,sweep:null};setVolume();context.resume?.()?.catch?.(()=>{});
  }catch(e){speaker=null}
}
for(const type of['pointerdown','pointerup','touchend','click','keydown'])addEventListener(type,wakeSound,true); // iPhones count lifting the finger, not putting it down
addEventListener('visibilitychange',()=>{if(speaker)(document.hidden?speaker.context.suspend?.():speaker.context.resume?.())?.catch?.(()=>{})});
function setVolume(){if(speaker)speaker.out.gain.value=feel.volume**2}
const canSound=()=>speaker&&feel.volume>0&&speaker.context.state==='running';

/* One note. to: the pitch it slides to, wait: seconds from now, lasts: seconds */
function note(pitch,{to=pitch,wait=0,lasts=.12,loud=.2,shape='triangle'}={}){
  if(!canSound())return;
  const {context,out}=speaker,from=context.currentTime+wait,o=context.createOscillator(),g=context.createGain();
  o.type=shape;o.frequency.setValueAtTime(pitch,from);o.frequency.exponentialRampToValueAtTime(to,from+lasts);
  g.gain.setValueAtTime(.0001,from);g.gain.exponentialRampToValueAtTime(loud,from+.006);g.gain.exponentialRampToValueAtTime(.0001,from+lasts);
  o.connect(g);g.connect(out);o.start(from);o.stop(from+lasts+.02);
}
/* A puff of noise around a pitch. */
function puff(pitch,{wait=0,lasts=.1,loud=.2,sharp=1}={}){
  if(!canSound())return;
  const {context,out,hiss}=speaker,from=context.currentTime+wait,s=context.createBufferSource(),f=context.createBiquadFilter(),g=context.createGain();
  s.buffer=hiss;f.type='bandpass';f.frequency.value=pitch;f.Q.value=sharp;
  g.gain.setValueAtTime(loud,from);g.gain.exponentialRampToValueAtTime(.0001,from+lasts);
  s.connect(f);f.connect(g);g.connect(out);s.start(from,Math.random()*.5);s.stop(from+lasts+.02);
}

/* Every quick pickup in a row sounds higher, see src/logic/chain.js. */
function pickupSound(kind){
  const time=performance.now()/1000;chain=nextInChain(DATA,chain,time);
  if(time-pickupAt<.035)return;pickupAt=time; // more at once would only be louder
  const pitch=FEEL.notes[kind]*chainPitch(DATA,chain);
  note(pitch,{to:pitch*1.5,lasts:.09,loud:.16});
  if(JUNK.types[kind].metal)note(pitch*2.76,{lasts:.13,loud:.045,shape:'sine'}); // a bit of a clink
  puff(JUNK.types[kind].metal?3200:900,{lasts:.05,loud:.12});
}
function crunchSound(){for(let i=0;i<4;i++)puff(1400-i*260,{wait:i*.055,lasts:.09,loud:.5,sharp:2});note(170,{to:55,wait:.16,lasts:.28,loud:.5});note(880,{wait:.3,lasts:.2,loud:.1,shape:'sine'})}
function patchSound(loud=1){[0,4,7,12].forEach((step,i)=>note(587*2**(step/12),{wait:i*.07,lasts:.5,loud:.16*loud,shape:'sine'}));puff(5200,{wait:.1,lasts:.5,loud:.05*loud})}
function regionSound(){[0,4,7,12,16,19,24].forEach((step,i)=>note(392*2**(step/12),{wait:i*.11,lasts:.8,loud:.18}))}
/* a squisher sells: the same crunch for all, and then it rattles, hisses or rings with its look */
function sellSound(tier=1){
  if(tier===0)for(let i=0;i<3;i++)puff(2300-i*500,{wait:.1+i*.07,lasts:.05,loud:.3,sharp:4});
  if(tier===2)puff(4200,{wait:.14,lasts:.4,loud:.14});
  if(tier>2)note(60*tier,{to:30*tier,lasts:.3,loud:.16,shape:'sine'});
  if(tier>3)[12,19,24].forEach((step,i)=>note(988*2**(step/12),{wait:.3+i*.05,lasts:.5,loud:.04,shape:'sine'}));
  puff(500,{lasts:.18,loud:.5});note(120,{to:60,lasts:.2,loud:.4});[0,5,9].forEach((step,i)=>note(988*2**(step/12),{wait:.12+i*.06,lasts:.22,loud:.11}))}
/* a new tool: a rush of air up, a fanfare, and the tool's own hum */
function toolSound(tier){
  const {note:hum,shape}=TOOLS[tier].hum;
  puff(400,{lasts:.4,loud:.3});note(180,{to:720,lasts:.35,loud:.16,shape:'sawtooth'});
  [0,4,7,12,16].forEach((step,i)=>note(523*2**(step/12),{wait:.32+i*.09,lasts:.7,loud:.17}));
  if(hum)note(hum,{to:hum*1.5,wait:.3,lasts:1.1,loud:.14,shape});
}
function buySound(){note(660,{to:990,lasts:.12,loud:.14});note(1320,{wait:.07,lasts:.14,loud:.07,shape:'sine'})}
function bigSound(){[0,7,12].forEach((step,i)=>note(523*2**(step/12),{wait:i*.08,lasts:.4,loud:.16}))}
/* a new look: parts clank on one after another, then a chord that is fuller for a better look */
function newLookSound(tier){
  for(let i=0;i<5;i++){puff(1500+(i%3)*700,{wait:i*.13,lasts:.06,loud:.4,sharp:3});note(210+i*45,{to:150+i*30,wait:i*.13,lasts:.09,loud:.16,shape:'square'})}
  [0,7,12,16,19].slice(0,tier+1).forEach((step,i)=>note(440*2**(step/12),{wait:.7+i*.05,lasts:.6,loud:.13}));puff(5600,{wait:.7,lasts:.4,loud:.08});
}
/* The soft hum of a look that has one (`hum` in data/lookladder.json), louder close by. share: how close, from 0 to 1. */
function humSound(hum,share){
  if(!speaker)return;const {context,out}=speaker,loud=hum&&canSound()?hum.loud*share:0;
  if(loud&&!speaker.hum){
    const o=context.createOscillator(),soft=context.createBiquadFilter(),g=context.createGain();
    o.type='sawtooth';o.frequency.value=hum.pitch;soft.type='lowpass';soft.frequency.value=240;g.gain.value=0;o.connect(soft);soft.connect(g);g.connect(out);o.start();speaker.hum={o,g};
  }
  if(speaker.hum){const {o,g}=speaker.hum,now=context.currentTime;if(loud){o.frequency.setTargetAtTime(hum.pitch,now,.3);g.gain.setTargetAtTime(loud,now,.2)}else{speaker.hum=null;g.gain.setTargetAtTime(0,now,.1);o.stop(now+.6)}}
}
function milestoneSound(){[0,5,9,12].forEach((step,i)=>note(659*2**(step/12),{wait:i*.06,lasts:.35,loud:.13,shape:'sine'}))}
function padSound(){for(let i=0;i<3;i++)puff(700-i*120,{wait:i*.12,lasts:.1,loud:.5,sharp:2});note(140,{to:280,wait:.36,lasts:.3,loud:.35});note(988,{wait:.5,lasts:.3,loud:.1})}
function handOverSound(){note(330,{to:220,lasts:.14,loud:.25,shape:'square'});note(440,{to:660,wait:.14,lasts:.14,loud:.12,shape:'square'});puff(600,{lasts:.12,loud:.4})}
function layerSound(){note(196,{to:262,lasts:.22,loud:.16});puff(380,{lasts:.28,loud:.25})}
function partSound(){[0,7,12,19,24].forEach((step,i)=>note(740*2**(step/12),{wait:i*.07,lasts:.55,loud:.14,shape:'sine'}));puff(6400,{lasts:.5,loud:.07})}
function engineStart(){for(let i=0;i<3;i++)note(70+i*12,{to:58,wait:i*.11,lasts:.1,loud:.25,shape:'square'});note(60,{to:130,wait:.34,lasts:.4,loud:.22,shape:'sawtooth'})}
/* The putter of the engine while driving: higher with speed. share: of its top speed, or less than 0 when nobody drives. */
function engineSound(share){
  if(share>=0&&!canSound()||!speaker)return;
  const {context,out}=speaker;
  if(share>=0){
    if(!speaker.engine){
      const o=context.createOscillator(),beat=context.createOscillator(),f=context.createBiquadFilter(),g=context.createGain(),deep=context.createGain();
      o.type='sawtooth';o.frequency.value=48;beat.type='square';beat.frequency.value=11;deep.gain.value=.03;f.type='lowpass';f.frequency.value=420;g.gain.value=0;
      o.connect(f);f.connect(g);beat.connect(deep);deep.connect(g.gain);g.connect(out);o.start();beat.start();speaker.engine={o,beat,f,g};
    }
    const {o,beat,f,g}=speaker.engine,now=context.currentTime;
    o.frequency.setTargetAtTime(48+62*share,now,.08);beat.frequency.setTargetAtTime(11+16*share,now,.08);f.frequency.setTargetAtTime(300+700*share,now,.1);g.gain.setTargetAtTime(.05+.05*Math.min(1,share),now,.1);
  }else if(speaker.engine){const {o,beat,g}=speaker.engine;speaker.engine=null;g.gain.setTargetAtTime(0,context.currentTime,.08);o.stop(context.currentTime+.5);beat.stop(context.currentTime+.5)}
}
/* the hum of the tool in hand, with a soft rush of air, while sweeping */
function sweepSound(on){
  if(on&&!canSound()||!speaker)return;
  const {context,out,hiss}=speaker;
  if(on&&!speaker.sweep){
    const s=context.createBufferSource(),f=context.createBiquadFilter(),g=context.createGain();
    const {note:hum,pitch,shape}=TOOLS[toolNow()].hum;
    s.buffer=hiss;s.loop=true;f.type='bandpass';f.frequency.value=pitch;f.Q.value=.8;g.gain.value=0;g.gain.setTargetAtTime(.13,context.currentTime,.06);
    s.connect(f);f.connect(g);g.connect(out);s.start();
    // Every tool but bare hands hums at its own pitch.
    let o=null;if(hum){const low=context.createGain();o=context.createOscillator();o.type=shape;o.frequency.value=hum;low.gain.value=.16;o.connect(low);low.connect(g);o.start()}
    speaker.sweep={s,g,o};
  }else if(!on&&speaker.sweep){const {s,g,o}=speaker.sweep;speaker.sweep=null;o?.stop(context.currentTime+.4);g.gain.setTargetAtTime(0,context.currentTime,.05);s.stop(context.currentTime+.4)}
}

/* how the game feels on this device: shaking, sound, motion and the camera (src/logic/settings.js reads and checks them). Not part of the save. */
let feel=(()=>{
  let stored=null;try{stored=JSON.parse(localStorage.getItem('junk-golem-feel'))}catch(e){}
  return readSettings(DATA,stored,matchMedia('(prefers-reduced-motion: reduce)').matches);
})();
function showSettings(){
  $('shakeSlider').value=Math.round(feel.shake*100);$('volumeSlider').value=Math.round(feel.volume*100);$('calmBox').checked=feel.calm;
  $('shakeText').textContent=feel.calm?'Off':Math.round(feel.shake*100)+'%';$('volumeText').textContent=feel.volume?Math.round(feel.volume*100)+'%':'Off';
  $('shakeSlider').disabled=feel.calm;
  $('followBox').checked=feel.follow;$('followSlider').value=Math.round(feel.followSpeed*100);$('followText').textContent=Math.round(feel.followSpeed*100)+'%';$('followSlider').disabled=!feel.follow;
  document.body.classList.toggle('calm',feel.calm);
}
function changeFeel(change){
  feel=readSettings(DATA,{...feel,...change});showSettings();setVolume();
  try{localStorage.setItem('junk-golem-feel',JSON.stringify(feel))}catch(e){}
}
$('shakeSlider').oninput=()=>{changeFeel({shake:$('shakeSlider').value/100})};
$('shakeSlider').onchange=()=>nudge(FEEL.shake.patch); // so you see what you chose
$('volumeSlider').oninput=()=>{changeFeel({volume:$('volumeSlider').value/100});pickupSound('can')};
$('calmBox').onchange=()=>changeFeel({calm:$('calmBox').checked});
$('followBox').onchange=()=>changeFeel({follow:$('followBox').checked});
$('followSlider').oninput=()=>changeFeel({followSpeed:$('followSlider').value/100});
$('settingsBtn').onclick=()=>{showSettings();$('settings').classList.add('on')};
$('closeSettings').onclick=()=>$('settings').classList.remove('on');
$('settings').addEventListener('click',e=>{if(e.target.id==='settings')$('settings').classList.remove('on')});
{const{least,most}=VIEW.follow.slider;$('followSlider').min=least*100;$('followSlider').max=most*100}
showSettings();

/* save files and the backup slot */
let backup=null; // {why, at, save}: the game as it was before importing, restoring or starting over
const SAVE_VERSION=1;
const SAVE_MAX={cubes:Number.MAX_SAFE_INTEGER,cargo:Number.MAX_SAFE_INTEGER,scoop:topLevel('scoop'),belly:topLevel('belly'),wheels:topLevel('wheels'),squish:topLevel('squish'),helpers:topLevel('helper'),wind:topLevel('wind'),magnet:topLevel('magnet'),px:W,py:H,done:1,seen:1};
function validSave(d){
  if(!d||typeof d!=='object')return false;
  const whole=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
  return Object.keys(SAVE_MAX).every(k=>whole(d[k],SAVE_MAX[k]))&&whole(d.slots,UP.belly.capacity[d.belly])
    &&typeof d.alive==='string'&&d.alive.length===junk.length&&/^[01]+$/.test(d.alive);
}
const exportSave=()=>JSON.stringify({game:'junk-golem',version:SAVE_VERSION,save:pack()});
/* returns {save} or {problem: what went wrong, in plain words} */
function readImport(text){
  text=text.trim();
  if(!text)return{problem:'Nothing to load yet. Paste your save text in the box first.'};
  let d;
  try{d=JSON.parse(text)}catch(e){return{problem:'That isn\'t a Junk Golem save, or part of it is missing. Copy all of it and try again.'}}
  if(!d||d.game!=='junk-golem')return{problem:'That isn\'t a Junk Golem save.'};
  if(d.version>SAVE_VERSION)return{problem:'That save is from a newer version of the game. Update this game, then try again.'};
  if(d.version!==SAVE_VERSION||!validSave(d.save))return{problem:'That save is damaged, so it can\'t be loaded.'};
  const save={};for(const k in fresh())save[k]=d.save[k];
  return{save};
}
const describe=d=>Math.floor((1-d.alive.replaceAll('0','').length/d.alive.length)*100)+'% green, '+d.cubes+' cubes';
function hasProgress(d){const f=fresh();return d.alive.includes('0')||Object.keys(f).some(k=>!['alive','px','py','seen'].includes(k)&&d[k]!==f[k])}
/* An empty new game is not worth keeping, so it never pushes out a real backup.
   Returns a warning if the browser can't store the backup for later. */
function keepBackup(why){
  const d=pack();if(!hasProgress(d))return'';
  backup={why,at:Date.now(),save:d};
  try{localStorage.setItem('junk-golem-backup',JSON.stringify(backup))}
  catch(e){if(!window.claude?.hot?.snapshot)return' This browser can\'t store the backup, so it only lasts until you close the game.'}
  return'';
}
function saveMsg(msg){$('saveMsg').textContent=msg}
function renderBackup(){
  $('restore').disabled=!backup;
  $('backupInfo').textContent=backup?describe(backup.save)+'. Kept before '+backup.why+', '+new Date(backup.at).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})+'.'
    :'No backup yet. One is kept for you whenever you load a save or start over.';
}
function replaceGame(d,why,done){
  const warning=keepBackup(why);
  applySave(d);save();renderBackup();
  saveMsg(done+' '+describe(d)+'.'+warning);
}
function importSave(text){
  const r=readImport(text);
  if(r.problem){saveMsg(r.problem+' Your current game hasn\'t changed.');return}
  $('saveText').value='';
  replaceGame(r.save,'loading a save','Save loaded:');
}
$('savesBtn').onclick=()=>{saveMsg('');renderBackup();$('saves').classList.add('on')};
$('closeSaves').onclick=()=>$('saves').classList.remove('on');
$('saves').addEventListener('click',e=>{if(e.target.id==='saves')$('saves').classList.remove('on')});
$('exportFile').onclick=()=>{
  const a=document.createElement('a'),t=new Date(),two=n=>String(n).padStart(2,'0');
  a.href=URL.createObjectURL(new Blob([exportSave()],{type:'application/json'}));
  a.download='junk-golem-save-'+t.getFullYear()+'-'+two(t.getMonth()+1)+'-'+two(t.getDate())+'.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  saveMsg('Save file made. If nothing downloads, use Copy as text.');
};
$('copyText').onclick=async()=>{
  const text=exportSave();
  try{await navigator.clipboard.writeText(text);saveMsg('Copied. Paste it somewhere safe, like Notes or a message to yourself.')}
  catch(e){
    const t=$('saveText');t.value=text;t.focus();t.select();
    let ok=false;try{ok=document.execCommand('copy')}catch(e){}
    saveMsg(ok?'Copied. Paste it somewhere safe, like Notes or a message to yourself.':'Your save text is in the box below. Select all of it and copy it.');
  }
};
$('importText').onclick=()=>importSave($('saveText').value);
$('pickFile').onclick=()=>$('saveFile').click();
$('saveFile').onchange=async()=>{
  const f=$('saveFile').files[0];if(!f)return;
  if(f.size>100000){saveMsg('That file is too big to be a Junk Golem save. Your current game hasn\'t changed.');$('saveFile').value='';return}
  let text;
  try{text=await f.text()}catch(e){saveMsg('That file couldn\'t be opened. Your current game hasn\'t changed.');return}
  finally{$('saveFile').value=''}
  importSave(text);
};
$('restore').onclick=()=>{if(backup)replaceGame(backup.save,'restoring a backup','Backup restored:')};

function pack(){S.alive=junk.map(j=>j.alive?1:0).join('');S.px=Math.round(p.x);S.py=Math.round(p.y);return JSON.parse(JSON.stringify(S))}
function save(){const d=pack();try{localStorage.setItem('junk-golem-v1',JSON.stringify(d))}catch(e){}}

/* put a save into the running game */
function applySave(d){
  S=Object.assign(fresh(),d||{});
  if(S.alive&&S.alive.length===junk.length)junk.forEach((j,i)=>j.alive=S.alive[i]==='1'?1:0);
  p={x:S.px,y:S.py,a:0};hs=[];lastZone=-1;rain=0;
  countZones();cleared=zoneLeft.map(n=>n===0?1:0);
  syncHelpers();hud();renderShop();
}

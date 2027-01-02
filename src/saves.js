/* storing saves, save files and the backup slot (src/logic/save-format.js reads and checks them) */
let backup=null; // {why, at, save}: the game as it was before importing, restoring or starting over
/* An empty new game is not worth keeping, so it never pushes out a real backup.
   Returns a warning if the browser can't store the backup for later. */
function keepBackup(why){
  const d=packSave(G);if(!hasProgress(DATA,d))return'';
  backup={why,at:Date.now(),save:d};
  try{localStorage.setItem('junk-golem-backup',JSON.stringify(backup))}
  catch(e){if(!window.claude?.hot?.snapshot)return' This browser can\'t store the backup, so it only lasts until you close the game.'}
  return'';
}
function saveMsg(msg){$('saveMsg').textContent=msg}
function renderBackup(){
  $('restore').disabled=!backup;
  $('backupInfo').textContent=backup?describeSave(DATA,backup.save)+'. Kept before '+backup.why+', '+new Date(backup.at).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})+'.'
    :'No backup yet. One is kept for you whenever you load a save or start over.';
}
function replaceGame(d,why,done){
  const warning=keepBackup(why);
  applySave(d);save();renderBackup();
  saveMsg(done+' '+describeSave(DATA,d)+'.'+warning);
}
function importSave(text){
  const r=readImport(DATA,text,G.junk.length);
  if(r.problem){saveMsg(r.problem+' Your current game hasn\'t changed.');return}
  $('saveText').value='';
  replaceGame(r.save,'loading a save','Save loaded:');
}
$('savesBtn').onclick=()=>{saveMsg('');renderBackup();$('saves').classList.add('on')};
/* An old save that was just loaded goes through the character creator when this closes, so its message can be read first. */
function closeSaves(){$('saves').classList.remove('on');if(!G.save.made){$('shop').classList.remove('on');creatorIfNew()}}
$('closeSaves').onclick=closeSaves;
$('saves').addEventListener('click',e=>{if(e.target.id==='saves')closeSaves()});
$('exportFile').onclick=()=>{
  const a=document.createElement('a'),t=new Date(),two=n=>String(n).padStart(2,'0');
  a.href=URL.createObjectURL(new Blob([exportSave(packSave(G))],{type:'application/json'}));
  a.download='junk-golem-save-'+t.getFullYear()+'-'+two(t.getMonth()+1)+'-'+two(t.getDate())+'.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  saveMsg('Save file made. If nothing downloads, use Copy as text.');
};
$('copyText').onclick=async()=>{
  const text=exportSave(packSave(G));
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
  if(f.size>1000000){saveMsg('That file is too big to be a Junk Golem save. Your current game hasn\'t changed.');$('saveFile').value='';return}
  let text;
  try{text=await f.text()}catch(e){saveMsg('That file couldn\'t be opened. Your current game hasn\'t changed.');return}
  finally{$('saveFile').value=''}
  importSave(text);
};
$('restore').onclick=()=>{if(backup)replaceGame(backup.save,'restoring a backup','Backup restored:')};

function save(){const d=packSave(G);try{localStorage.setItem('junk-golem-v1',JSON.stringify(d))}catch(e){}}

/* put a save into the running game */
function applySave(d){
  closeBuild();
  G=loadSave(DATA,G,d);G={...G,save:{...G.save,zoom:Math.round(limitZoom(G.save.zoom))}};
  rain=0;resetPatches();resetLooks();lookAhead();G={...G,region:regionAt(DATA,G.player.at)};hud();showFactoryButtons();renderShop();
}

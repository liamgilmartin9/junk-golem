/* For checking the looks: ?looks in the address adds buttons that step everything on the look ladder through its looks, without changing the game or the save. "Sheet" shows all of them side by side, also as black outlines. */
function startLooksDebug(){
  const bar=document.createElement('div'),ids=Object.keys(LADDER_ITEMS);let item=0;bar.id='looksBar';
  const to=step=>{const id=ids[item];all=looksOf(DATA,id).map(({tier})=>tier),now=all.indexOf(lookGoal(id));looksForced[id]=all[Math.max(0,Math.min(all.length-1,now+step))];show()},show=()=>{bar.querySelector('[data-do=item]').textContent=LADDER_ITEMS[ids[item]].name+': '+tierName(lookGoal(ids[item]))};
  const acts={less:()=>to(-1),item:()=>{item=(item+1)%ids.length;show()},more:()=>to(1),sheet:showLooksSheet};
  bar.innerHTML='<button type="button" data-do="less" aria-label="Look before">&minus;</button><button type="button" data-do="item"></button><button type="button" data-do="more" aria-label="Next look">+</button><button type="button" data-do="sheet">Sheet</button>';
  bar.addEventListener('click',e=>acts[e.target.closest('button')?.dataset.do]?.());
  $('hud3').append(bar);show();
}
function showLooksSheet(){
  const sheet=document.createElement('div');sheet.id='looksSheet';
  sheet.innerHTML=Object.keys(LADDER_ITEMS).map(id=>'<h2>'+LADDER_ITEMS[id].name+'</h2>'+[false,true].map(black=>'<div>'+looksOf(DATA,id).map(({tier})=>[LOOKS_LADDER.tiers[tier].name,tier]).map(([name,tier])=>'<figure><img src="'+lookPicture(id,tier,{black,size:360})+'" alt="'+name+'">'+(black?'':name)+'</figure>').join('')+'</div>').join('')).join('')+'<button type="button">Close</button>';
  sheet.addEventListener('click',e=>{if(e.target.closest('button'))sheet.remove()});document.body.append(sheet);
}

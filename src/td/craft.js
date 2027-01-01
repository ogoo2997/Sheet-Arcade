// Recipes describe requirements. Only the engine can validate a particular set
// of pieces and commit it, after the player picks the destination and materials.
function craftSpec(id){
 if(typeof id!=='string'||!/^([rb])\.(0|[1-9]\d?)$/.test(id))return null;
 const index=Number(id.slice(2)),plate=id[0]==='b';
 const recipe=(plate?Forge.patterns:TD.recipes)[index];
 if(!recipe)return null;
 return {id,index,plate,recipe,title:plate?slabTitle(recipe):tag(recipe)}
}
function materialState(spec){
 const {plate,recipe}=spec;
 const pool=plate?g.draft.slice():g.towers.concat(g.draft);
 // Reserve exact materials before assigning any higher-grade matches.
 const matches=recipe.needs.map((type,i)=>{
  const level=recipe.grades?.[i]||0;
  const exact=pool.findIndex(t=>t.type===type&&(!level||level===t.level));
  const matched=exact<0?null:pool.splice(exact,1)[0];
  return {type,level,status:matched?'match':'missing',matched}
 });
 const spare=pool.slice().sort((a,b)=>a.level-b.level);
 for(const m of matches.filter(m=>!m.matched&&m.level).sort((a,b)=>b.level-a.level)){
  const i=spare.findIndex(t=>t.type===m.type&&t.level>m.level&&!t.mastery);
  if(i>=0){m.alternate=spare.splice(i,1)[0];m.status='high'}
 }
 if(plate)for(const m of matches.filter(m=>m.status==='missing')){
  const i=spare.findIndex(t=>t.type===m.type&&t.level<m.level);
  if(i>=0){m.alternate=spare.splice(i,1)[0];m.status='low'}
 }
 const count=matches.filter(m=>m.matched).length;
 const ready=canEdit()&&count===matches.length&&(g.phase==='pick'||(!plate&&matches.every(m=>!isDraft(m.matched))));
 return {matches,count,ready}
}
const formatPart=m=>isPlay()&&m.level?gemCode(m):towerName(m.type)+(m.level?' '+rank(m.level):'');
function materialChips(matches){
 return matches.map(m=>{
  const state=m.status==='match'?'齊':m.status==='high'?'可降':m.status==='low'?'偏低':'缺';
  const label=towerName(m.type)+(m.level?' '+rank(m.level):'')+(m.matched?'　'+pos(m.matched):m.alternate?'　現有 '+formatPart(m.alternate)+' · '+pos(m.alternate):'');
  return '<span class="cutChip '+m.status+'" title="'+label+'">'+jewel(m.type,15)+formatPart(m)+'<em>'+state+'</em></span>'
 }).join('')
}
function watchSummary(){
 const spec=craftSpec(g.watch);
 if(!spec)return '';
 const {matches,count,ready}=materialState(spec);
 return btn('cut:watchView','',icon('flag',15)+'<b>'+spec.title+'</b><small>'+(ready?'可製作':count+' / '+matches.length)+'</small><span class="cutParts">'+materialChips(matches)+'</span>','cutWatch')
}
function slateShortcut(){
 const count=g.phase==='pick'?Forge.patterns.filter((_,i)=>materialState(craftSpec('b.'+i)).ready).length:0;
 return btn('lab:slab','batch',word('本批加工','石板配方')+'　B'+(count?'　·　可製作 '+count:''),'wideBtn '+(count?'enhance':''))
}
function specControls(spec,state){
 const on=g.watch===spec.id;
 const missing=state.matches.filter(m=>m.status!=='match');
 const cuttable=missing.length&&missing.every(m=>m.status==='high')&&trimChoices(spec).length;
 const absent=missing.filter(m=>m.status!=='high').length;
 const text=state.ready?'選擇位置':cuttable?'調整等級':absent?'缺 '+absent+' 顆':missing.length?'待調整':canEdit()?'待取滿':'整備時開放';
 return '<div class="cutControls">'+btn('cut:watch:'+spec.id,'',on?'已標記':'標記',on?'marked':'','aria-pressed="'+on+'"')+
 btn((cuttable?'cut:lowerFor:':'cut:choose:')+spec.id,'',text,state.ready?'primary':cuttable?'marked':'pending',disabled(!state.ready&&!cuttable))+'</div>'
}
function gemRecipeRow(spec){
 const state=materialState(spec),r=spec.recipe;
 return '<div class="cutRow gemLine '+(state.ready?'complete':'')+'">'+btn('lab:skill:'+r.type,'',jewel(r.type,25)+'<span><b>'+spec.title+'</b><small>'+descOf(r.type)+'</small></span>','cutName gemJump','title="'+word('查品種','查技能')+'　'+towerName(r.type)+'"')+
 '<div class="cutParts">'+materialChips(state.matches)+'</div>'+specControls(spec,state)+'</div>'
}
function matchGroups(){
 const group=new Map();
 for(const t of g.towers.concat(g.phase==='pick'?g.draft:[])){
  if(t.level>=6)continue;
  const id='p.'+t.type+'.'+t.level;
  if(!group.has(id))group.set(id,[]);
  group.get(id).push(t)
 }
 return [...group].filter(([,list])=>list.length>=2)
}
function gemsPage(){
 const groups=canEdit()?matchGroups():[];
 const rows=groups.map(([id,list])=>{
  const t=list[0],quad=list.length>=4&&t.level<=4;
  return '<div class="cutRow complete"><div class="cutName">'+jewel(t.type,24)+'<b>'+tag(t)+' × '+list.length+'</b></div><div>兩顆 → '+rank(t.level+1)+(quad?'　／　四顆 → '+rank(t.level+2):'')+'</div>'+
  btn('cut:choose:'+id,'','選擇位置','primary')+'</div>'
 }).join('');
 const variants=TD.recipes.map((_,i)=>craftSpec('r.'+i)).filter(v=>catalogType<0||(catalogType<8?v.recipe.needs.includes(catalogType):v.recipe.type===catalogType));
 const current=variants.filter(v=>materialState(v).ready);
 const group=(l,title)=>headline(title,l.length+' 組　·　品種與等級須完全相符')+l.map(gemRecipeRow).join('');
 return recipeToolbar()+'<p class="labHint">'+word('所有複合品項皆從 Ⅲ 起算，可混用本批與已保留的材料。','配方均合出未升級的 Ⅲ 階塔。點塔名看技能，點材料代碼查用途，數字代表等級。')+'只用已保留的材料合成，不占本批名額。</p>'+
 (catalogType<0&&groups.length?headline('同級合成',groups.length+' 組')+rows:'')+
 (isPlay()?'<div class="gemKey">'+gemLetters.map((code,i)=>atlasTab('lab:recipe:'+i,'<b>'+code+'</b>'+towerName(i),catalogType===i)).join('')+'</div>':'')+
 '<p class="cutGuide">同種同級兩顆升一階，四顆升兩階。多個同色材料要分別備齊。可手動降級，按「標記」在側欄追蹤材料。</p>'+
 (current.length?group(current,'已備齊的複合配方'):'')+
 (variants.length>current.length?group(variants.filter(v=>!current.includes(v)),word('複合配方','合成塔　·　未升級')):'')+
 headline(word('品種說明','基礎寶石'),'抽取 Ⅰ–Ⅴ　／　合成上限 Ⅵ')+
 (isPlay()?'<p class="cutGuide">'+arr(6,i=>rank(i+1)+' '+gradeNames[i+1]).join('　')+'</p>':'')+
 '<div class="basicIndex">'+TD.types.slice(0,8).map((t,i)=>'<div>'+jewel(i,22)+'<div><b>'+towerName(i)+(isPlay()?' · '+gemLetters[i]:'')+'</b><small>'+descOf(i)+'</small></div></div>').join('')+'</div>'
}
function slateRows(specs){
 const groups=new Map();
 for(const spec of specs){
  const id=spec.recipe.slab;
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(spec)
 }
 return [...groups].map(([id,list])=>{
  const s=Forge.slabs[id],preview=list[0].recipe;
  const intro='<div class="slateIntro"><div>'+stamp(s)+'<b>'+slabName(s)+'</b><span>'+slabNumbers(preview)+'</span></div>'+
   (isPlay()?'<small>'+slabSkill(preview)+'</small>':'')+'</div>';
  return intro+list.map(spec=>{
   const state=materialState(spec);
   return '<div class="cutRow slateRow '+(state.ready?'complete':'')+'"><div class="slateCount">備齊 '+state.count+' / '+state.matches.length+'</div>'+
    '<div class="cutParts">'+materialChips(state.matches)+'</div>'+specControls(spec,state)+'</div>'
  }).join('')
 }).join('')
}
function slabPage(){
 const stones=g.rocks.filter(Forge.engraved);
 const hand=arr(5,i=>{
  const t=g.draft[i];
  return t?'<span title="'+pos(t)+'　'+tag(t)+'">'+jewel(t.type,18)+formatPart(t)+'</span>':'<span class="noSlot">—</span>'
 }).join('');
 const patterns=Forge.patterns.map((_,i)=>craftSpec('b.'+i));
 const current=patterns.filter(v=>materialState(v).ready),remaining=patterns.filter(v=>!current.includes(v));
 const inventory=stones.map(r=>btn('lab:locate:'+key(r.x,r.y),'',stamp(Forge.slabs[r.slab])+pos(r)+'　'+slabTitle(r),r===selection?'pinned':'')).join('');
 const threshold=g.quality<2?word('品管升到 2 級才會出現 Ⅲ 階樣品。','品質升到 2 才有機會抽到 Ⅲ 階寶石。'):'';
 const rule=word('從本批五筆中選出指定的 Ⅲ 階與 Ⅱ 階樣品，保留其中一格製作模組，其餘四格封存。','從當波五顆中湊齊指定的 Ⅲ 階和 Ⅱ 階各一顆。選其中一格製作石板，其餘四格變石牆。');
 return plateTabs(false)+'<p class="labHint">'+threshold+rule+'</p>'+
 headline(word('本批取樣','本波寶石')+'　'+g.draft.length+' / 5',current.length?'可製作 '+current.length+' 項':g.phase==='pick'?'本批無符合配方':'取滿五顆後可選擇位置')+
 '<div class="cutHand">'+hand+'</div>'+slateRows(current)+
 (inventory?headline(word('現有模組','現有石板')+'　'+stones.length,'點選查看')+'<div class="slabIndex">'+inventory+'</div>':'')+
 '<p class="cutGuide">'+word('等級偏高時，取滿後可手動調降。','代碼的字母代表品種，數字代表等級。等級偏高時可手動調降。不同配方製作的同名石板，效果相同。')+'按「標記」追蹤材料。</p>'+
 (remaining.length?headline(current.length?'其他配方':'全部配方',remaining.length+' 組　·　'+word('本批數值','本波數值'))+slateRows(remaining):'')
}
function offerList(t,filter='all'){
 const isSlate=filter==='slates'||filter.startsWith('b.');
 const raw=isSlate?TD.slabOptions(g,t):TD.options(g,t);
 return raw.map((o,index)=>({o,index,isSlate})).filter(({o})=>{
  if(filter==='all'||filter==='slates')return true;
  if(isSlate)return 'b.'+o.patternIndex===filter;
  if(o.kind==='recipe')return 'r.'+o.recipeIndex===filter;
  return 'p.'+t.type+'.'+t.level===filter
 })
}
function chooseAnchor(id){
 const spec=craftSpec(id),plate=spec?.plate;
 const pool=plate?g.draft:g.towers.concat(g.draft);
 const valid=pool.filter(t=>offerList(t,id).length);
 if(!valid.length)return;
 const buttons=valid.map(t=>btn('cut:at:'+id+':'+key(t.x,t.y),'',jewel(t.type,23,t.evolved)+'<span><b>'+pos(t)+'　'+tag(t)+'</b><small>'+(isDraft(t)?'本批':'已保留')+'</small></span>'+icon('right',15))).join('');
 popup(spec?spec.title:'同級合成','<p>請自行選擇成品保留在哪一個材料格。下一步可核對消耗清單。</p><div class="cutChoices">'+buttons+'</div><div class="endactions">'+btn(plate?'lab:slab':'lab:gems','left','返回配方')+'</div>','wide labSelect')
}
function optionsBox(filter='all',page=0){
 const t=selection,list=offerList(t,filter);if(!list.length)return;
 const isSlate=list[0].isSlate,offset=page*8;
 const html=list.slice(offset,offset+8).map(({o,index})=>{
  const label=isSlate?slabTitle(o):tag(o);
  const action=isSlate?'cut:cast:'+index:'combine:'+index;
  const kind=isSlate?word('本批加工','石板'):{pair:'二合一',quad:'四合一',recipe:'複合'}[o.kind];
  const s=Forge.slabs[o.slab];
  const info=isSlate?slabNumbers(o)+(isPlay()?'<br>'+slabSkill(o):''):traitOf(o);
  const use=o.parts.some(isDraft);
  const parts=o.parts.map(a=>'<span>'+jewel(a.type,16,a.evolved)+pos(a)+' '+(isPlay()&&a.type<8?gemCode(a)+' '+towerName(a.type):tag(a))+(a===t?' · 留':isDraft(a)?' · 本批':' · 成品')+'</span>').join('');
  return '<button class="offer" data-action="'+action+'"><span class="offername">'+(s?stamp(s):jewel(o.type,26,o.evolved))+'<span><b>'+label+'</b><small>'+info+'</small></span>'+chip(kind)+'</span><span class="parts">'+parts+'</span><span class="cutCommit">'+(use?word('本批其他格位封存','本批其他格位變為石牆'):'僅消耗上列成品，保留本批名額')+'　·　確認製作 '+icon('right',13)+'</span></button>'
 }).join('');
 const pager=list.length>8?btn('cut:page:'+filter+':'+(page-1),'left','上一頁','',disabled(page===0))+btn('cut:page:'+filter+':'+(page+1),'right','下一頁','',disabled(offset+8>=list.length)):'';
 popup('合成確認　·　'+pos(t),'<p>成品留在 <b>'+pos(t)+'</b>。點選下列方案會立即消耗材料。'+(isSlate?word('這次會用掉整批五筆，不能另外保留樣品。','這次製作會用掉整批五顆，不能另外保留一顆。'):word('其餘格位封存。','其餘被消耗的成品將變為石牆。'))+'</p>'+html+'<div class="endactions">'+pager+btn('close','','取消')+'</div>','wide labSelect')
}
// Offer only player-owned candidates, and leave all grade changes to an
// explicit click. Recheck the live board so stale recipes cannot consume a gem.
function trimChoices(spec){
 if(!spec||!canEdit()||(spec.plate&&g.phase!=='pick'))return [];
 const pool=spec.plate?g.draft:g.towers.concat(g.draft);
 const {matches}=materialState(spec),items=[];
 for(const m of matches){
  if(m.status!=='high')continue;
  for(const t of pool){
   if(t.type!==m.type||t.level<=m.level||!TD.canDowngrade(g,t)||items.some(o=>o.t===t&&o.level===m.level))continue;
   const copies=pool.filter(p=>p.type===t.type&&p.level===t.level).length;
   const reserved=matches.filter(x=>x.type===t.type&&x.level===t.level).length;
   if(copies>reserved)items.push({t,level:m.level})
  }
 }
 return items
}
function trimBox(id){
 const spec=craftSpec(id),candidates=trimChoices(spec);
 if(!candidates.length)return;
 const buttons=candidates.map(({t,level})=>btn('cut:trim:'+id+':'+key(t.x,t.y)+':'+level,'',jewel(t.type,22)+'<span><b>'+pos(t)+'　'+tag(t)+' → '+rank(level)+'</b><small>'+(isDraft(t)?'本批樣品':'既有成品')+'　·　確認降級</small></span>')).join('');
 popup('調整材料　·　'+spec.title,'<p>選一顆材料降至配方指定的等級，不會自動合成。降級不退還費用，下一步操作前可按 Ctrl + Z 復原。</p><div class="cutChoices">'+buttons+'</div><div class="endactions">'+btn(spec.plate?'lab:slab':'lab:gems','left','返回配方')+'</div>','wide labSelect')
}
function cutAction(action,id,k,grade){
 if(action==='view'){
  const t=g.rocks.find(r=>r.slab!=null&&key(r.x,r.y)===+id);if(t)inspect(t);return
 }
 if(action==='watchView'||action==='watch'){
  const spec=craftSpec(action==='watchView'?g.watch:id);if(!spec)return;
  if(action==='watch'){if(g.watch===id)delete g.watch;else g.watch=id;refresh()}
  if(action==='watchView'&&!spec.plate)catalogType=spec.recipe.type;
  const note=action==='watch'?(g.watch?'已標記　'+spec.title:'已解除標記'):'';
  return openLab(spec.plate?'slab':'gems',note,action==='watch')
 }
 if(!canEdit())return;
 if(action==='choose')return chooseAnchor(id);
 if(action==='lowerFor')return trimBox(id);
 if(action==='trim'){
  const spec=craftSpec(id);
  const candidate=trimChoices(spec).find(a=>key(a.t.x,a.t.y)===+k&&(!grade||a.level===+grade));
  if(!candidate)return;
  const {t,level}=candidate,before=snapshot();
  while(t.level>level)if(!TD.downgrade(g,t))return;
  g.memo=before;refresh();openLab(spec.plate?'slab':'gems',pos(t)+' 已降為 '+tag(t)+'。其他材料與保留名額不變。');return
 }
 if(action==='at'){
  const t=g.towers.concat(g.draft).find(t=>key(t.x,t.y)===+k);
  if(t&&offerList(t,id).length){inspect(t);optionsBox(id)}return
 }
 if(action==='page')return optionsBox(id,+k);
 if(action==='plates'&&isDraft(selection))return optionsBox('slates');
 if(action==='cast'&&isDraft(selection)){
  const o=TD.slabOptions(g,selection)[+id],before=snapshot();
  if(!o||!TD.castSlab(g,selection,o))return;
  g.memo=g.prePick=before;
  const r=anyAt(selection.x,selection.y);dialog.close();resetPointer();refresh();
  toast('已製作 '+slabTitle(r)+'　·　'+pos(r));return
 }
 if(action==='lower'&&TD.canDowngrade(g,selection)){
  const before=snapshot();if(!TD.downgrade(g,selection))return;
  g.memo=before;refresh();toast('已調整為 '+tag(selection)+'　·　Ctrl + Z 復原')
 }
}

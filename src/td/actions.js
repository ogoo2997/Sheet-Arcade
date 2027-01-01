function findCell(text){
 const s=text.trim().toUpperCase().match(/^([A-Z]{1,2})([1-9][0-9]?)$/);
 if(!s)return null;
 const x=[...s[1]].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1,y=Number(s[2])-3;
 return x>=0&&x<TD.W&&y>=0&&y<TD.H?{x,y}:null
}
function jump(value){
 if(cover)return;
 const p=findCell(value);
 if(!p){toast('請輸入 A3 到 AK33 之間的庫位');return}
 board.focus({preventScroll:true});hover=null;focusCell=p;
 if(selection){selection=null;refresh(false)}else{highlightCell();formula();paint()}
 ensureVisible(p)
}
function palette(){
 const choices=cover?[['all','全部明細'],['pending','待出貨'],['sort','依待出數排序'],['csv','匯出明細'],['cover','返回排程']]:
 [['batch','批次控制'],['lab:up','研發中心  升級規劃'],['lab:skills','品種圖鑑  寶石技能  進化'],['lab:map','動線檢查  地圖'],['lab:fusion','模組配對  石板二次合成'],['lab:slab','本批加工  石板配方'],['lab:intel','批次預報  波次情報'],['cover','出貨明細'],['log','批次紀錄'],['recipes','合成配方表'],['qualityInfo','品管等級'],['help','操作說明'],['plan','重設排程'],['csv','匯出紀錄'],...TD.maps.map((m,i)=>['sheet:'+i,m.name])];
 popup('搜尋指令'+(cover?'':'或庫位'),'<input id="searchInput" autocomplete="off" placeholder="'+(cover?'輸入關鍵字':'輸入關鍵字或庫位')+'"><div id="results"></div>');
 const search=$('searchInput');
 function options(){
  const value=search.value.trim(),p=!cover&&findCell(value);
  const list=choices.filter(([k,t])=>t.includes(value));
  if(p)list.unshift(['goto:'+coord(p.x,p.y),'前往 '+coord(p.x,p.y)]);
  $('results').innerHTML=list.map(([k,t])=>btn('cmd:'+k,'right',t)).join('')||'<p>找不到相符的指令。</p>'
 }
 options();search.oninput=options;search.focus();
 search.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();document.querySelector('#results button')?.click()}}
}
function exportLog(){
 if(cover)return Report.exportCSV();
 const file=new Blob(['\ufeff'+logRows().map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'});
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=TD.maps[g.map].name+'-批次紀錄.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200)
}

function openWorkbookSheet(index){
 if(index===5)return toggleCover(false);
 parent.sheetHub.leave(index,index!==0&&!cover&&isPlay())
}
function doAction(a){
 if(sleeping)return;
 if(a.startsWith('cut:')&&!cover)return cutAction(...a.split(':').slice(1));
 if(a.startsWith('link:')&&!cover)return fuseAction(...a.split(':').slice(1));
 if(a.startsWith('lab:')&&!cover)return labAction(a.split(':').slice(1));
 if(a.startsWith('cmd:')){dialog.close();return doAction(a.slice(4))}
 const [k,v]=a.split(':'),n=Number(v);
 switch(k){
  case 'close':dialog.close();lag=0;return;
  case 'help':return helpBox();
  case 'search':return palette();
  case 'goto':return jump(v);
  case 'log':return logBox();
  case 'finish':return resultBox();
  case 'cancel':if(!cover){resetPointer();refresh(false)}return;
  case 'jump':return jump($('addr').value);
  case 'save':save();toast(saved?'已儲存至本機':'瀏覽器不允許儲存，進度只能保留在這個視窗。');return;
  case 'tab':if(v==='說明')return helpBox();tab=v;chromeUI();if(cover)reportUpdate();return;
  case 'sheet':return switchMap(n);
  case 'workbook':return openWorkbookSheet(n);
  case 'prev':case 'next':return openWorkbookSheet(k==='prev'?4:0);
  case 'plus':return zoomTo(cover?reportScale+5:zoom+25);
  case 'detail':return zoomTo(zoom<175?175:zoom+25);
  case 'leg':return goLeg(n);
  case 'preview':return toggleWalk();
  case 'expand':return expandView();
  case 'toggleNav':return toggleNav();
  case 'minus':return zoomTo(cover?reportScale-5:zoom-25);
  case 'resetZoom':return zoomTo(100);
  case 'cover':return toggleCover();
  case 'csv':return exportLog();
  case 'prevRow':case 'nextRow':return Report.action(k.slice(0,-3));
  case 'pending':case 'all':case 'sort':return Report.action(k);
  case 'mode':return setStyle(n);
  case 'undo':return undo();
  case 'batch':return batch();
  case 'speed':opts.speed=n;break;
case 'flow':markedLeg=-1;opts.flow=!opts.flow;break;
  case 'samples':case 'deselect':resetPointer();refresh(false);document.querySelector('aside').scrollTop=0;return;
  case 'sample':return focusDraft(n);
  case 'view':if(g.towers[n])inspect(g.towers[n]);return;
  case 'keep':if(isDraft(selection))commitGem();return;
  case 'target':return changeTarget();
  case 'recipes':return labAction(['gems']);
  case 'options':return optionsBox();
  case 'combine':{
   const option=TD.options(g,selection)[n];
   dialog.close();if(option)commitGem(option);return
  }
  case 'qualityInfo':return qualityBox();
  case 'quality':dialog.close();return upgradeQuality();
  case 'reroll':return popup('重新抽樣','<p>'+(TD.rerollCost(g)?'花費 '+TD.rerollCost(g)+' 重新抽取 5 顆寶石':word('首批全為空運品項，可免費重新抽樣','首波五顆都是紫晶，只能對空，可免費重抽'))+'，位置維持不變。本次重抽無法復原。</p><div class="endactions">'+btn('close','','取消')+btn('rerollYes','refresh','確認重抽','primary')+'</div>');
  case 'rerollYes':dialog.close();return reroll();
  case 'remove':return removeConfirm();
  case 'removeYes':dialog.close();return removeItem();

  case 'plan':if(cover){toggleCover(false);return}return planBox();
  case 'retry':dialog.close();return retryWave();
  case 'reset':{const d=+dialog.querySelector('input:checked').value;dialog.close();return resetSheet(d)}
  case 'endless':dialog.close();if(g.phase==='win'){g.phase='build';g.endless=true;resetPointer()}break;
  default:return
 }
 refresh()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]');if(!b||b.disabled)return;
 if(!dialog.open&&e.detail>0)b.blur();
 doAction(b.dataset.action)
});
$('fx').addEventListener('dblclick',()=>{if(!cover)setStyle(style===2?opts.style:2)});
$('scale').oninput=e=>zoomTo(+e.target.value);
Route.order.forEach(index=>$('mapPicker').add(new Option(TD.maps[index].name,index)));
$('mapPicker').onchange=e=>{
 if(sleeping||cover)return;
 switchMap(Number(e.target.value));
 board.focus({preventScroll:true})
};
$('addr').onfocus=e=>e.target.select();
$('addr').onkeydown=e=>{if(e.key==='Enter'&&!cover){e.preventDefault();jump(e.target.value)}};
window.addEventListener('keydown',e=>{
 if(sleeping||e.isComposing)return;
 const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;
 if(k==='escape'){
  e.preventDefault();if(e.repeat)return;
  return openWorkbookSheet(0)
 }
 if(dialog.open)return;
 if(ctrl&&k==='k'){e.preventDefault();palette();return}
 if(k==='f1'){e.preventDefault();helpBox();return}
 if(cover)return;
 if(k==='f9'){e.preventDefault();if(!e.repeat)expandView();return}
 if(k==='f7'||k==='f8'){
  e.preventDefault();if(!e.repeat)setStyle(k==='f7'?(style===1?0:1):(style===2?opts.style:2));return
 }
 if(e.target?.matches?.('input,select')||e.altKey)return;
 if(ctrl){
  if(k==='z'){e.preventDefault();undo()}
  if(k==='s'){e.preventDefault();doAction('save')}
  return
 }
 if(k===' '){e.preventDefault();if(!e.repeat)batch();return}
 if(k.startsWith('arrow')){
  e.preventDefault();hover=null;
  const o=focusCell||selection||{x:0,y:0};
  const x=Math.max(0,Math.min(TD.W-1,o.x+(k==='arrowright'?1:k==='arrowleft'?-1:0)));
  const y=Math.max(0,Math.min(TD.H-1,o.y+(k==='arrowdown'?1:k==='arrowup'?-1:0)));
  jump(coord(x,y));return
 }
 if(e.repeat)return;
 if(k==='enter'&&e.target.tagName!=='BUTTON'){
  const p=focusCell;
  if(p){e.preventDefault();cellClick(p.x,p.y)}
  return
 }
 if(k==='c')labAction(['gems']);
 if(k==='u')openLab('up');
 if(k==='v')openLab('intel');
 if(k==='b')openLab('slab');
 if(k==='k')labAction(['skills']);
 if(k==='m')openLab('map');
 if(k==='j')openLab('fusion');
 if(/^[1-5]$/.test(k)){e.preventDefault();focusDraft(+k-1)}
});
function resizeSheet(){if(!sleeping&&!cover){resizeBoard();paint()}}
window.addEventListener('resize',resizeSheet);
if('ResizeObserver'in window)new ResizeObserver(resizeSheet).observe(matrixView);
window.addEventListener('pagehide',()=>{if(!sleeping)save()});
window.tdSheet={
 sleep(){
  if(sleeping)return;
  sleeping=true;
  cancelAnimationFrame(frameId);frameId=null;
  if(g.phase==='running')paused=true;
  if(dialog.open)dialog.close();
  releaseDrag({});swallowClick=false;
  lag=0;hover=null;effects=[];toast('');save()
 },
 wake(raw){
  sleeping=false;style=raw?2:opts.style;
  if(cover)toggleCover(false);
  else refresh();
  board.focus({preventScroll:true});
  if(frameId===null){
   lastFrame=performance.now();
   frameId=requestAnimationFrame(frame)
  }
 }
};

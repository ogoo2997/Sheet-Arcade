function clear(){bad=-1;message='';editing=false}
function focusGrid(){if(document.activeElement instanceof HTMLInputElement) document.activeElement.blur();scrollbox.focus({preventScroll:true})}
function dialog(title,text,choices,extra=''){
 if(quiet){
   if(title.startsWith('重新開始')){title='重新建立批次';text='清除本頁所有異動紀錄，其他分頁不受影響。';choices[1][0]='確認重建'}
   else if(title==='選擇升變棋子'&&ledger.isSimple()){
     title='更新品項分類';text='請選擇新類別。';choices.forEach(t=>{t[0]='KQRBNP'['王后車象馬兵'.indexOf(t[0])]+'　'+t[0]})
   }else if(title==='選擇升變棋子'){
     title='更新品項分類';text='請選擇新的類別代碼。';choices.forEach(t=>{t[0]='類別 0'+('王后車象馬兵'.indexOf(t[0])+1)})
   }
   else if(title==='新增臨時批次'){text='選擇批次類型。切換至其他批次時會清除臨時明細。';extra=extra.replace('簡單','A 類').replace('普通','B 類').replace('困難','C 類').replace('專家','D 類')}
   else if(title==='本批已退回'){text='更正額度已用完，請重新建立此批資料。'}
   else if(title==='本批覆核完成'){text='本頁資料核對完成。是否繼續處理下一個批次？'}
 }
 if(modal.open)modal.close();
 modal.innerHTML='<h2>'+title+'</h2><p>'+text+'</p>'+extra+'<div class="line">'+choices.map(([n],i)=>'<button data-option="'+i+'">'+n+'</button>').join('')+'</div>';
 dlgOp=choices;modal.showModal()
}
function help(){
 if(quiet)return ledger.info();
 if(play.isBoard())return play.help();
 dialog('工作表操作','A 到 D 區依序為簡單、普通、困難、專家。每列、每欄及每個粗框都要各填一次 1 到 9。錯三次可重試，沒有計時。',[['關閉']],'<table>'+[['方向鍵、Tab','移動選格、跳到下一個空格'],['1 到 9','填入數字，或點選中間的編碼列'],['N','切換註記，標記候選數不扣額度'],['Shift + 數字','固定數字，點空格或按 Enter 連填'],['Del、Ctrl + Z / Y','清除、復原或重做'],['H','自動補一格，每批可用三次'],['Esc','切換總表和明細']].map(([k,v])=>'<tr><td>'+k+'</td><td>'+v+'</td></tr>').join('')+'</table><p>12 張固定工作表各自記錄進度。資料儲存在這個瀏覽器，與營地版及 Excel 檔分開。品項皆為示範資料。</p>')
}
function switchReport(to){
 clearTimeout(pending);
 if(!to)sheetHub.forget();
 if(to){quiet=true;drop();play.clearPick();}
 play.stop();
 clear();if(modal.open)modal.close();desk.arm(0);report=to;mode='常用';try{sessionStorage.setItem('desk.overview',to?'1':'0')}catch{}build(true);focusGrid()
}
function openTab(j){
 if(!j)return switchReport(true);
 const s=desk.state();
 if(j===13&&s.caseIndex<0){play.resetView();return switchReport(false)}
 if(j>12||j<1)return;
 const go=()=>{play.resetView();desk.openCase(j-1);switchReport(false)};
 if(s.caseIndex<0&&!s.done)return dialog('離開臨時批次','返回固定批次後，這一份臨時明細會被移除。',[['取消'],['返回固定批次',go]]);
 go()
}
function renderResult(result){
 const s=desk.state();
 if(result==='wrong'){bad=s.selected;message='數值不符，請重新輸入。本批還能填錯 '+(3-s.errors)+' 次。'}
 if(result==='locked')message=s.givens[s.selected]?'這格是原始資料，請選擇空白格。':'這格已有數值。按 Delete 可清除。';
 if(result==='noop'&&!s.lost&&!s.done)message='目前無法執行這項操作。';
 build();focusGrid();
 if(result==='dead')dialog('本批已退回','三次容錯額度已用完，可立即重新盤點同一批。其他工作表不受影響。',[['查看總表',()=>switchReport(true)],['重新盤點',retry]]);
 if(result==='won')dialog('本批覆核完成','已登錄 81 格，完成率 100%。本次使用 '+(3-s.hints)+' 次協助覆核。',[['查看總表',()=>switchReport(true)],['下一批',()=>{if(s.caseIndex<0){desk.start(s.level);switchReport(false)}else{let next=arr(12,i=>(i+s.caseIndex+1)%12).find(j=>desk.progress()[j]<81);next==null?switchReport(true):openTab(next+1)}}]]);
}
function retry(){desk.restart();switchReport(false)}
function digit(d,pin=false){
 if(report)return;clear();
 const s=desk.state();if(s.done||s.lost)return renderResult('noop');
 if(pin||s.armed){const result=desk.arm(d);if(result==='noop')message='這個數字已登錄 9 次。';build();focusGrid();return}
 renderResult(desk.enter(d))
}
function choose(i,place=false){
 if(report||i<0||i>80)return;clear();desk.select(i);
 const s=desk.state();
 if(place&&s.armed&&!s.values[i])return renderResult(desk.enter(s.armed));
 build();focusGrid()
}
function navigate(step){
 if(quiet)return ledger.nav(step);
 if(play.isBoard())return play.cycle(step);
 const s=desk.state(),j=report?0:s.caseIndex<0?13:s.caseIndex+1,n=s.caseIndex<0?14:13;
 openTab((j+step+n)%n)
}
function exportCsv(){
 const s=desk.state(),counts=desk.progress();
 const rows=report?[['批次','區域','品項','應盤','已登錄','待補','完成率'],...counts.map((c,i)=>[ids[i],groups[Math.floor(i/3)],labels[i],81,c,81-c,pct(c/81)])]:arr(9,y=>s.values.slice(9*y,9*y+9).map(d=>d||''));
 const blob=new Blob(['\ufeff'+rows.map(xs=>xs.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}),a=document.createElement('a');
 a.href=URL.createObjectURL(blob);a.download=(report?'盤點總表':selName(s)+'-庫位明細')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function commit(field){
 if(report)return;
 const str=field.value.trim();clear();focusGrid();
 if(field===addr){const m=str.toUpperCase().match(/^([B-J])(6|7|8|9|10|11|12|13|14)$/);if(m)return choose((Number(m[2])-6)*9+m[1].charCodeAt(0)-66);
 message='請輸入 B6 到 J14 之間的位址。';build();return}
 const s=desk.state();
 if(str===(s.values[s.selected]?String(s.values[s.selected]):s.notes[s.selected].join(' ')))return build();
 if(!str)return renderResult(desk.erase());
 if(!/^[1-9]$/.test(str)){message='請輸入 1 到 9 的整數。';build();return}
 desk.arm(0);digit(+str)
}
function setZoom(z){auto=false;zoom=Math.min(1.5,Math.max(.6,Math.round(z*20)/20));build()}
function act(id,b){
 const s=desk.state();
 if(id==='commit')return commit(editing==='addr'?addr:expr);
 clear();
 switch(id){
 case 'nav':if(b.dataset.t==='說明')return help();mode=b.dataset.t;break;
 case 'tab':return openTab(+b.dataset.j);
 case 'prev':return navigate(-1);
 case 'next':return navigate(1);
 case 'report':if(!sheetHub.resume(false))switchReport(!report);return;
 case 'write':if(s.pencil)desk.toggleNotes();break;
 case 'pin':if(s.armed){desk.arm(0);break}return dialog('固定數值','選取要連續登錄的編碼，再點選空白格。點相同的編碼即可解除。',[['取消']],'<div class="list" style="grid-template-columns:repeat(3,1fr)">'+arr(9,i=>'<button data-pin="'+(i+1)+'">'+(i+1)+'</button>').join('')+'</div>');
 case 'undo':case 'redo':case 'erase':case 'hint':case 'note':
 if(report)return;return renderResult(desk[id==='note'?'toggleNotes':id]());
 case 'match':match=!match;break;
 case 'grid':grid=!grid;break;
 case 'hide':hideHelp=!hideHelp;break;
 case 'fit':auto=true;break;
 case 'default':return setZoom(1);
 case 'plus':return setZoom(zoom+.05);
 case 'minus':return setZoom(zoom-.05);
 case 'order':case 'pending':sortby=id==='order'?0:1;break;
 case 'restart':return dialog('重設 '+selName(s),'清除本頁自行輸入的數值和註記，恢復三次容錯及覆核額度。其他分頁的進度會保留。',[['取消'],['重設本頁',retry]]);
 case 'csv':return exportCsv();
 case 'help':return help();
 case 'random':return dialog('新增臨時批次',s.caseIndex<0?'新批次會取代目前的臨時明細。':'選擇難度。12 張固定工作表會保留，臨時明細僅保留到切換批次為止。',[['取消']],'<div class="list">'+['簡單','普通','困難','專家'].map((t,i)=>'<button data-level="'+i+'">'+t+'</button>').join('')+'</div>');
 }
 build();focusGrid()
}
let holdTimer,swallow=false,startXY;
function drop(){clearTimeout(holdTimer);startXY=null}
document.addEventListener('pointerdown',e=>{
 drop();swallow=false;
 const b=e.target.closest('[data-digit]');if(!b||e.button!==0||!e.isPrimary)return;
 startXY=[e.clientX,e.clientY];holdTimer=setTimeout(()=>{swallow=true;digit(+b.dataset.digit,true);drop()},445)
});
document.addEventListener('pointermove',e=>{if(startXY&&Math.hypot(e.clientX-startXY[0],e.clientY-startXY[1])>10){swallow=true;drop()}});
document.addEventListener('pointerup',drop);document.addEventListener('pointercancel',drop);
document.addEventListener('contextmenu',e=>{if(e.target.closest('[data-digit]'))e.preventDefault()});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(swallow&&e.detail){swallow=false;return}
 const d=b.dataset;
 if(d.option!=null){modal.close();const cb=dlgOp[+d.option]?.[1];if(cb)cb();else focusGrid();return}
 if(d.level!=null){modal.close();play.resetView();desk.start(+d.level);switchReport(false);return}
 if(d.pin){modal.close();return digit(+d.pin,true)}
 if(d.a)return act(d.a,b);
 if(d.i!=null)return choose(+d.i,true);
 if(d.digit)return digit(+d.digit,e.shiftKey)
});
for(const input of [addr,expr])input.onfocus=()=>{editing=input.id;input.select()};
$('zoom').oninput=e=>setZoom(+e.target.value/100);
document.addEventListener('keydown',e=>{
 if(e.isComposing)return;
 const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey,s=desk.state();
 if(k==='escape')return;
 if(modal.open)return;
 if(e.target===addr||e.target===expr){if(k==='enter'){e.preventDefault();commit(e.target)}return}
 if(e.target.matches?.('button')&&(k==='enter'||k===' '))return;
 if(e.target===$('zoom')&&k.startsWith('arrow'))return;
 if(k==='f1'||k==='?'){e.preventDefault();help();return}
 if(e.altKey)return;
 if(ctrl&&['pageup','pagedown'].includes(k)){e.preventDefault();navigate(k==='pageup'?-1:1);return}
 if(report)return;
 if(play.isBoard())return;
 if(ctrl&&['z','y'].includes(k)){e.preventDefault();act(k==='y'||e.shiftKey?'redo':'undo');return}
 if(ctrl)return;
 const keyNum=/^(?:Digit|Numpad)([1-9])$/.exec(e.code);
 if(keyNum||/^[1-9]$/.test(k)){e.preventDefault();if(!e.repeat)digit(keyNum?+keyNum[1]:+k,e.shiftKey);return}
 const i=s.selected;
 if(k==='tab'||k==='enter'||k.startsWith('arrow')){
  e.preventDefault();let j=i;
  if(k==='enter'&&s.armed){if(!e.repeat){clear();renderResult(desk.enter(s.armed))}return}
  if(k==='arrowleft'&&i%9)j--;
  if(k==='arrowright'&&i%9<8)j++;
  if(k==='arrowup'&&i>=9)j-=9;
  if(k==='arrowdown'&&i<=71)j+=9;
  if(k==='tab'||k==='enter'){for(let t=1;t<=81;t++){let z=(i+81+(e.shiftKey?-t:t))%81;if(!s.values[z]){j=z;break}}}
  choose(j);paper.querySelector(quiet?'[data-i].picked':'.cell.picked')?.scrollIntoView({block:'nearest',inline:'nearest'});return
 }
 const id=({n:'note',h:'hint',delete:'erase',backspace:'erase','0':'erase'})[k];if(id){e.preventDefault();if(!e.repeat)act(id)}
});
window.addEventListener('blur',()=>{drop();if(desk.state().armed){desk.arm(0);build()}});
window.addEventListener('resize',()=>{clearTimeout(pending);pending=setTimeout(()=>build(),75)});
window.addEventListener('storage',e=>{if(e.key==='sunny.desk.v1'){$('saved').textContent='其他分頁已更新，請重新整理';$('saved').classList.add('warn')}});

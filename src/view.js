'use strict';
const $=id=>document.getElementById(id), paper=$('paper'),scrollbox=$('scroller'),modal=$('modal'),expr=$('expr'),addr=$('addr');
const labels=['洗衣袋','衣物收納袋','束口網袋','長尾夾','圓頭夾','翻蓋收納盒','菜瓜布架','磨泥器','清潔刷','擦手巾','起泡網','浴帽'],groups=['洗衣收納','文具配件','廚房用品','衛浴用品'];
const ids=labels.map((_,i)=>'ABCD'[Math.floor(i/3)]+'0'+(i%3+1)),arr=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)),pad=n=>String(n).padStart(2,'0'),address=i=>String.fromCharCode(66+i%9)+(6+Math.floor(i/9)),pct=n=>(100*n).toFixed(1)+'%';
const paths={
 sheet:'M3 3h18v18H3zM3 9h18M3 15h18M10 3v18M3 6h18',undo:'M9 5L3 11l6 6M3 11h11q7 0 7 8',redo:'M15 5l6 6-6 6M21 11H10q-7 0-7 8',check:'M4 13l5 5L20 6',cross:'M6 6l12 12M6 18L18 6',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',plus:'M3 12h18M12 3v18',
 edit:'M4 4h10M4 4v16h16v-9M8 16l4-1 10-10-3-3L9 12zM16 5l3 3',pencil:'M4 20l1-5L17 3q1-1 2 0l2 2q1 1 0 2L9 19zM14 6l4 4M12 21h9',
 erase:'M3 14L14 3l7 7-10 11H9zM8 9l7 7M10 21h12',review:'M14 3H5v18h14V8zM14 3v5h5M8 14l3 3 5-6',focus:'M9 3H3v6M15 3h6v6M3 15v6h6M21 15v6h-6M9 9h6v6H9z',grid:'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',book:'M4 3h16v18H4zM9 3v18M12 7h5M12 11h5',save:'M4 3h13l4 4v14H4zM8 3v6h8V3M8 21v-8h9v8',download:'M12 3v13M7 11l5 5 5-5M3 16v5h18v-5',reload:'M3 4v6h6M4 10a9 9 0 1 1 1 8',add:'M3 3h18v18H3zM7 12h10M12 7v10',sort:'M4 6h16M4 12h11M4 18h6M18 14v7M15 18l3 3 3-3',info:'M12 3a9 9 0 1 1-.1 0M12 11v6M12 7v.5',zoom:'M10 3a7 7 0 1 1-.1 0M15 15l6 6M7 10h6M10 7v6',filter:'M3 4h18l-7 9v6l-4 2v-8z'};
const ico=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7"><path d="'+paths[name]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=ico(el.dataset.icon));
let report=false,mode='常用',grid=true,match=true,auto=true,zoom=1,bad=-1,message='',pending,sortby=0,dlgOp=null,editing=false,hideHelp=false;
try{report=sessionStorage.getItem('desk.overview')==='1'}catch{}
const selName=s=>s.caseIndex<0?'臨時批次':ids[s.caseIndex];
// Keep the worksheet geometry independent of manual zoom. The slider scales
// the fitted sheet instead of shrinking its cells again to fit the viewport.
function fitWorksheet(minWidth,minHeight){
 const fit=Math.min((scrollbox.offsetWidth-9)/minWidth,(scrollbox.offsetHeight-5)/minHeight);
 const scale=Math.max(.65,Math.min(1.1,Math.floor(20*fit)/20));
 if(auto)zoom=scale;
 paper.style.zoom=zoom;$('zoom').value=Math.round(zoom*100);$('percentage').textContent=$('zoom').value+'%';
 return {width:Math.floor(scrollbox.offsetWidth/scale),height:Math.floor(scrollbox.offsetHeight/scale)}
}
function renderTools(s) {
 const button=(id,icon,text,key='',on=false,disabled=false)=>'<button data-a="'+id+'" '+(on?'class="on" ':'')+(disabled?'disabled':'')+'>'+ico(icon)+text+(key?'<kbd>'+key+'</kbd>':'')+'</button>';
 const sep='<div class="sep"></div>',ended=s.lost||s.done;
 $('nav').innerHTML=['檔案','常用','資料','檢視','說明'].map(t=>'<button class="'+(mode===t?'current':'')+'" data-a="nav" data-t="'+t+'">'+t+'</button>').join('');
 $('saved').className='line'+(!s.saved?' warn':'');$('saved').innerHTML=ico(s.saved?'check':'info')+(s.saved?'已儲存至本機':'未儲存，請勿關閉');
 $('report').innerHTML=ico(report?'book':'sheet')+(report?'返回明細':'盤點總表')+'<kbd>Esc</kbd>';
 for(const id of ['undo','redo'])document.querySelector('[data-a="'+id+'"]').disabled=report||!(id==='undo'?s.canUndo:s.canRedo);
 const summaryButton=button('report',report?'book':'sheet',report?'返回明細':'盤點總表');
 const exportButton=button('csv','download',report?'匯出總表':'匯出明細','CSV');
 const menus={
 '常用':report?summaryButton+sep+button('order','sort','依庫位排列','',!sortby)+button('pending','filter','待補優先','',!!sortby)+sep+exportButton:
 button('write','edit','輸入','',!s.pencil,ended)+button('note','pencil','註記','N',s.pencil,ended)+button('erase','erase','清除','Del',false,ended)+sep+button('hint','review','協助覆核','H',false,ended||!s.hints)+button('pin','lock',s.armed?'解除固定 '+s.armed:'固定數值','',!!s.armed,ended)+sep+button('match','focus','標示同值','',match)+button('grid','grid','格線','',grid)+sep+button('restart','reload','重設本頁'),
 '資料':summaryButton+sep+exportButton+button('random','add','新增臨時批次')+(!report?button('restart','reload','重設本頁'):''),
 '檢視':button('fit','focus','符合視窗','',auto)+button('default','zoom','100%')+sep+button('grid','grid','格線','',grid)+button('match','focus','標示同值','',match,report)+button('hide','info','顯示操作說明','',!hideHelp)+sep+summaryButton,
 '檔案':exportButton+sep+button('random','add','新增臨時批次')+button('help','info','使用說明')};
 $('ribbon').innerHTML=menus[mode];
 const prog=desk.progress();
 $('sheets').innerHTML=[...ids,...(s.caseIndex===-1?['臨時批次']:[])].map((t,j)=>'<button data-a="tab" data-j="'+(j+1)+'" class="'+(j===(s.caseIndex<0?12:s.caseIndex)?'current ':'')+(prog[j]===81?'ready':'')+'">'+t+'</button>').join('');
 $('status').textContent=report?'就緒':s.lost?'已退回':s.done?'已完成':s.pencil?'註記中':s.armed?'連續輸入 '+s.armed:'就緒';
 $('footHelp').textContent=report?'12 批庫位明細':(selName(s)+'　'+(s.armed?'已固定 '+s.armed:'選取 '+address(s.selected)));
 $('footData').textContent=report?'已完成 '+prog.filter(n=>n===81).length+' / 12 批':'計數 '+s.values.filter(Boolean).length+'　總和 '+s.values.reduce((a,b)=>a+b,0);
 addr.readOnly=report;expr.readOnly=report;
 addr.value=report?'B2':address(s.selected);expr.value=report?'庫位盤點進度':s.values[s.selected]||s.notes[s.selected].join(' ')||'';
 $('commit').disabled=report;
}
function build(reset=false){
 if(sheetHub.active())return;
 if(quiet)return ledger.render(reset);
 paper.style.removeProperty("min-width");document.body.classList.remove("ledger");
 play.tabs();if(play.isBoard())return play.draw(reset);
 addr.placeholder='';expr.placeholder='';paper.style.removeProperty("width");paper.style.removeProperty("height");paper.style.removeProperty("--field");
 const s=desk.state();renderTools(s);
 const prog=desk.progress(),filled=s.values.filter(Boolean).length,active=s.armed||s.values[s.selected],over=s.done||s.lost;
 const {height:fitH}=fitWorksheet(1295,report?554:525);
 const viewH=scrollbox.clientHeight/zoom;
 const cell=Math.max(36,Math.min(50,Math.floor((fitH-199)/9))),cols=report?[41,27,93,149,195,99,99,115,145,123,180,25]:[41,27,...Array(9).fill(cell),24,67,80,80,76,145,24,122,122,24];
 const rows=report?[25,17,45,17,35,...Array(12).fill(Math.max(29,Math.min(36,Math.floor((fitH-188)/12)))),38,12]:[25,17,40,17,17,35,...Array(9).fill(cell),17,28];
 const sum=xs=>xs.reduce((x,y)=>x+y,0);
 paper.style.width=sum(cols)+'px';
 let total=sum(rows);while(total+10<viewH){const h=Math.min(26,Math.floor(viewH-total-3));rows.push(h);total+=h}
 paper.style.gridTemplateColumns=cols.map(n=>n+'px').join(' ');paper.style.gridTemplateRows=rows.map(n=>n+'px').join(' ');
 paper.className=(grid?'':'clear ')+(report?'report':'')+(cell<=42?' compact':'')+(zoom<1?' smallzoom':'');
 let html='';
 const block=(x,y,w,h,cls,body='',tag='div',props='')=>{html+='<'+tag+' class="'+cls+'" style="grid-column:'+(x+1)+' / span '+w+';grid-row:'+(y+1)+' / span '+h+'" '+props+'>'+body+'</'+tag+'>'};
 const alpha=i=>i>26?alpha(Math.floor((i-1)/26))+alpha((i-1)%26+1):String.fromCharCode(64+i);
 for(let y=0;y<rows.length;y++)for(let x=0;x<cols.length;x++){
  if(y&&x){block(x,y,1,1,'back');continue}
  const pick=report?(x===2||y===2):x===s.selected%9+2||y===Math.floor(s.selected/9)+6;
  block(x,y,1,1,'hdr '+(x?'letter':y?'row':'corner')+(pick?' picked':''),x?alpha(x):rows[y]>=14?y||'':'')
 }
 const area=(x,y,w,h,cl,body,props='')=>block(x,y,w,h,'area '+cl,body,'div',props);
 const span=items=>items.map(t=>'<span>'+t+'</span>').join('');
 const row=(widths,y,cl,inside,attrs='')=>block(report?2:12,y,widths.length,1,'area '+cl,inside,attrs?'button':'div','data-row="1" '+attrs);
 const bars=n=>'<div class="track"><i style="width:'+pct(n)+'"></i></div>';
 if(!report){
  const name=s.caseIndex<0?'臨時盤點':labels[s.caseIndex],code=selName(s);
  area(2,2,18,1,'mainTitle','庫位盤點明細<span class="id">'+code+'</span><small>'+groups[s.level]+'　/　'+name+'</small>');
  area(2,5,9,1,'strip','庫位分布<small>B6:J14</small>');
  const cells=s.values.map((v,i)=>{
   const peer=Math.floor(i/9)===Math.floor(s.selected/9)||i%9===s.selected%9||(Math.floor(i/27)===Math.floor(s.selected/27)&&Math.floor(i%9/3)===Math.floor(s.selected%9/3));
   const mark=s.notes[i].length>0,chosen=s.selected===i;
   const cl='cell'+(s.givens[i]?' orig':'')+(chosen?' picked':'')+(peer&&match?' peer':'')+(active&&v===active&&match?' match':'')+(bad===i?' wrong':'')+(mark?' marked':'');
   return '<button class="'+cl+'" data-i="'+i+'" aria-label="'+address(i)+' '+(v||(mark?'註記 '+s.notes[i].join(' '):'空白'))+'" tabindex="'+(chosen?0:-1)+'">'+(v||(mark?span(arr(9,d=>s.notes[i].includes(d+1)?d+1:'')):''))+'</button>';
  }).join('');
  area(2,6,9,9,'board',cells);
  const head=['編碼','應有','已登錄','待補','完成率'];
  row(head,5,'thead',span(head));
  for(let d=1;d<10;d++){
   const count=s.values.filter(v=>v===d).length;
   row(head,d+5,'entry'+(d%2?'':' even')+(active===d?' active':''),'<b>'+pad(d)+'</b>'+span([9,count,9-count])+bars(count/9),'data-digit="'+d+'" title="填入 '+d+'，按住可固定" aria-label="輸入 '+d+'，剩餘 '+(9-count)+' 格"');
  }
  area(18,5,2,1,'strip','盤點摘要<small>'+code+'</small>');
  area(18,6,2,4,'donut','<div class="round" style="--deg:'+pct(filled/81)+'"><div class="inside"><strong>'+pct(filled/81)+'</strong><span>完成率</span></div></div>');
  const infos=[['應盤格數','81'],['已登錄',filled],['待補格數',81-filled],['容錯餘額',3-s.errors+' / 3'],['可用覆核',s.hints+' / 3']];
  infos.forEach(([k,v],i)=>area(18,10+i,2,1,'info',k+'<b class="'+(i===3&&s.errors>=2?'red':'')+'">'+v+'</b>'));
  const tip=s.lost?'本批已退回，請重設本頁。':s.done?'本批覆核完成，可開啟下一張工作表。':s.armed?'已固定 '+s.armed+'，點按空格即可連續輸入。按相同編碼解除。':s.pencil?'註記模式　輸入數字增加或取消註記，再按 N 返回輸入。':'方向鍵選格，輸入 1 到 9。按 Tab 移至下一個空格。';
  area(2,16,18,1,bad>=0?'bad':'',(message||!hideHelp||over?ico('info')+(message||tip):''),'id="hintbar"');
 }else{
  const count=sum(prog);
  area(2,2,9,1,'mainTitle','庫位盤點進度<small>範例庫位　/　12 批</small>');
  const head=['批次','區域','品項','應盤格數','已登錄','待補格數','覆核狀態','完成率','盤點進度'];
  row(head,4,'thead',span(head));
  const seq=arr(12,i=>i);if(sortby)seq.sort((a,b)=>prog[a]-prog[b]);
  seq.forEach((i,j)=>{
   row(head,j+5,'entry'+(j%2?' even':''),'<b>'+ids[i]+'</b>'+span([groups[Math.floor(i/3)],labels[i],81,prog[i],81-prog[i],prog[i]===81?'已完成':'登錄中',pct(prog[i]/81)])+bars(prog[i]/81),'data-a="tab" data-j="'+(i+1)+'"');
  });
  row(head,17,'total',span(['合計','12 批','',972,count,972-count,prog.filter(n=>n===81).length+' 批完成',pct(count/972)])+bars(count/972));
 }
 paper.innerHTML=html;
 for(const r of paper.querySelectorAll('[data-row]'))r.style.gridTemplateColumns=cols.slice(report?2:12,report?11:17).map(n=>n+'px').join(' ');
 if(reset){scrollbox.scrollTo(0,0);const b=$('sheets').querySelector('.current');if(b)b.scrollIntoView({block:'nearest',inline:'nearest'});}
}


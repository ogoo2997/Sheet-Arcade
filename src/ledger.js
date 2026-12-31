const ledger=(()=>{
 const tabs=['庫存總覽','庫位盤點','跨倉調撥','到貨排程','區間配貨','出貨排程'],keys=[null,'','west','five','east','td'];
 const catalogue=[
  ['A01','洗衣袋','細網 M',124,96,131,12,65],['A02','衣物收納袋','霧白 L',236,40,149,6,105],
  ['A03','束口網袋','米色',76,120,82,14,70],['B01','長尾夾','25 mm',453,280,319,57,240],
  ['B02','圓頭夾','黑色',158,60,141,9,84],['B03','翻蓋收納盒','透明 2 號',82,100,71,0,68],
  ['C01','菜瓜布架','瀝水款',175,95,102,17,80],['C02','磨泥器','不鏽鋼',117,72,108,30,54],
  ['C03','清潔刷','短柄',245,198,264,22,120],['D01','擦手巾','象牙白',217,152,196,28,98],
  ['D02','起泡網','雙層',294,220,216,64,135],['D03','浴帽','防水款',134,80,98,32,64],
  ['D04','竹炭毛巾','灰色',155,90,194,21,70],['E01','手提飲料袋','炭灰',163,0,107,16,40],['E02','掛鉤','雙入',309,320,251,71,180]
 ];
 const sku=i=>'W'+catalogue[i][0]+'-'+String(102+17*i);
 const num=x=>x.toLocaleString('en-US'),sum=xs=>xs.reduce((a,b)=>a+b,0),letter=i=>String.fromCharCode(65+i);
 const rows=catalogue.map(([code,name,spec,a,b,c,d,e],i)=>{
  const total=a+b-c-d,rate=Math.round(total/e*100);
  return [code,sku(i),name,spec,a,b,c,d,total,e,rate,total<e?'待補':total<e*1.18?'留意':'正常']
 });
 let low=false,sort=-1,descending=false,focus=[0,2],noticeText='',csv=[],currentCols=[],tableBody='',counter=0;
 const current=()=>report?0:keys.indexOf(play.active());
 function sheet(x,raw=false){
  if(x===0)return switchReport(true);
  if(x===5)return sheetHub.open(raw);
  if(!Number.isInteger(x)||x<1||x>4)return;
  quiet=!raw;play.go(keys[x])
 }
 function nav(delta){sheet((current()+delta+tabs.length)%tabs.length)}
 const option=(k,items,chosen,label)=>'<select aria-label="'+label+'" '+k+'>'+items.map(([v,t])=>'<option value="'+v+'" '+(String(v)===String(chosen)?'selected':'')+'>'+t+'</option>').join('')+'</select>';
 const labelButton=(id,ic,label,selected=false,dis=false)=>'<button '+(id[0]==='@'?'data-a':id[0]==='*'?'data-play':'data-office')+'="'+id.replace(/^[@*]/,'')+'" class="'+(selected?'on':'')+'" '+(dis?'disabled':'')+'>'+ico(ic)+label+'</button>';
 function shell(s,x){
  const index=current(),sel=report?0:index,divider='<div class="sep"></div>',b=labelButton;
  $('nav').innerHTML=['檔案','常用','資料','檢視','說明'].map(a=>'<button data-a="nav" data-t="'+a+'" class="'+(mode===a?'current':'')+'">'+a+'</button>').join('');
  const save=x?x.s.saved:s.saved;
  $('saved').className='line'+(save?'':' warn');$('saved').innerHTML=ico(save?'check':'info')+(save?'已儲存至本機':'僅此視窗');
  $('report').innerHTML=ico(report?'book':'sheet')+(report?'開啟明細':'庫存總覽');
  $('gameTabs').innerHTML='';
  $('sheets').innerHTML=tabs.map((t,i)=>'<button data-office="sheet" data-index="'+i+'" '+(i===sel?'class="current" aria-current="page"':'')+'>'+t+'</button>').join('');
  const exp=b('download','download','匯出明細'),fit=b('@fit','focus','符合視窗',auto),lines=b('@grid','grid','格線',grid);
  let main;
  if(report)main=b('all','sheet','全部品項',!low)+b('low','filter','低於安全量',low)+divider+b('loc','sort','依庫位')+b('qty','sort','依可用量')+divider+lines+exp;
  else if(!x)main=option('data-lot="1"',ids.map((code,i)=>[i+1,code+'　'+labels[i]]).concat(s.caseIndex<0?[[13,'臨時批次']]:[]),s.caseIndex<0?13:s.caseIndex+1,'盤點批次')+divider+b('@write','edit','輸入',!s.pencil)+b('@note','pencil','註記',s.pencil)+b('@erase','erase','清除')+b('@pin','lock',s.armed?'固定 '+s.armed:'固定欄值',!!s.armed)+divider+b('@hint','review','自動補值',false,!s.hints||s.lost||s.done)+b('@match','focus','比對',match)+b('@restart','reload','重設');
  else main=option('data-setting="side"',[[1,'A 組登錄'],[-1,'B 組登錄'],[0,'手動登錄']],x.s.side,'作業方式')+
    (x.s.side?option('data-setting="level"',[[0,'覆核一級'],[1,'覆核二級'],[2,'覆核三級']],x.s.level,'覆核層級'):'')+divider+
    b('*undo','undo','復原',false,!x.step(x.s,-1))+b('*redo','redo','重做',false,!x.step(x.s,1))+divider+
    b('*flip','sort','反向排列',x.s.flip)+(index===3?'':b('*guide','focus','比對範圍',x.s.hints))+b('*new','add','重建批次')+divider+exp;
  const menus={'常用':main,'資料':exp+divider+lines+fit+(report?divider+b('low','filter','低於安全量',low):b('@report','sheet','庫存總覽')),'檢視':fit+b('@default','zoom','100%')+divider+lines+b('info','info','欄位說明'),'檔案':exp+divider+b('info','info','使用說明')+(!report&&!x?b('@random','add','臨時批次'):'')};
  $('ribbon').innerHTML=(menus[mode]||main)+(report?'':(mode==='檢視'?b('original','book','原始版面 F8'):'')+formatButtons());
  for(const [name,d] of [['undo',-1],['redo',1]])document.querySelector('header [data-a="'+name+'"]').disabled=report||!(x?x.step(x.s,d):d===1?s.canRedo:s.canUndo);
  expr.inputMode=x?'text':'numeric';addr.readOnly=expr.readOnly=report;addr.placeholder=expr.placeholder='';$('commit').disabled=report||!!(x&&(x.waiting||x.done));
  $('status').textContent='就緒';$('footHelp').textContent='工作表　'+tabs[index];$('footData').textContent='';
 }
 const td=(t,cl='',n=1,attr='')=>'<td class="'+cl+'" colspan="'+n+'" '+attr+'>'+t+'</td>';
 const padCells=n=>arr(n,()=>td('')).join('');
 function tr(html,cl='',sel=false){
  counter++;
  tableBody+='<tr class="'+cl+'"><th class="rn '+(sel?'hot':'')+'">'+counter+'</th>'+td('','side')+html+td('','side')+'</tr>'
 }
 function title(name,ref,metrics,count){
  tr(td(name+'<small>'+ref+'<i>單位　'+(!report&&simple?'筆':'件')+'</i></small>','topcell',count));
  tr(td(metrics.map(([k,v])=>'<span>'+k+'<strong>'+v+'</strong></span>').join(''),'metrics',count));
  tr(padCells(count),'pad');
 }
 function headings(items,canSort=false){
  tr(items.map((a,i)=>td(canSort?'<button data-office="sort" data-index="'+i+'" class="namesort">'+a+'<svg viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="'+(sort===i&&!descending?'M2 8L6 3L10 8Z':'M2 4L6 9L10 4Z')+'"/></svg></button>':a,'')).join(''),'titles')
 }
 function history(lines,n,tag){
   tr(padCells(n),'pad');tr(td(tag,'groupnote',n));
   for(const a of lines)tr(td(a,'detail',n),'history')
 }
 function overview(){
  const data=rows.filter(v=>!low||v[8]<v[9]);if(sort>=0)data.sort((a,b)=>(descending?-1:1)*(typeof a[sort]==='number'?a[sort]-b[sort]:a[sort].localeCompare(b[sort],'zh-TW')));
  const heads=['庫位','品項編號','品名','規格','期初','入庫','出庫','預留','可用量','安全量','安全量達成率','狀態'];
  const sums=i=>sum(data.map(v=>v[i]));
  currentCols=[78,117,129,102,77,77,77,77,88,85,151,82];
  title('庫存異動彙總表','倉別　主倉',[['品項數',data.length],['本期入庫',num(sums(5))],['本期出庫',num(sums(6))],['可用庫存',num(sums(8))],['待補品項',data.filter(v=>v[8]<v[9]).length],['資料來源','範例台帳']],heads.length);
  headings(heads,true);csv=[heads];
  focus[0]=Math.min(data.length-1,focus[0]);
  data.forEach((v,i)=>{
   const cells=v.map((a,j)=>{
    const cl=['center','sku left','left','left muted','','','','','strong tally','','','tag '+(v[11]==='待補'?'low':v[11]==='留意'?'hold':'')][j];
    const txt=j===10?'<div class="bars"><i><b class="'+(a<100?'short':'')+'" style="width:'+Math.min(100,a/2)+'%"></b></i><em>'+a+'%</em></div>':a;
    return td(txt,cl+(i===focus[0]&&j===focus[1]?' sel':''),1,'data-rowid="'+i+'" data-colid="'+j+'"')
   }).join('');
   tr(cells,'record reportRow '+(i%2?'zebra':''),i===focus[0]);csv.push(v.map((a,j)=>j===10?a+'%':a))
  });
  tr(td('合計','left',4)+arr(6,j=>td(num(sums(4+j)))).join('')+td((100*sums(8)/sums(9)).toFixed(1)+'%')+td(data.length+' 項','center'),'rollup');
  addr.value=letter(focus[1]+1)+(5+focus[0]);expr.value=csv[focus[0]+1][focus[1]];
  $('footData').textContent='計數　'+data.length+'　　 可用量合計　'+num(sums(8));
  return focus[1]+1
 }
 const group=t=>t>0?'A 組':'B 組';
 const unit=(piece,x,i)=>{
   const salt=Math.floor(Math.abs(Math.sin((i+1)*15.73+x.w*27.412)*26483.171))%89;
   if(!piece)return 5+salt;
   const id=x.name==='five'?(1+(i*13+salt)%9):(x.name==='west'?'KQRBNP':'KAEHRCP').indexOf(piece.toUpperCase())+1;
   return (piece===piece.toUpperCase()?100:200)+10*(salt%10)+id
 };
let simple=true;
 try{simple=localStorage.getItem('desk.format')!=='qty'}catch{}
 function setSimple(value){
   if(report||modal.open||!quiet||simple===value)return;
   simple=value;try{localStorage.setItem('desk.format',simple?'key':'qty')}catch{}
   editing=false;render();focusGrid()
 }
 function formatButtons(){
   return '<div class="formatbar" role="group" aria-label="儲存格格式"><button data-office="key" title="顯示簡碼 (F7)" aria-pressed="'+simple+'">簡碼</button><button data-office="qty" title="顯示數量 (F7)" aria-pressed="'+!simple+'">數量</button></div>'
 }
 function lightSheet(s,x){
   const id=current(),west=id===2,five=id===3,east=id===4,w=x?x.w:9,h=x?x.h:9,n=w+9,flipped=x?.s.flip;
   const rev=(i,l)=>flipped?l-i-1:i,index=(i,j)=>rev(i,h)*w+rev(j,w);
   const batch=x?['','','E01','F01','G01'][id]:selName(s),p=x?x.p.b:s.values,coords=x?x.coord:address;
   const recent=x?.s.moves[x.s.n-1],cur=x?(x.cursor>=0?x.cursor:x.pick>=0?x.pick:recent?.to??-1):s.selected;
   const team=v=>v&&v===v.toUpperCase()?1:-1;
   const unitName=v=>!v?'':five?(team(v)===1?'A':'B'):west?v.toUpperCase():(team(v)===1?'帥仕相馬車炮兵':'將士象馬車砲卒')['KAEHRCP'.indexOf(v.toUpperCase())];
   const role=v=>!v?'':west?'王后車象馬兵'['KQRBNP'.indexOf(v.toUpperCase())]:unitName(v);
   const posts=Array(w).fill(0),filled=p.filter(Boolean).length,sel=s.armed||s.values[s.selected];
   const stamp=x?(x.done?(x.done.winner?group(x.done.winner)+' 結案':'共同結案'):x.waiting?'自動覆核中':x.check?'優先覆核':x.pick>=0?'請選擇目的庫位':'待登錄'):s.done?'已完成':s.lost?'已退回':s.pencil?'註記中':'登錄中';
   const counts=x?[p.filter(v=>v&&team(v)===1).length,p.filter(v=>v&&team(v)===-1).length]:[s.givens.filter(Boolean).length,filled-s.givens.filter(Boolean).length];
   const tag=t=>'<b class="tag'+(t===1?'A':'B')+'">'+group(t)+'</b>';
   const summary=x?[['批次',batch],['承辦',tag(x.p.t)],['異動筆數',x.s.n],['已登錄',filled],['狀態',stamp],['作業方式',x.s.side===0?'手動登錄':group(x.s.side)+' 登錄']]:
     [['批次',batch],['已登錄',filled],['待登錄',81-filled],['更正餘額',3-s.errors],['自動補值',s.hints],['狀態',s.armed?'鎖定 '+s.armed:stamp]];
   const cols=arr(w,j=>letter(rev(j,w)+(x?0:1))+' 區'),names=['庫位','品項編號','品名','規格',...cols,x?'A 組':'原始',x?'B 組':'新增','合計','登錄率','覆核'];
   currentCols=[63,104,114,91,...Array(w).fill(five?38:west?53:49),64,64,62,126,80];
   title(tabs[id]+'明細','倉別　主倉',summary,n);
   if(!x)tr(padCells(n),'pad');
   headings(names);csv=[names];
   const fraction=(a,b)=>Math.round(a*100/b)+'%';
   const meter=(a,b)=>'<div class="bars"><i><b style="width:'+fraction(a,b)+'"></b></i><em>'+fraction(a,b)+'</em></div>';
   for(let i=0;i<h;i++){
     const r=rev(i,h),data=catalogue[r],rack=pad(x?h-r:6+i),row=[rack,sku(r),data[1],data[2]];
     let cells=td(rack,'center')+td(row[1],'sku left')+td(row[2],'left')+td(row[3],'left muted'),a=0,b=0;
     for(let j=0;j<w;j++){
       const k=index(i,j),v=p[k],pos=coords(k);
       let name='',cls='',attr='',val=x?unitName(v):v||'',cell='unit targetcell';
       if(v){posts[j]++;if(x?team(v)===1:s.givens[k])a++;else b++}
       if(x){
         attr='data-square="'+k+'"';
         if(v){
           cls+=team(v)===1?' aa':' bb';
           name=group(team(v))+(five?'':'　'+role(v));
           if(west)attr+=' title="'+name+'" data-role="'+name+'"'
         }
         if(x.available.has(k))cls+=v?' reach take':' reach';
         if(recent?.from===k)cls+=' origin';
         if(recent?.to===k)cls+=' last';
         if(k===x.pick||k===x.cursor)cls+=' sel';
         if(k===x.cursor)cls+=' focusLocation';
         if(x.done?.line?.includes(k))cls+=' complete';
         if(x.check&&v===(x.p.t>0?'K':'k'))cls+=' urgent';
         if(east&&i===4)cell+=' hline'
       }else{
         attr='data-i="'+k+'"';
         const sy=Math.floor(cur/9),sx=cur%9;
         if(j===2||j===5)cell+=' vline';
         if(i===2||i===5)cell+=' hline';
         if(match&&(sy===i||sx===j))cls+=' linked';
         else if(match&&Math.floor(sy/3)===Math.floor(i/3)&&Math.floor(sx/3)===Math.floor(j/3))cls+=' related';
         if(v)cls+=s.givens[k]?' fixed':' posted';
         if(sel&&match&&sel===v)cls+=' same';
         if(k===cur)cls+=' sel picked';
         if(bad===k)cls+=' fault';
         if(s.notes[k].length){cls+=' noted';val=s.notes[k].join('');if(val.length>5)cls+=' many'}
       }
       row.push(x&&v?(five?val:(team(v)===1?'A-':'B-')+val):val);
       cells+=td('<button tabindex="'+(k===cur?0:-1)+'" class="'+cls+'" '+attr+' aria-label="'+pos+'　'+(name||val||'未登錄')+'">'+val+'</button>',cell)
     }
     const status=x?(Math.floor(recent?.to/w)===r?'已異動':a+b?'正常':'待登錄'):a+b===w?'已核對':'待補';
     row.push(a,b,a+b,fraction(a+b,w),status);csv.push(row);
     cells+=td(a,'center countA')+td(b,'center countB')+td(a+b,'center tally strong')+td(meter(a+b,w))+td(status,'tag'+(status==='已異動'?' marked':''));
     tr(cells,'record '+(i%2?'zebra':''),cur>=0&&Math.floor(cur/w)===r)
   }
   tr(td('登錄筆數','left',4)+posts.map(v=>td(v,'center')).join('')+td(counts[0],'center')+td(counts[1],'center')+td(filled,'center')+td(fraction(filled,w*h),'center')+td(h+' 項','center'),'rollup');
   const foot=$('footHelp');
   if(x){
     const lines=[];
     for(let i=x.s.n-1;i>=Math.max(x.s.n-4,0);i--){
       const mv=x.s.moves[i],side=x.s.states[i].t,code=unitName(x.s.states[i+1].b[mv.to]);
       lines.push('<b>TR-'+String(i+1).padStart(4,'0')+'</b><i>'+group(side)+'</i><i>'+sku(Math.floor(mv.to/w))+'</i><i>來源　'+(mv.from<0?'入庫':coords(mv.from))+'</i><i>入帳　'+coords(mv.to)+'</i><i>簡碼　'+code+'</i>已覆核')
     }
     history(lines.length?lines:['本批次尚無異動。'],n,'最近異動');
     addr.value=cur>=0?coords(cur):'';expr.value=x.pick>=0?coords(x.pick):'';
     addr.placeholder='庫位';expr.placeholder=x.done?'本批已結案':x.waiting?'自動覆核中':five?'點選空白格登錄 '+(x.p.t===1?'A':'B'):'先選 '+group(x.p.t)+' 來源，再選目的庫位'+(west?'。滑鼠移至簡碼可查看名稱':'');
     foot.textContent=x.notice?'請確認來源與目的庫位':x.pick>=0?group(x.p.t)+'　'+role(p[x.pick])+'　'+coords(x.pick)+(x.s.hints?'　可用位置 '+x.available.size:''):stamp;
     if(west)foot.dataset.rest=foot.textContent;
   }else{
     const freq=arr(9,j=>s.values.filter(v=>v===j+1).length);
     tr(padCells(n),'pad');
     tr(td('類別統計','left',4)+freq.map((_,j)=>td('<button data-digit="'+(j+1)+'" title="登錄類別 '+(j+1)+'">'+(j+1)+'</button>','unit digit')).join('')+td('剩餘欄位','center',2)+td('登錄率','center',2)+td('狀態','center'),'titles');
     tr(td('尚可登錄','left',4)+freq.map((v,j)=>td('<button data-digit="'+(j+1)+'" title="登錄類別 '+(j+1)+'" class="'+(s.armed===j+1?'same':'')+'">'+(9-v)+'</button>','unit remain')).join('')+td(81-filled,'center',2)+td(meter(filled,81),'center',2)+td(stamp,'center'));
     addr.value=coords(cur);expr.value=s.values[cur]||s.notes[cur].join(' ')||'';
     expr.placeholder=s.pencil?'註記中，按 N 返回輸入':'輸入 1 到 9，按 N 註記，按 Tab 移至下一個空格';
     foot.textContent=bad>=0?'數值不符，剩餘更正次數 '+(3-s.errors):message?'請確認目前欄位與數值':s.armed?'已鎖定類別 '+s.armed:stamp
   }
   $('footData').textContent=x?'A 組　'+counts[0]+'　　 B 組　'+counts[1]:'原始　'+counts[0]+'　　 新增　'+counts[1]+'　　 待補　'+(81-filled);
   return cur<0?-1:rev(cur%w,w)+5
 }
 paper.addEventListener('mouseover',e=>{
   if(!quiet||report||!simple||play.active()!=='west')return;
   const foot=$('footHelp'),b=e.target.closest('[data-role]');
   foot.textContent=b?b.dataset.role:foot.dataset.rest
 });
 paper.addEventListener('mouseleave',()=>{
   if(quiet&&!report&&simple&&play.active()==='west')$('footHelp').textContent=$('footHelp').dataset.rest
 });

 function detail(s,x){
  const game=current(),code=x?['','','E01','F01','G01'][game]:selName(s),n=x?x.w:9,m=x?x.h:9,count=n+5;
  const flipped=x?.s.flip,rev=(j,a)=>flipped?a-j-1:j;
  const ix=(i,j)=>rev(i,m)*n+rev(j,n);
  const recent=x?.s.moves[x.s.n-1],cur=x?(x.cursor>=0?x.cursor:x.pick>=0?x.pick:recent?.to??-1):s.selected;
  const selected=cur;
  const colNames=arr(n,j=>letter(rev(j,n)+(x?0:1))+' 區');
  const heads=['庫位','品項編號','品名',...colNames,'合計','覆核'];
  currentCols=[75,104,116,...Array(n).fill(n>10?57:n===10?76:82),84,86];
  const ledger=arr(m,i=>arr(n,j=>{
    const k=ix(i,j),v=x?x.p.b[k]:s.values[k];
    return x?unit(v,x,k):v?10*(1+Math.floor(Math.abs(Math.sin((k+1)*17.139)*731.48))%8)+v:0
  }));
  const totals=ledger.map(sum),overall=sum(totals),stamp=x?(x.done?(x.done.winner?group(x.done.winner)+' 結案':'雙方結案'):x.waiting?'自動覆核中':x.check?'優先覆核':'待登錄'):s.done?'已完成':s.lost?'已退回':s.pencil?'註記中':'登錄中';
  const coords=x?x.coord:address;
  const meta=x?[['批次',code],['異動筆數',x.s.n],['承辦',group(x.p.t)],['配置量',num(overall)],['批次狀態',stamp],['排序',flipped?'遞增':'遞減']]:
      [['批次',code],['可用量',num(overall)],['更正餘額',3-s.errors],['自動補值',s.hints],['狀態',stamp],['鎖定欄值',s.armed||'無']];
  title(tabs[game]+'明細','倉別　主倉',meta,count);
  if(!x)tr(padCells(count),'pad');
  headings(heads);csv=[heads];
  const selVal=s.armed||s.values[s.selected];
  const itemFor=i=>rev(i,m);
  const nameFor=i=>catalogue[itemFor(i)][1];
  const rack=i=>x?pad(m-itemFor(i)):pad(6+i);
  for(let i=0;i<m;i++){
    let cells=td(rack(i),'center')+td(sku(itemFor(i)),'sku left')+td(nameFor(i),'left');
    const codes=[];
    for(let j=0;j<n;j++){
      const k=ix(i,j),number=ledger[i][j],str=String(number);
      let cl='',txt=number||'',attr;
      if(x){
        const v=x.p.b[k];
        if(v)cl+=v===v.toUpperCase()?' aa':' bb';
        if(x.available.has(k))cl+=' reach';
        if(recent?.to===k)cl+=' last';
        if(k===x.pick||k===x.cursor)cl+=' sel';if(k===x.cursor)cl+=' focusLocation';
        attr='data-square="'+k+'"';
      }else{
        cl+=' cellx'+(s.givens[k]?' fixed':number?' posted':'');
        if(k===selected)cl+=' sel picked';
        if(selVal&&match&&s.values[k]===selVal)cl+=' same';
        if(bad===k)cl+=' fault';
        if(s.notes[k].length){txt=s.notes[k].join('');cl+=' noted'}
        attr='data-i="'+k+'"'
      }
      codes.push(txt);
      cells+=td('<button tabindex="'+(k===selected?0:-1)+'" class="'+cl+'" '+attr+' aria-label="'+coords(k)+'　'+(txt||'未登錄')+'">'+txt+'</button>','unit')
    }
    const status=x?(recent?.to!=null&&Math.floor(recent.to/n)===itemFor(i)?'已異動':'正常'):(ledger[i].includes(0)?'待補':'已核對');
    cells+=td(num(totals[i]),'strong tally')+td(status,'tag');
    csv.push([rack(i),sku(itemFor(i)),nameFor(i),...codes,totals[i],status]);
    tr(cells,'record '+(i%2?'zebra':''),selected>=0&&Math.floor(selected/n)===itemFor(i))
  }
  tr(td('合計','left',3)+arr(n,j=>td(num(sum(ledger.map(v=>v[j]))))).join('')+td(num(overall))+td(m+' 項','center'),'rollup');
  const lines=[];
  if(x){
    for(let i=x.s.n-1;i>=Math.max(0,x.s.n-4);i--){
      const mv=x.s.moves[i],old=x.s.states[i],newer=x.s.states[i+1],to=mv.to;
      lines.push('<b>TR-'+String(i+1).padStart(4,'0')+'</b><i>'+group(old.t)+'</i><i>'+sku(Math.floor(to/n))+'</i><i>來源　'+(mv.from===-1?'入庫':coords(mv.from))+'</i><i>入帳　'+coords(to)+'</i><i>登錄值　'+unit(newer.b[to],x,to)+'</i>已覆核')
    }
    if(!lines.length)lines.push('本批次尚無異動。');
    history(lines,count,'最近異動');
    addr.value=cur>=0?coords(cur):'';expr.value=x.pick>=0?coords(x.pick):'';
    addr.placeholder=x.name==='east'?'B3':x.name==='five'?'H8':'E2';expr.placeholder=x.name==='five'?'輸入庫位代碼':'輸入來源與目的庫位';
    $('footHelp').textContent=x.notice?'請確認庫位及移轉條件':(x.pick>=0?'來源　'+coords(x.pick)+'　　可用位置　'+x.available.size:stamp);
  }else{
    const counts=arr(9,j=>s.values.filter(v=>v===j+1).length);
    tr(padCells(count),'pad');
    tr(td('分類彙總','groupnote',3)+counts.map((_,i)=>td('類別 '+(i+1),'center')).join('')+td('合計','center')+td('狀態','center'),'titles');
    tr(td('已登錄數','left',3)+counts.map((t,i)=>td('<button data-digit="'+(i+1)+'" class="'+(s.armed===i+1?'same':'')+'" title="登錄類別 '+(i+1)+'">'+t+'</button>','unit')).join('')+td(sum(counts),'strong')+td(stamp,'center'));
    tr(td('待登錄數','left',3)+counts.map((t,i)=>td('<button data-digit="'+(i+1)+'" title="登錄類別 '+(i+1)+'">'+(9-t)+'</button>','unit')).join('')+td(81-sum(counts),'strong')+td('','center'),'zebra');
    addr.value=address(s.selected);expr.value=s.values[s.selected]||s.notes[s.selected].join(' ')||'';
    $('footHelp').textContent=bad>=0?'數值不符，請重新輸入':message?'請確認目前欄位與數值':s.armed?'已鎖定類別 '+s.armed:stamp;
  }
  $('footData').textContent='品項　'+m+'　　合計　'+num(overall);
  return selected<0?-1:rev(selected%n,n)+4
 }
 function render(reset=false){
   document.body.classList.add('ledger');
   const s=desk.state(),x=play.isBoard()?play.ledgerState():null;counter=0;tableBody='';
   shell(s,x);
   const sel=report?overview():simple?lightSheet(s,x):detail(s,x);
   const cols=[39,19,...currentCols,18],needed=sum(cols);
   if(auto)zoom=Math.max(.65,Math.min(1.15,Math.floor(20*(scrollbox.clientWidth-15)/needed)/20));
   $('zoom').value=Math.round(zoom*100);$('percentage').textContent=$('zoom').value+'%';
   paper.className=(grid?'':'clear ')+(!report&&simple?'simple '+(x?.name||'sudoku'):'');paper.style.zoom=zoom;
   paper.style.height='auto';paper.style.width='100%';paper.style.minWidth=needed+'px';
   const height=scrollbox.clientHeight/zoom;
   const rh=!report&&simple?Math.max(x?.name==='five'?21:26,Math.min(x?.name==='five'?35:42,Math.floor((height-(x?157:256))/(x?x.h:9))-1)):Math.max(22,Math.min(33,Math.floor((height-88)/(report?18:x?.name==='five'?18:16))));
   paper.style.setProperty('--rh',rh+'px');
   const extra=Math.max(1,Math.ceil(height/25)-counter);
   for(let i=0;i<extra;i++)tr(padCells(currentCols.length),'blank');
   paper.innerHTML='<table><colgroup>'+cols.map(w=>'<col style="width:'+w+'px">').join('')+'</colgroup><thead><tr>'+cols.map((_,i)=>'<th class="'+(i===sel+1?'hot':'')+'">'+(i?letter(i-1):'')+'</th>').join('')+'</tr></thead><tbody>'+tableBody+'</tbody></table>';
   if(reset){scrollbox.scrollTo(0,0);$('sheets').querySelector('.current')?.scrollIntoView({block:'nearest',inline:'nearest'})}
   if(x&&x.cursor>=0)paper.querySelector('.focusLocation')?.scrollIntoView({block:'nearest',inline:'nearest'});
   if(x&&!x.done&&x.waiting)play.think()
 }
 function info(){
  dialog('工作表說明','本機範例台帳，品項與數量為示範資料。',[['關閉']],'<table><tr><td>可用量</td><td>期初加上入庫，再扣除出庫和預留。</td></tr><tr><td>庫位盤點</td><td>以 1 至 9 登錄類別，按 Tab 跳至空白欄位。</td></tr><tr><td>調撥及配貨</td><td>依序選擇來源與目的位置，或直接輸入兩個庫位代碼。</td></tr><tr><td>到貨排程</td><td>選擇可用位置登錄。</td></tr><tr><td>出貨排程</td><td>從左上角切換作業區，每批自行選五個位置。按 F9 展開工作表。</td></tr><tr><td>格式</td><td>按 F7 切換簡碼與數量，按 F8 開啟或關閉原始版面。</td></tr><tr><td>復原</td><td>Ctrl + Z 復原，Ctrl + Y 重做。</td></tr></table>')
 }
 function download(){
   const blob=new Blob(['\ufeff'+csv.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'});
   const link=document.createElement('a');link.download=tabs[current()]+'明細.csv';link.href=URL.createObjectURL(blob);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 }
 function changeView(){
  if(modal.open)return;
  if(sheetHub.resume(true))return;
  drop();play.stop();clear();quiet=!quiet;
  if(report&&!quiet){switchReport(false);return}
  mode='常用';build(true);focusGrid()
 }
 function safe(){
  if(sheetHub.active())return sheetHub.leave(0);
  drop();clearTimeout(pending);if(modal.open)modal.close();quiet=true;switchReport(true)
 }
 window.addEventListener('keydown',e=>{
  if(sheetHub.active()){
   if(e.key==='Escape'&&!e.repeat){e.preventDefault();sheetHub.leave(0)}
   e.stopImmediatePropagation();return
  }
  if(e.key==='F7'&&quiet&&!report&&!modal.open){
    e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)setSimple(!simple);return
  }
  if(e.key==='Escape'||e.key==='F8'){
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat)return;
    if(e.key==='F8')changeView();else if(!report||modal.open)safe();else if(!sheetHub.resume(false))switchReport(false);
    return
  }
  if(!quiet||modal.open)return;
  if(e.key==='F1'||e.key==='?'){e.preventDefault();e.stopImmediatePropagation();info();return}
  if(e.target.tagName==='SELECT'||e.target===$('zoom')){if(!play.isBoard())e.stopImmediatePropagation();return}
  if(!report||!e.key.startsWith('Arrow')||e.target.tagName==='SELECT'||e.target.tagName==='INPUT')return;
  e.preventDefault();e.stopImmediatePropagation();
  focus[0]=Math.min(csv.length-2,Math.max(0,focus[0]+(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0)));
  focus[1]=Math.min(11,Math.max(0,focus[1]+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)));render();
  paper.querySelector('.sel')?.scrollIntoView({block:'nearest',inline:'nearest'});
 },true);
 $('fx').addEventListener('dblclick',changeView);
 window.addEventListener('click',e=>{
   if(!quiet||modal.open)return;
   const b=e.target.closest('[data-office]'),cell=e.target.closest('[data-rowid]');
   if(cell){focus=[+cell.dataset.rowid,+cell.dataset.colid];render();focusGrid();return}
   if(!b)return;
   e.stopImmediatePropagation();const id=b.dataset.office,j=+b.dataset.index;
   if(id==='sheet')return sheet(j);
   if(!report&&(id==='key'||id==='qty'))return setSimple(id==='key');
   if(id==='original')return changeView();
   if(id==='download')return download();
   if(id==='info')return info();
   if(id==='all')low=false;
   if(id==='low')low=!low;
   if(id==='sort'){descending=sort===j?!descending:false;sort=j}
   if(id==='loc'){sort=0;descending=false}
   if(id==='qty'){sort=8;descending=false}
   focus=[0,2];render(true);focusGrid()
 },true);
 window.addEventListener('change',e=>{if(quiet&&e.target.dataset.lot)openTab(+e.target.value)},true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&(!report||sheetHub.active()))safe()});
 window.addEventListener('pagehide',()=>{if(sheetHub.active())safe()});
 window.addEventListener('pageshow',e=>{if(e.persisted)safe()});
 return {render,info,nav,sheet,tabs,isSimple:()=>simple}
})();


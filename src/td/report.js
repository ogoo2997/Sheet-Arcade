const Report=(()=>{
  const labels=['出貨批號','配送區域','配送方式','庫位','品名','規格','應出數','已出數','待出數','出貨進度','作業狀態','截單時間'];
  const widths=[38,18,109,88,113,73,126,104,78,78,78,146,88,92,18];
  const areas=['新竹','台中','台北','桃園','嘉義','台南','高雄','宜蘭','新北','苗栗','彰化','基隆'];
  const freight=['超商取貨','店到店','宅配','超商取貨','宅配','店到店'];
  const products=[
    ['A01','洗衣袋','細網 M',108,108],['A02','衣物收納袋','米白 L',85,72],
    ['A03','束口網袋','卡其色',56,56],['A05','防水浴帽','藍灰色',145,68],
    ['B01','長尾夾','25 mm',280,280],['B03','不鏽鋼圓頭夾','黑色',155,133],
    ['B08','翻蓋收納盒','透明 2 號',86,0],['C02','掛式菜瓜布架','瀝水款',72,60],
    ['C06','磨泥器','白色',43,43],['D02','擦手巾','雙貓款',122,95],
    ['D03','竹炭纖維毛巾','深灰色',139,139],['D05','乾髮帽','燕麥色',86,59],
    ['D08','珊瑚絨浴巾','象牙白',61,14],['E01','手提飲料袋','炭灰',97,97],
    ['E04','無痕掛鉤','雙入組',170,0],['F01','起泡網','雙層',132,117],
    ['F03','浴室防滑墊','米色',48,32],['G02','瀝水皂盒','乳白',94,94],
    ['G05','清潔刷','短柄',124,72],['G06','矽膠杯蓋','霧綠',83,83],
    ['H01','資料夾','A4 透明',156,96],['H02','桌面收納盒','三格',45,0],
    ['H05','不鏽鋼衣架','五入組',64,25],['H08','吊掛收納袋','棉麻款',88,58]
  ];
  const rows=products.map(([rack,name,variant,plan,done],i)=>[
    'SO-'+String(10124+i).padStart(6,'0'),areas[(i*5+Math.floor(i/12))%12],freight[i%6],
    rack,name,variant,plan,done,plan-done,done/plan,done===plan?'已完成':done?'處理中':'待揀貨',
    ['11:00','13:30','15:00','16:30'][Math.floor(i/6)]
  ]);
  let sheet=null, visible=rows.slice(), pending=false, sortBy=-1, descending=false, r=0, c=4, all=false;
  const letter=i=>String.fromCharCode(66+i);
  const fmt=n=>n.toLocaleString('en-US');
  const pct=f=>Math.round(f*100)+'%';
  const sum=i=>visible.reduce((a,x)=>a+x[i],0);
  const field=(row,i)=>i===9?pct(row[i]):String(row[i]);
  const notify=()=>{if(typeof reportUpdate==='function')reportUpdate()};
  const today=()=>new Date().toLocaleDateString('zh-TW',{year:'numeric',month:'2-digit',day:'2-digit'});
  function formula(){
    const row=5+r;
    const v=all?visible[0][0]:c===8?'=H'+row+'-I'+row:c===9?'=IFERROR(I'+row+'/H'+row+',0)':field(visible[r],c);
    return {cell:all?'B5':letter(c)+row,value:String(v),pending,count:visible.length,remaining:sum(8)};
  }
  function progress(f){
    return '<div class="rp-progress"><span><i style="width:'+pct(f)+'%"></i></span><b>'+pct(f)+'</b></div>';
  }
  function row(y,content,cls=''){
    return '<tr class="'+cls+'"><th scope="row" data-ry="'+y+'">'+y+'</th><td class="rp-edge"></td>'+content+'<td class="rp-edge"></td></tr>';
  }
  function draw(){
    if(!sheet)return;
    const total=sum(6),done=sum(7),left=sum(8),finished=visible.filter(v=>v[8]===0).length;
    const title='<td class="rp-title" colspan="12"><div><strong>出貨明細彙總表</strong><span>主倉　／　'+(pending?'待出貨批次':'全部批次')+'</span><small>出貨日期　'+today()+'　　　單位　件</small></div></td>';
    const ribbon=[['出貨批次',visible.length],['應出總數',total],['已出數',done],['待出數',left],['完成批次',finished],['出貨率',pct(done/total)]];
    const summary='<td colspan="12" class="rp-summary"><div>'+ribbon.map(([key,val])=>'<span>'+key+'<b>'+(typeof val==='number'?fmt(val):val)+'</b></span>').join('')+'</div></td>';
    const blank='<td></td>'.repeat(labels.length);
    const headings=labels.map((label,i)=>{
      const sorted=i===sortBy;
      return '<td role="columnheader" aria-sort="'+(sorted?(descending?'descending':'ascending'):'none')+'"><button type="button" data-rpsort="'+i+'" title="依'+label+'排序">'+label+'<svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path fill="currentColor" d="'+(sorted?descending?'M5 1h2v5h3l-4 5-4-5h3z':'M5 11h2V6h3L6 1 2 6h3z':'M2 4h8L6 9z')+'"/></svg></button></td>';
    }).join('');
    const lines=visible.map((v,y)=>{
      const cells=v.map((value,x)=>{
        let cls=['rp-code','','','rp-code','rp-left','rp-left rp-muted','rp-num','rp-num','rp-num','rp-rate','','rp-time'][x];
        if(x===8&&value)cls+=' rp-due';
        if(x===10)cls+=v[8]===0?' rp-ok':v[7]?' rp-picking':' rp-wait';
        const text=x===9?progress(value):typeof value==='number'?fmt(value):value;
        return '<td class="'+cls+'" data-rpcell="'+y+','+x+'">'+text+'</td>';
      });
      return row(5+y,cells.join(''),'rp-data'+(y%2?' rp-alt':''));
    }).join('');
    const footer='<td colspan="6" class="rp-left">合計</td>'+[total,done,left].map(n=>'<td class="rp-num">'+fmt(n)+'</td>').join('')+'<td>'+progress(done/total)+'</td><td colspan="2">'+visible.length+' 批</td>';
    const columns=widths.map(w=>'<col style="width:'+w+'px">').join('');
    const axis=widths.map((_,i)=>i?'<th scope="col" data-rx="'+(i-2)+'">'+letter(i-2)+'</th>':'<th><button type="button" data-rpall aria-label="選取全部資料"></button></th>').join('');
    const extra=Array.from({length:Math.max(4,48-visible.length)},(_,i)=>row(visible.length+6+i,blank)).join('');
    sheet.innerHTML='<table aria-label="出貨明細彙總表"><colgroup>'+columns+'</colgroup><thead><tr>'+axis+'</tr></thead><tbody>'+row(1,title)+row(2,summary)+row(3,blank,'rp-gap')+row(4,headings,'rp-labels')+lines+row(visible.length+5,footer,'rp-sum')+extra+'</tbody></table>';
    sheet.scrollTop=0;
    mark();
  }
  function mark(){
    sheet.classList.toggle('rp-all',all);
    sheet.querySelectorAll('.rp-active,.rp-axis').forEach(node=>node.classList.remove('rp-active','rp-axis'));
    sheet.querySelector('[data-rx="'+c+'"]').classList.add('rp-axis');
    sheet.querySelector('[data-ry="'+(r+5)+'"]').classList.add('rp-axis');
    const selected=sheet.querySelector('[data-rpcell="'+r+','+c+'"]');
    selected.classList.add('rp-active');
    return selected;
  }
  function select(y,x,scroll){
    r=Math.max(0,Math.min(visible.length-1,y));
    c=Math.max(0,Math.min(labels.length-1,x));
    all=false;
    const active=mark();
    if(scroll)active.scrollIntoView({block:'nearest',inline:'nearest'});
    notify();
  }
  function reload(){
    visible=rows.filter(item=>!pending||item[8]>0);
    if(sortBy!==-1)visible.sort((a,b)=>{
      const v=a[sortBy],w=b[sortBy],d=typeof v==='number'?v-w:v.localeCompare(w,'zh-TW');
      return descending?-d:d;
    });
    r=0;all=false;draw();notify();
  }
  function sort(i){
    descending=i===sortBy?!descending:i===8;
    c=sortBy=i;
    reload();
  }
  function action(op){
    if(op==='all'||op==='pending'){pending=op==='pending';reload();return}
    if(op==='sort'){sort(8);return}
    if(!sheet)return;
    if(op==='prev'||op==='next')select(r+(op==='prev'?-1:1),c,true);
    else if(op==='left'||op==='right')select(r,c+(op==='left'?-1:1),true);
  }
  function show(host){
    sheet=document.createElement('div');
    sheet.className='rep';sheet.tabIndex=0;
    sheet.setAttribute('aria-label','出貨明細工作表');
    host.replaceChildren(sheet);
    sheet.addEventListener('click',e=>{
      const b=e.target.closest('[data-rpsort],[data-rpcell],[data-rpall]');
      if(!b)return;
      sheet.focus({preventScroll:true});
      if(b.hasAttribute('data-rpsort'))sort(Number(b.dataset.rpsort));
      else if(b.hasAttribute('data-rpall')){all=true;r=c=0;mark();notify()}
      else {const [y,x]=b.dataset.rpcell.split(',').map(Number);select(y,x,false)}
    });
    sheet.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.target!==sheet)return;
      const op={ArrowDown:'next',ArrowUp:'prev',ArrowLeft:'left',ArrowRight:'right',Enter:e.shiftKey?'prev':'next'}[e.key];
      if(op){e.preventDefault();e.stopPropagation();action(op)}
    });
    draw();
  }
  function exportCSV(){
    const quote=value=>'"'+String(value).replace(/"/g,'""')+'"';
    const csv=[labels,...visible.map(a=>a.map((_,i)=>field(a,i)))].map(a=>a.map(quote).join(',')).join('\r\n');
    const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download=pending?'待出貨明細.csv':'出貨明細彙總表.csv';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  return {show,action,formula,exportCSV};
})();

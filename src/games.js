let quiet=true;report=true;
const play=(()=>{
 const games={
  west:{label:'西洋棋',cols:8,rows:8,code:'E01',teams:['白方','黑方'],tile:'KQRBNP',names:'王后車象馬兵',desc:'選自己的棋子，再點綠色落點。橘圈表示可以吃子。兵到底線可升變。'},
  five:{label:'五子棋',cols:15,rows:15,code:'F01',teams:['黑方','白方'],desc:'點擊空白交叉點。橫、直或斜線連成至少五子即勝，沒有禁手。橘點標出上一步。'},
  east:{label:'象棋',cols:9,rows:10,code:'G01',teams:['紅方','黑方'],tile:'KAEHRCP',names:'帥仕相傌俥炮兵',other:'將士象馬車砲卒',desc:'點選棋子後再選落點。綠點可移動，紅框可吃子。紅方先行，將死或困斃即勝。'}
 };
 const list=Object.keys(games),key='sunny.office.boards.v2.',levels=['簡單','普通','進階'],sessions={};
 let active='',pick=-1,cursor=-1,notice='',timer=null,worker=null,blobURL='',seq=0;
 try{const cur=localStorage.getItem(key+'view');if(list.includes(cur))active=cur}catch{}
 const isBoard=()=>!!active&&!report;
 const remember=()=>{try{localStorage.setItem(key+'view',active)}catch{}};
 const spec=()=>games[active],engine=()=>globalThis[active],pieceSide=p=>!p?0:p===p.toUpperCase()?1:-1,player=t=>spec().teams[t===1?0:1];
 function pname(p){
  if(!p)return '';
  const v=spec();return active==='five'?(p==='B'?'黑子':'白子'):(pieceSide(p)<0&&v.other?v.other:v.names)[v.tile.indexOf(p.toUpperCase())]||''
 }
 function face(p){
  if(!p)return '';
  if(active==='east')return '<span class="coin '+(pieceSide(p)>0?'red':'')+'">'+pname(p)+'</span>';
  if(active==='five')return '<span class="stone '+(p==='w'?'ivory':'')+'"></span>';
  return chessIcon(p)
 }
 const coord=i=>i<0?'':String.fromCharCode(65+(i%spec().cols))+(spec().rows-Math.floor(i/spec().cols));
 const parseCoord=str=>{
   const m=str.toUpperCase().match(/^([A-O])([1-9]|1[0-5])$/);if(!m)return -1;
   const x=m[1].charCodeAt(0)-65,y=spec().rows-Number(m[2]);
   return x<spec().cols&&y>=0?y*spec().cols+x:-1
 };
 const compress=m=>[m.from,m.to,m.promo||''];
 const resolve=(available,m)=>available.find(x=>x.from===m[0]&&x.to===m[1]&&(x.promo||'')===m[2]);
 function open(){
  if(sessions[active])return sessions[active];
  const en=engine(),start=en.init(),s={states:[start],moves:[],n:0,level:1,side:1,flip:false,hints:true,saved:false,last:undefined};
  try{
   const raw=localStorage.getItem(key+active);s.last=raw;
   if(raw){
    const a=JSON.parse(raw);
    if(![-1,0,1].includes(a.side)||![0,1,2].includes(a.level)||!Array.isArray(a.moves)||!Number.isInteger(a.n)||a.n<0||a.n>a.moves.length)throw Error('invalid');
    const states=[start],moves=[];
    for(const code of a.moves){
     const pos=states.at(-1),m=resolve(en.moves(pos),code);if(!m||en.result(pos))throw Error('invalid');
     states.push(en.next(pos,m));moves.push(m)
    }
    Object.assign(s,{states,moves,n:a.n,level:a.level,side:a.side,flip:!!a.flip,hints:!!a.hints})
   }
   s.saved=true
  }catch{s.last=undefined}
  return sessions[active]=s
 }
 function save(){
  const s=open();s.saved=false;
  try{
   if(s.last===undefined||s.last!==localStorage.getItem(key+active))return;
   const json=JSON.stringify({moves:s.moves.map(compress),n:s.n,level:s.level,side:s.side,flip:s.flip,hints:s.hints});
   localStorage.setItem(key+active,json);s.last=json;s.saved=true;
  }catch{}
 }
 function stop(){
  seq++;clearTimeout(timer);timer=null;
  if(worker){worker.terminate();worker=null}
  if(blobURL){URL.revokeObjectURL(blobURL);blobURL=''}
 }
 function clearPick(){pick=cursor=-1;notice=''}
 function resetView(){stop();active='';clearPick();remember()}
 function go(id){
  if(id==='td')return sheetHub.open(true);
  if(!['',...list].includes(id))return;
  stop();clearPick();desk.arm(0);active=id;remember();switchReport(false)
 }
 function cycle(step){const a=['',...list,'td'];go(a[(a.indexOf(active)+step+a.length)%a.length])}
 function tabs(){
   const names=sheetHub.names(true);
   $('gameTabs').innerHTML=report?'':'<button data-a="report">'+names[0]+'</button>'+['',...list,'td'].map((id,i)=>'<button data-game="'+id+'" '+(id===active?'class="current" aria-current="page"':'')+'>'+names[i+1]+'</button>').join('');
   document.querySelector('.tabs>[data-a="random"]').hidden=isBoard();
   document.querySelector('.tabs>[data-a="random"]').style.display=isBoard()?'none':''
 }
 const pos=s=>s.states[s.n],ai=(s)=>s.side!==0&&s.side!==pos(s).t;
 function apply(m){
  const s=open(),p=pos(s),newState=engine().next(p,m);
  stop();s.states.length=s.n+1;s.moves.length=s.n;s.states.push(newState);s.moves.push(m);s.n++;
  clearPick();save();build();focusGrid()
 }
 function think(){
  if(timer||worker||!isBoard()||modal.open||document.hidden)return;
  const s=open(),state=pos(s),en=engine(),id=active,turn=seq;
  if(!ai(s)||en.result(state))return;
  const valid=()=>seq===turn&&isBoard()&&active===id&&state===pos(s)&&!document.hidden&&!modal.open;
  const accept=m=>{
   if(!valid()){if(turn===seq)stop();return}
   const legal=en.moves(state),chosen=m&&resolve(legal,compress(m));
   if(chosen||legal[0])apply(chosen||legal[0])
  };
  const fallback=()=>{if(valid()){try{accept(en.best(state,s.level))}catch{accept(null)}}};
  timer=setTimeout(()=>{
   timer=null;if(!valid())return;
   try{
    const src=$('engines').textContent+'\nonmessage=e=>{const {id,p,l}=e.data;postMessage(globalThis[id].best(p,l))}';
    blobURL=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));worker=new Worker(blobURL);
    worker.onmessage=e=>accept(e.data);
    worker.onerror=e=>{e.preventDefault();fallback()};
    worker.postMessage({id,p:state,l:s.level});
    timer=setTimeout(()=>{if(valid())accept(null)},2700)
   }catch{fallback()}
  },310)
 }
 function canStep(s,d){
  if(d>0)return s.n<s.moves.length;
  return s.n>(s.side===-1?1:0)
 }
 function step(d){
  const s=open();if(!canStep(s,d))return;
  stop();do{s.n+=d}while(ai(s)&&canStep(s,d)&&!engine().result(pos(s)));
  clearPick();save();build();focusGrid()
 }
 function restart(){
  const s=open();stop();
  const reset=()=>{s.n=0;s.states=[engine().init()];s.moves=[];clearPick();save();build();focusGrid()};
  if(!s.moves.length)return reset();
  dialog('重新開始'+spec().label,'這一局的棋譜會清除。其他工作表和數獨進度都會保留。',[['取消'],['重新開始',reset]])
 }
 function chooseSquare(i){
  const s=open(),p=pos(s),en=engine();
  if(ai(s)||en.result(p)||i<0||i>=p.b.length)return;
  notice='';cursor=-1;
  if(active==='five'){
   if(!p.b[i])apply({from:-1,to:i});
   return
  }
  if(pieceSide(p.b[i])===p.t){
   pick=pick===i?-1:i;
   if(pick!==-1&&!en.moves(p).some(m=>m.from===pick))notice='這枚棋子目前沒有合法走法。';
   build();return
  }
  const choices=en.moves(p).filter(m=>m.from===pick&&m.to===i);
  if(!choices.length){notice=pick<0?'請先選取'+player(p.t)+'棋子。':'這個位置不能走，請選其他落點。';build();return}
  if(choices.length===1)return apply(choices[0]);
  dialog('選擇升變棋子','選擇兵抵達底線後要換成的棋子。',choices.map(m=>[pname(m.promo),()=>apply(m)]))
 }
 
 function logAt(i){
  const s=open(),m=s.moves[i],p=s.states[i],what=active==='five'?(p.t===1?'B':'w'):p.b[m.from],capture=p.b[m.to]||m.capture;
  return [i+1,player(p.t).slice(0,1)+(active==='five'?'子':pname(what)),coord(m.from)||'－',coord(m.to),m.castle?'易位':m.promo?'升'+pname(m.promo):capture?'吃'+pname(capture):'－']
 }
 const headings=['序號','棋子','起點','終點','備註'];
 function record(){
  const s=open(),rows=[headings,...arr(s.n,logAt)],file=new Blob(['\ufeff'+rows.map(v=>v.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'});
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=spec().label+'-調度紀錄.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 function frame(){
  if(active==='west')return '';
  const e=active==='east',w=e?9:15,h=e?10:15;
  let drawing='<svg class="web" aria-hidden="true" viewBox="0 0 '+w*100+' '+h*100+'" preserveAspectRatio="none"><g fill="none" stroke="'+(e?'#946d39':'#907747')+'" stroke-width="'+(e?2.25:3)+'">';
  for(let i=0;i<h;i++)drawing+='<path d="M50 '+(50+100*i)+'h'+100*(w-1)+'"/>';
  for(let i=0;i<w;i++)drawing+='<path d="M'+(50+100*i)+' 50'+(e&&i>0&&i<w-1?'v400m0 100v400':'v'+100*(h-1))+'"/>';
  if(e){
   drawing+='<path d="M350 50l200 200m0-200L350 250M350 750l200 200m0-200L350 950"/><rect x="40" y="40" width="820" height="920" stroke-width="4"/>';
   for(const y of [2,3,6,7])for(const x of [2,7].includes(y)?[1,7]:[0,2,4,6,8])for(const i of [-1,1])for(const j of [-1,1]){
     if(x+i<0||x+i>8)continue;
     drawing+='<path d="M'+(50+x*100+i*24)+' '+(50+y*100+j*7)+'h'+(-i*17)+'v'+(j*17)+'" stroke-width="3"/>'
   }
   drawing+='</g><g fill="#8a623e" font-family="DFKai-SB,KaiTi,serif" font-size="44" text-anchor="middle"><text x="242" y="516">楚　河</text><text x="657" y="516">漢　界</text>';
  }else{
    drawing+='</g><g fill="#785930">';
    for(const i of [3,11])for(const j of [3,11])drawing+='<circle cx="'+(50+i*100)+'" cy="'+(50+j*100)+'" r="10"/>';
    drawing+='<circle cx="750" cy="750" r="10"/>'
  }
  return drawing+'</g></svg>'
 }
 function boardHTML(s,over,check){
  const p=pos(s),{cols,rows}=spec(),last=s.moves[s.n-1],inds=arr(p.b.length,i=>s.flip?p.b.length-i-1:i);
  const choices=new Set(pick>=0&&s.hints?engine().moves(p).filter(m=>m.from===pick).map(m=>m.to):[]);
  const cells=inds.map(i=>{
   const x=i%cols,y=Math.floor(i/cols),piece=p.b[i];
   const cl=['spot',(x+y)%2?'odd':'',piece?'has':'',i===last?.from||i===last?.to?'prev':'',i===last?.to?'target':'',pick===i?'chosen':'',cursor===i?'cursor':'',choices.has(i)?'hint':'',over?.line?.includes(i)?'wins':'',check&&piece===(p.t>0?'K':'k')?'check':''].join(' ');
   const label=coord(i)+' '+(piece?(active==='five'?'':player(pieceSide(piece)))+pname(piece):'空位');
   return '<button class="'+cl+'" data-square="'+i+'" tabindex="-1" aria-label="'+label+'">'+face(piece)+'</button>'
  }).join('');
  const print=(n,cb)=>arr(n,i=>'<span>'+cb(s.flip?n-1-i:i)+'</span>').join('');
  return '<div class="mat"><div class="ranks">'+print(rows,j=>rows-j)+'</div><div class="field '+active+'" role="group" aria-label="'+spec().label+'棋盤">'+frame()+cells+'</div><div class="files">'+print(cols,k=>String.fromCharCode(65+k))+'</div></div>'
 }

function draw(reset){
  const s=open(),p=pos(s),en=engine(),g=spec(),done=en.result(p),check=!!en.check?.(p);
  renderTools(desk.state());
  const turn=done?(done.winner?player(done.winner)+'勝':'和局'):player(p.t)+(ai(s)?'思考中':'走棋');
  const btn=(a,ic,l,on=false,no=false)=>'<button data-play="'+a+'" class="'+(on?'on':'')+'" '+(no?'disabled':'')+'>'+ico(ic)+l+'</button>';
  const select=(k,opts,t)=>'<select aria-label="'+t+'" data-setting="'+k+'">'+opts.map(([v,n])=>'<option value="'+v+'" '+(v===s[k]?'selected':'')+'>'+n+'</option>').join('')+'</select>';
  const sep='<div class="sep"></div>',output=btn('csv','download','匯出棋譜',false,!s.n);
  const plays=select('side',[[1,'電腦對弈，我執'+player(1)[0]],[-1,'電腦對弈，我執'+player(-1)[0]],[0,'同機雙人']],'對弈模式')+(s.side?select('level',levels.map((t,j)=>[j,t]),'電腦棋力'):'');
  const rotate=btn('flip','reload','翻轉棋盤'),resetBtn=btn('new','add','新局'),back=btn('report','sheet','盤點總表');
  $('ribbon').innerHTML=({
    '常用':plays+sep+resetBtn+rotate+(active==='five'?'':btn('guide','focus','合法落點',s.hints))+sep+output,
    '檔案':resetBtn+sep+output+sep+btn('help','info','操作說明'),
    '資料':output+sep+back,
    '檢視':rotate+btn('grid','grid','格線',grid)+sep+btn('fit','focus','符合視窗',auto)+btn('normal','zoom','100%')+sep+back
  })[mode];
  for(const [a,d] of [['undo',-1],['redo',1]])document.querySelector('header [data-a="'+a+'"]').disabled=!canStep(s,d);
  $('sheets').replaceChildren();
  $('saved').className='line'+(s.saved?'':' warn');$('saved').innerHTML=ico(s.saved?'check':'info')+(s.saved?'已儲存至本機':'未儲存，請勿關閉');
  $('status').textContent=turn;$('footHelp').textContent=g.label+'　'+(s.side?levels[s.level]+'對弈':'同機雙人');
  $('footData').textContent='共 '+s.n+' 手';
  addr.readOnly=false;expr.readOnly=false;
  const last=s.moves[s.n-1],lastCode=last?logAt(s.n-1):null;
  addr.value=coord(cursor>=0?cursor:pick>=0?pick:last?.to??-1);
  addr.placeholder=active==='five'?'H8':active==='west'?'E2':'B3';
  expr.placeholder=active==='five'?'輸入座標，例如 H8':'輸入起點與終點，例如 '+(active==='west'?'E2 E4':'B3 E3');
  expr.value=pick>=0?coord(pick):'';
  $('commit').disabled=!!done||ai(s);
  if(auto)zoom=Math.max(.65,Math.min(1.1,Math.floor(20*Math.min((scrollbox.clientWidth-6)/1110,(scrollbox.clientHeight-3)/514))/20));
  paper.style.zoom=zoom;$('zoom').value=Math.round(zoom*100);$('percentage').textContent=$('zoom').value+'%';
  const width=Math.max(1100,Math.floor(scrollbox.clientWidth/zoom)-2),height=Math.max(510,Math.floor(scrollbox.clientHeight/zoom)-2),field=Math.min(height-175,width-752,678);
  const adjustedWidth=Math.min(width-92,field+814);
  paper.className='games '+(grid?'':'clear ')+(height<615?'short':'');
  paper.style.width=width+'px';paper.style.height=height+'px';paper.style.setProperty('--field',field+'px');
  const columns=Math.ceil((width-40)/71),rows=Math.ceil((height-25)/26);
  let screen='<div class="surface" style="--nx:'+columns+';--ny:'+rows+'">'+arr((columns+1)*(rows+1),i=>{
   const x=i%(columns+1),y=Math.floor(i/(columns+1));
   return '<span class="'+(x&&y?'':'axis')+'">'+(y===0&&x?(x>26?'A':'')+String.fromCharCode(65+(x-1)%26):x===0&&y?y:'')+'</span>'
  }).join('')+'</div>';
  const man=t=>active==='five'?(t===1?'B':'w'):(t===1?'K':'k');
  const unit=t=>{
   const a=t===p.t&&!done,ct=p.b.filter(pc=>pieceSide(pc)===t).length;
   return '<div class="unit '+(a?'active':'')+'"><div class="badge">'+face(man(t))+'</div><div><strong>'+player(t)+'　'+(s.side===0?(t===1?'先手':'後手'):s.side===t?'你':'電腦')+'</strong><small>'+(done?(done.winner===0?'和局':done.winner===t?'勝方':'負方'):a?(ai(s)?'思考中':check?'被將軍':'輪到走棋'):'等待')+'</small></div><div class="count">'+ct+' 子</div></div>'
  };
  const row=items=>items.map(t=>'<span>'+t+'</span>').join('');
  const lines=arr(s.n,i=>'<div class="moveLine '+(i===s.n-1?'last':'')+'">'+row(logAt(i))+'</div>').join('');
  const stats=[['對弈模式',s.side?levels[s.level]+'電腦':'同機雙人'],['上一手',last?(last.from<0?'':coord(last.from)+' → ')+coord(last.to):'尚未走棋']];
  const instructions=done?'按「新局」重新開始，或選「悔棋」退回上一步。':ai(s)?'切換到總表時會暫停，回到棋盤後繼續。':g.desc;
  const action=done?done.reason:check?'將軍，必須解將':pick>=0?coord(pick)+'　'+pname(p.b[pick])+' 已選取':turn;
  
  paper.innerHTML=screen+'<div class="deskBody" style="width:'+adjustedWidth+'px;--fw:'+(field*g.cols/g.rows)+'px;--nc:'+g.cols+';--nr:'+g.rows+'"><div class="mainTitle">庫位調度明細<span class="id">'+g.code+'</span><small>'+g.label+'　/　<b class="'+(check?'alert':'')+'">'+turn+'</b></small></div>'+
   '<div class="layout"><section><div class="strip">配置區<small>'+g.cols+' × '+g.rows+'</small></div><div class="boardWrap">'+boardHTML(s,done,check)+'</div></section>'+
   '<section><div class="strip">調度紀錄<small>'+s.n+' 手</small></div><div class="moveHead">'+row(headings)+'</div><div class="moves">'+lines+'</div><div class="undoBar">'+btn('undo','undo','悔棋',false,!canStep(s,-1))+btn('redo','redo','重做',false,!canStep(s,1))+'</div></section>'+
   '<section><div class="strip">對局摘要<small>'+g.code+'</small></div>'+unit(1)+unit(-1)+stats.map(([k,v])=>'<div class="detail">'+k+'<b>'+v+'</b></div>').join('')+
   '<div class="subtitle">操作提示</div><div class="advice '+(notice||check?'attn':'')+'" role="status"><b>'+(notice||action)+'</b>'+instructions+'</div><div class="actions">'+btn('help','info','規則')+btn(done?'new':'report',done?'add':'sheet',done?'新局':'總表')+'</div></section></div></div>';
  const box=paper.querySelector('.moves');box.scrollTop=box.scrollHeight;
  if(reset)scrollbox.scrollTo(0,0);
  if(!done&&ai(s))think()
 }
 function help(){
  const rule=active==='five'?'黑方先行，使用自由規則。五顆以上連線都算勝，沒有禁手。棋盤落滿而未連線為和局。':active==='east'?'紅方先行，將死或困斃獲勝。將帥不能照面，馬會蹩腿，象不能過河，炮隔一子吃子。同局面同方走第三次為和局，不另判長將或長捉。':'白方先行。支援王車易位、吃過路兵與升變。逼和、子力不足、三次重複或達五十回合規則會自動判和。易位時點王再點王的終點。';
  dialog(spec().label+'規則',rule,[['關閉']],'<p>'+spec().desc+' 可在輸入列輸入 '+(active==='five'?'H8':active==='east'?'B3 E3':'E2 E4')+' 後按 Enter。</p><p>按 Esc 切換盤點總表。Ctrl + Z 悔棋，Ctrl + Y 重做。電腦模式會退到你上一次走棋前。上方選單能切換同機雙人、執子和棋力，沿用目前局面。</p>')
 }
 function submit(){
  if(ai(open()))return;
  const source=editing==='addr'?addr:expr;
  const tokens=source.value.trim().toUpperCase().replace(/^([A-O]\d{1,2})([A-O]\d{1,2})$/,'$1 $2').split(/[\s,，→-]+/).map(parseCoord);
  if(tokens.some(i=>i<0)||tokens.length>(active==='five'?1:2)){
   notice='座標有誤，請依棋盤邊緣的字母和數字輸入。';build()
  }else if(tokens.length===2){
   const s=open();if(pieceSide(pos(s).b[tokens[0]])!==pos(s).t){notice='起點沒有己方棋子。';build()}
   else{pick=tokens[0];chooseSquare(tokens[1])}
  }else chooseSquare(tokens[0]);
  editing=false;if(!modal.open)focusGrid()
 }
 function command(id){
  switch(id){
   case 'undo':return step(-1);
   case 'redo':return step(1);
   case 'csv':return record();
   case 'new':return restart();
   case 'help':return help();
   case 'report':return switchReport(true);
   case 'normal':return setZoom(1);
   case 'fit':auto=true;break;
   case 'grid':grid=!grid;break;
   case 'flip':open().flip=!open().flip;save();break;
   case 'guide':open().hints=!open().hints;save();break;
   case 'cancel':clearPick();break;
   case 'commit':return submit();
   default:return
  }
  build();focusGrid()
 }
 document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||modal.open)return;
  const {square,game,play,a}=b.dataset;
  if(game!==undefined){e.stopImmediatePropagation();go(game);return}
  if(!isBoard())return;
  if(square!=null){e.stopImmediatePropagation();chooseSquare(+square);if(!modal.open)focusGrid();return}
  if(play||['undo','redo','commit','cancel'].includes(a)){e.stopImmediatePropagation();command(play||a)}
 },true);
 document.addEventListener('change',e=>{
  if(!isBoard()||!e.target.dataset.setting)return;
  const s=open(),k=e.target.dataset.setting,n=Number(e.target.value);
  if(k==='level'&&[0,1,2].includes(n))s.level=n;
  if(k==='side'&&[1,-1,0].includes(n)){s.side=n;s.flip=n===-1}
  stop();clearPick();save();build();focusGrid()
 });
 document.addEventListener('keydown',e=>{
  if(!isBoard()||modal.open||e.isComposing)return;
  const k=e.key.toLowerCase(),s=open(),g=spec();
  if(k==='escape'||k==='f1'||k==='?')return;
  if(e.target===expr||e.target===addr){
    e.stopImmediatePropagation();if(k==='enter'){e.preventDefault();submit()}return
  }
  if(e.target.tagName==='SELECT'||e.target===$('zoom')){e.stopImmediatePropagation();return}
  if((e.ctrlKey||e.metaKey)&&['z','y'].includes(k)){e.preventDefault();e.stopImmediatePropagation();step(k==='y'||e.shiftKey?1:-1);return}
  if((e.ctrlKey||e.metaKey)||e.altKey)return;
  if(k==='enter'&&e.target.closest?.('button'))return;
  if(!['enter',' ','backspace','arrowup','arrowdown','arrowleft','arrowright'].includes(k))return;
  e.preventDefault();e.stopImmediatePropagation();if(ai(s))return;
  if(k==='backspace')return step(-1);
  if(cursor<0)cursor=pick>=0?pick:(s.moves[s.n-1]?.to??Math.floor(g.rows/2)*g.cols+Math.floor(g.cols/2));
  if(k==='enter'||k===' '){if(!e.repeat){const ix=cursor;chooseSquare(ix);if(pick>=0)cursor=ix}return}
  const d=(s.flip?-1:1)*({arrowup:-g.cols,arrowdown:g.cols,arrowleft:-1,arrowright:1})[k],t=cursor+d;
  if(t>=0&&t<g.cols*g.rows&&(Math.abs(d)>1||Math.floor(cursor/g.cols)===Math.floor(t/g.cols)))cursor=t;
  build()
 },true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(isBoard())think()});
 modal.addEventListener('close',()=>{if(isBoard())think()});
 return {tabs,stop,isBoard,help,cycle,resetView,draw,go,think,clearPick,active:()=>active,
 ledgerState(){const s=open(),p=pos(s),e=engine();return {s,p,name:active,w:spec().cols,h:spec().rows,pick,cursor,notice,done:e.result(p),check:e.check?.(p),waiting:ai(s),coord,
 available:new Set(!s.hints||pick<0?[]:e.moves(p).filter(m=>m.from===pick).map(m=>m.to)), step:canStep}}}
})();


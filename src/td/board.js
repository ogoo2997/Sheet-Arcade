const board=$('board'),canvas=$('canvas'),ctx=canvas.getContext('2d');
let cw=1,ch=1,bw=1,bh=1,lastPaint=0,gridTiles=[];
const same=(p,x,y)=>p&&p.x===x&&p.y===y;
function renderGrid(){
 const stops=TD.maps[g.map].stops,route=currentPath(),road=new Map();
 updateNavigator();
 const reentered=new Set(),showRoute=opts.flow||!!walk;
 for(let i=0;i<route.length;i++){
  const [x,y]=route[i],id=key(x,y);
  if(road.has(id))reentered.add(id);
  else road.set(id,{i})
 }
 if(showRoute&&!deep()){
  for(const mark of Route.guides(legs[markedLeg]||route,reentered)){
   road.get(key(mark.x,mark.y)).angle=mark.angle
  }
 }
 board.classList.toggle('singleLeg',markedLeg>=0);
 set('cols',arr(TD.W,i=>'<div>'+letter(i)+'</div>').join(''));
 set('rows',arr(TD.H,i=>'<span class="rn">'+(i+3)+'</span>').join(''));
 const flying=TD.air(waveView(),g);
 board.classList.toggle('airwave',flying);
 let html='';
 for(let y=0;y<TD.H;y++)for(let x=0;x<TD.W;x++){
  const k=key(x,y),seg=road.get(k),s=stopAt(x,y),t=anyAt(x,y),at=coord(x,y);
  let cl='tile',content='',desc='',styleText='';
  if(s>=0){
   cl+=' stop '+(s===0?'begin':s===stops.length-1?'end':'via');
   desc=stopLabel(s)+'，點選查看 '+legText(Math.min(s,legs.length-1));
   content=s===0?'入':s===stops.length-1?'出':'<span>'+(isPlay()?s:two(s))+'</span>'
  }else if(t&&t.type!=null){
   const draft=isDraft(t);
   cl+=draft?' sample':' made';if(t.mastery)cl+=' refined';if(t.evolved)cl+=' evolved';if(t.type>=8)cl+=' special';
   styleText='--color:'+tints[t.type]+';--tint:'+cuts[t.type]+';';desc=(draft?'樣品 ':'成品 ')+gemTitle(t);
   content=deep()?two(t.type+1)+t.level:'<span class="stonecell">'+(isPlay()?jewel(t.type,23,t.evolved):'<i class="seedDot"></i>'+codes[t.type])+'<small>'+(t.mastery?'+'+t.mastery:t.level)+'</small></span>'
  }else if(t?.slab!=null){
   const s=Forge.slabs[t.slab];cl+=' stone engraved';desc=slabTitle(t);
   styleText='--hue:'+s.color+';';
   content=deep()?(s.modern?'9'+t.slab:'8'+t.slab+t.rank):'<span>'+word(s.alias[0],s.code)+'</span>'+
     (s.modern?'':'<i style="width:'+t.rank*30+'%"></i>')
  }else if(t){
   cl+=' stone';desc='原石';content=deep()?'0':isPlay()?'<svg viewBox="0 0 28 24" width="24" height="21"><path d="M1 16L5 7 15 2 23 7 27 16 22 21 5 21Z" fill="#879294"/><path fill="#bac2bf" d="M5 7 15 2 23 7 15 11Z"/><path fill="#a5b0ad" d="M1 16 5 7 15 11 9 17Z"/><path fill="#64737a" d="M9 17 26 15 22 21 5 21Z"/></svg>':'<span>封</span>'
  }else if(seg&&showRoute){
   cl+=' road';desc='輸送動線';
   if(deep())content=100+seg.i;
   else if(seg.angle!=null)content='<span class="arrow" style="transform:rotate('+seg.angle+'deg)">'+icon('right',14)+'</span>';
   else if(reentered.has(k)&&markedLeg<0)cl+=' crossing'
  }else{
   cl+=' free';desc='空白';if(deep())content=String((17*(k+1)+23*x*y+19)%94+4)
  }
  if(t&&t===selection)cl+=' selected';
  if((x+1)%5===0)cl+=' col5';
  if((y+1)%5===0)cl+=' row5';
  if(legCells.has(k)&&opts.flow)cl+=' traced';
  html+='<div class="'+cl+'" data-k="'+k+'" style="'+styleText+'" role="gridcell" aria-label="'+at+' '+desc+'">'+content+'</div>'
 }
 set('tiles',html);gridTiles=Array.from($('tiles').children);highlightCell()
}
function highlightCell(){
 const p=hover||focusCell||selection;
 [...$('cols').children].forEach((c,i)=>c.classList.toggle('hot',p?.x===i));
 [...$('rows').children].forEach((c,i)=>c.classList.toggle('hot',p?.y===i));
 $('tiles').querySelector('.pointed')?.classList.remove('pointed');
 if(p)gridTiles[key(p.x,p.y)]?.classList.add('pointed')
}
function formula(){
 if(cover)return;
 const p=hover||selection||focusCell;
 let value=stageInfo();
 if(p){
  const {x,y}=p,t=anyAt(x,y);
  if(t?.type!=null){
   const f=towerStats(t);
   value=gemTitle(t)+'　｜　'+traitOf(t)+'　｜　'+word('處理量','傷害')+' '+f.damage+'　'+word('範圍','射程')+' '+fixed(f.range)+' 格　間隔 '+fixed(f.delay,3)+' 秒'
  }else if(t?.slab!=null)value=slabTitle(t)+'　｜　'+slabEffect(Forge.slabs[t.slab],t.rank,t);
  else if(t)value=word('封存格，點選可拆除。','石牆可以拆除。石板只能使用本波的五顆寶石製作。');
  else if(stopAt(x,y)>=0){
   const i=Math.min(stopAt(x,y),legs.length-1);
   value=legText(i)+'　'+(legs[i].length-1)+' 格　｜　點選切換區段，固定節點不可放置。'
  }
  if(deep())value='=SUMIF(取樣清單!B:B,"'+coord(x,y)+'",取樣清單!F:F)'
 }
 if(document.activeElement!==$('addr'))$('addr').value=p?coord(p.x,p.y):'A1';
 $('expr').value=value
}

function resizeBoard(){
 if(cover)return;
 layoutMap();
 const r=board.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2,5000/Math.max(1,r.width),4200/Math.max(1,r.height));
 if(!r.width||!r.height)return;
 bw=r.width;bh=r.height;cw=bw/TD.W;ch=bh/TD.H;
 const w=Math.round(bw*dpr),h=Math.round(bh*dpr);
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 ctx.setTransform(w/bw,0,0,h/bh,0,0);syncAxes()
}
const X=x=>(x+.5)*cw,Y=y=>(y+.5)*ch;
function rect(x,y,w,h,r,fill,stroke){
 ctx.beginPath();
 if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);
 if(fill){ctx.fillStyle=fill;ctx.fill()}
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke()}
}
function rangePaint(){
 if(deep())return;
 if((opts.flow||walk)&&TD.air(waveView(),g)){
  ctx.save();ctx.lineWidth=2;ctx.strokeStyle='#438cc1';ctx.setLineDash([5,6]);ctx.globalAlpha=.7;
  let from=null,leg=-1;for(const [x,y] of TD.maps[g.map].stops){
   const traced=leg>=0&&leg===markedLeg;leg++;
   ctx.lineWidth=traced?3.5:2;ctx.strokeStyle=traced?'#105e98':'#438cc1';ctx.globalAlpha=traced?.85:markedLeg>=0?.18:.45;
   if(from){const dx=X(x)-X(from[0]),dy=Y(y)-Y(from[1]);ctx.beginPath();ctx.moveTo(X(from[0])+Math.sign(dx)*cw/2,Y(from[1])+Math.sign(dy)*ch/2);ctx.lineTo(X(x)-Math.sign(dx)*cw/2,Y(y)-Math.sign(dy)*ch/2);ctx.stroke()}
   from=[x,y]
  }
  ctx.restore()
 }
 const t=hover&&anyAt(hover.x,hover.y)||selection;
 if(t?.type==null&&t?.slab==null)return;
 const s=Forge.slabs[t.slab],stats=s?Forge.pulse(t,waveView()):TD.effective(g,t);
 const r=s?stats.radius:stats.range,col=s?s.color:tints[t.type];
 ctx.save();ctx.beginPath();ctx.ellipse(X(t.x),Y(t.y),r*cw,r*ch,0,0,Math.PI*2);
 ctx.fillStyle=col+'0e';ctx.fill();ctx.setLineDash([5,4]);ctx.strokeStyle=col+'a6';ctx.lineWidth=1.3;ctx.stroke();
 if(isPlay()){
  const radii=new Set([stats.auraRange,stats.armorRange,stats.zoneRange,stats.outerRange]);
  for(const radius of radii){
   if(!(radius>0))continue;
   ctx.beginPath();ctx.ellipse(X(t.x),Y(t.y),radius*cw,radius*ch,0,0,Math.PI*2);
   ctx.setLineDash([]);ctx.strokeStyle=col;ctx.fillStyle=col+'14';ctx.fill();ctx.stroke()
  }
 }
 ctx.restore()
}

function paintWalk(){
 // Draw the moving end and a short trail along actual visited cells. In
 // particular this follows the corners of a player-built detour.
 const {path,step,leg}=walk,k=Math.floor(step),part=step-k;
 const [x,y]=path[k],[a,b]=path[k+1]||path[k];
 const px=X(x+(a-x)*part),py=Y(y+(b-y)*part),u=Math.min(cw,ch);
 const color=TD.air(waveView(),g)?'#215cb9':'#007950';
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
 ctx.beginPath();
 for(const [x,y] of legs[leg])ctx.lineTo(X(x),Y(y));
 ctx.lineWidth=Math.max(2,u*.22);ctx.strokeStyle=color+'58';ctx.stroke();
 ctx.beginPath();
 for(let j=Math.max(0,k-5);j<=k;j++)ctx.lineTo(X(path[j][0]),Y(path[j][1]));
 ctx.lineTo(px,py);ctx.lineWidth=Math.max(2,u*.26);ctx.strokeStyle=color;ctx.stroke();
 const atStop=part===0&&stopAt(x,y)>=0;
 ctx.beginPath();ctx.arc(px,py,atStop?u*.62:u*.39,0,2*Math.PI);
 ctx.lineWidth=atStop?2.4:1.7;ctx.strokeStyle=atStop?'#f0a025':'#fff';
 if(!atStop){ctx.fillStyle='#e67d0b';ctx.fill()}
 ctx.stroke();ctx.restore()
}
function paint(){
 if(cover)return;
 lastPaint=performance.now();if(lastPaint-lastMiniTime>85||!active())drawMini();ctx.clearRect(0,0,bw,bh);rangePaint();
 if(walk)paintWalk();
 ctx.textBaseline='middle';ctx.textAlign='center';
 if(!deep())for(const e of effects){
  if(e.kind==='pulse'){
   const s=Forge.slabs[e.slab],u=e.age/e.duration;
   ctx.save();ctx.globalAlpha=.65*(1-u);
   ctx.beginPath();ctx.ellipse(X(e.x),Y(e.y),cw*e.radius*(.32+.68*u),ch*e.radius*(.32+.68*u),0,0,Math.PI*2);
   ctx.lineWidth=isPlay()?2:1;ctx.strokeStyle=s.color;ctx.fillStyle=s.color+'1f';
   if(!isPlay())ctx.setLineDash([3,3]);
   ctx.fill();ctx.stroke();ctx.restore();continue
  }
  if(e.kind!=='shot')continue;
  ctx.save();const u=e.age/e.duration,col=tints[e.type];ctx.globalAlpha=1-u;
  ctx.beginPath();ctx.moveTo(X(e.x),Y(e.y));ctx.lineTo(X(e.tx),Y(e.ty));ctx.strokeStyle=col;ctx.lineWidth=isPlay()?2.6:1.3;ctx.stroke();
  if(e.radius>0){
    const r=e.radius*(.24+.76*u);
    ctx.beginPath();ctx.ellipse(X(e.tx),Y(e.ty),cw*r,ch*r,0,0,Math.PI*2);
    ctx.fillStyle=col+'28';ctx.fill();ctx.stroke()
  }
  const d=Math.min(1,u*2.5);
  ctx.beginPath();ctx.arc(X(e.x+(e.tx-e.x)*d),Y(e.y+(e.ty-e.y)*d),isPlay()?4:2.7,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();ctx.restore()
 }
 const enemies=g.enemies.slice().sort((a,b)=>a.dist-b.dist);
 const last=[];
 for(const e of enemies){
  let x=X(e.x),y=Y(e.y);
  const boss=e.type===4,small=e.type===3,ratio=Math.max(0,e.hp/e.maxHp);
  let h=Math.max(14,Math.min(ch*.78,27)),w=Math.min(cw*.94,h*(small?.86:boss?1.72:1.32));
  if(small)h*=.83;
  if(boss)h*=1.13;
  const a=last[last.length-1];
  if(a&&!deep()&&Math.abs(a.x-x)<w*.9&&Math.abs(a.y-y)<h*.87){
    const shift=e.id%2?1:-1;
    if(Math.abs(a.x-x)<Math.abs(a.y-y))x+=shift*cw*.23;else y+=shift*ch*.21
  }
  last.push({x,y});
  if(deep()){
   const xx=Math.round(e.x)*cw,yy=Math.round(e.y)*ch;
   rect(xx+1,yy+1,cw-2,ch-2,0,'#fff1d5');ctx.fillStyle='#9e5112';ctx.font='600 13px Calibri,Arial';ctx.fillText(Math.ceil(e.hp+(e.shield||0)),xx+cw/2,yy+ch/2,cw-2);
   continue
  }
  const color=e.slow>0||e.fieldSlow>0?'#006c86':['#9c5e1b','#c74033','#475670','#97631f','#8c304c','#2866ad','#298254','#7842a6'][e.type];
  const fill=e.slow>0||e.fieldSlow>0?'#ccf5fb':['#fff4cc','#ffe5da','#e6ecfa','#fff8e1','#ffe1eb','#dcecff','#dcf6de','#eedaff'][e.type];
  const label=e.air&&e.type===0?word('空','翼'):isPlay()?['兵','快','甲','群','王','盾','生','突'][e.type]:['普','急','重','小',cw<30?'專':'專車','保','回','限'][e.type];
  rect(x-w/2,y-h/2,w,h,isPlay()?5:3,isPlay()?color:fill,color);
  ctx.fillStyle=isPlay()?'white':color;ctx.font='bold '+Math.round(Math.min(h*.64,14,w*(label.length===2?.43:.8)))+'px "Microsoft JhengHei",sans-serif';ctx.fillText(label,x,y-1);
  const weakened=e.armorCut>0||e.fieldCut>0||e.slateCut>0||e.markTime>0||e.shred>0;
  if(isPlay()&&(e.stun>0||weakened||e.burn>0)){
   const status=e.stun>0?'#f6ac16':weakened?'#bd36b1':'#f35412';
   rect(x-w/2-1.5,y-h/2-1.5,w+3,h+3,4,null,status)
  }
  if(e.shield>0)rect(x-w/2+1,y-h/2-1,(w-2)*e.shield/e.maxShield,2.5,0,'#44baff');
  rect(x-w/2+1,y+h/2-2,w-2,2.7,0,'#e1dcd4');
  rect(x-w/2+1,y+h/2-2,(w-2)*ratio,2.7,0,ratio>.55?'#269570':ratio>.25?'#e09220':'#db503f')
 }
 if(!deep())for(const e of effects){
  if(e.kind==='shot'||e.kind==='pulse')continue;
  const u=e.age/e.duration,x=X(e.x),y=Y(e.y)-ch*(.35+.62*u);
  ctx.save();ctx.globalAlpha=Math.min(1,2-2*u);ctx.font='bold 13px "Segoe UI",sans-serif';
  const income=e.kind==='kill'||e.kind==='bonus';
  const val=e.kind==='skill'?e.value:(income?'+':'−')+e.value;
  const tint=e.slab!=null?Forge.slabs[e.slab]?.color:tints[e.type];
  ctx.lineWidth=3;ctx.strokeStyle='#fff';ctx.strokeText(val,x,y);ctx.fillStyle=e.kind==='skill'?tint||'#304f56':income?'#08754a':'#bd322e';ctx.fillText(val,x,y);ctx.restore()
 }
}
function tileEvent(e){const el=e.target.closest('[data-k]');if(!el)return null;const k=+el.dataset.k;return {x:k%TD.W,y:Math.floor(k/TD.W)}}
board.addEventListener('pointermove',e=>{
 if(e.pointerType==='touch'||dragging)return;
 const p=tileEvent(e);if(!p||same(hover,p.x,p.y))return;hover=p;highlightCell();formula();paint()
});
board.addEventListener('pointerleave',()=>{hover=null;highlightCell();formula();paint()});
board.addEventListener('click',e=>{
 const p=tileEvent(e);if(!p)return;
 board.focus({preventScroll:true});hover=null;cellClick(p.x,p.y)
});
board.addEventListener('contextmenu',e=>{e.preventDefault();resetPointer();refresh(false)});

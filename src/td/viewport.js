const mapScroll=$('mapScroll'),matrixView=$('matrixView'),miniMap=$('minimap'),miniCtx=miniMap.getContext('2d');
document.documentElement.style.setProperty('--grid-x',TD.W);
document.documentElement.style.setProperty('--grid-y',TD.H);
let reportScale=100,markedLeg=-1,legs=[],legCells=new Set(),lastMiniTime=-200;
let lastViewWidth=0,lastViewHeight=0,scrollXRatio=.5,scrollYRatio=.5;
let dragState=null,dragging=false,swallowClick=false,miniDrag=null;
const stopLabel=i=>i===0?'入口':i===legs.length?'出口':two(i);
const legText=i=>stopLabel(i)+' → '+stopLabel(i+1);
function walkLabel(){
 const preview=$('preview'),i=walk?walk.leg:markedLeg;
 preview.disabled=active();
 preview.title=active()?'暫停後可試走':'沿當前動線試走一次，不會放置或開始波次';
 preview.setAttribute('aria-pressed',String(!!walk));
 put('previewLabel',walk?'停止試走':'試走全程');
 put('legLabel',i<0?'':legText(i)+'　'+(legs[i].length-1)+' 格');
 $('legs').querySelector('.walking')?.classList.remove('walking');
 if(walk)$('legs').children[i]?.classList.add('walking')
}
// Presentation only. Never tick combat, use the draw stream or save the cursor.
function toggleWalk(){
 if(active()||cover)return;
 if(walk){
  walk=null;renderGrid();formula();paint();return
 }
 if(zoom>100)zoomTo(100);
 markedLeg=-1;
 const path=currentPath();
 walk={path,leg:0,step:0,start:0,speed:Math.max(12,(path.length-1)/16),hold:.2};
 renderGrid();formula();paint()
}
function advanceWalk(elapsed){
 if(!walk)return;
 const w=walk,leg=legs[w.leg];
 if(w.hold>0)w.hold-=elapsed;
 else if(w.step>=w.path.length-1){
  walk=null;renderGrid();formula();paint();return
 }else if(w.step>=w.start+leg.length-1){
  w.leg++;w.start=w.step;walkLabel()
 }else{
  const end=w.start+leg.length-1;
  w.step=Math.min(end,w.step+w.speed*elapsed);
  if(w.step===end)w.hold=.23
 }
 paint()
}
function updateNavigator(){
 const path=currentPath(),stops=TD.maps[g.map].stops;
 legs=Route.segments(g.map,path);legCells.clear();
 const names=stops.map((_,i)=>stopLabel(i));
 if(markedLeg>=legs.length||!opts.flow)markedLeg=-1;
 if(markedLeg>=0)for(const [x,y] of legs[markedLeg])legCells.add(key(x,y));
 set('legs',legs.map((seg,i)=>'<button title="檢視區段" data-action="leg:'+i+'" aria-pressed="'+(i===markedLeg)+'"><span>'+names[i]+'</span><i>→</i><span>'+names[i+1]+'</span><b>'+(seg.length-1)+'</b></button>').join(''));
 put('routeTitle',TD.air(waveView(),g)?'空運區段':'地面區段');
 put('mapDistance',path.length-1);walkLabel();
 lastMiniTime=-200
}
function drawMini(){
 if(cover||!miniMap.clientWidth||!bw||!bh)return;
 lastMiniTime=performance.now();
 const c=miniCtx,w=miniMap.width,h=miniMap.height,dx=w/TD.W,dy=h/TD.H;
 c.clearRect(0,0,w,h);
 function dot(x,y,size,col){
  c.fillStyle=col;c.fillRect((x+.5)*dx-size/2,(y+.5)*dy-size/2,size,size)
 }
 function drawPath(path,color,width){
  c.beginPath();c.lineWidth=width;c.lineJoin='round';c.strokeStyle=color;
  for(const [x,y] of path)c.lineTo((x+.5)*dx,(y+.5)*dy);
  c.stroke()
 }
 if(opts.flow||walk){
  drawPath(currentPath(),TD.air(waveView(),g)?'#6297bd':'#84bfa3',7);
  if(markedLeg>=0&&legs[markedLeg])drawPath(legs[markedLeg],'#0a6545',9)
 }
 for(const p of g.rocks)dot(p.x,p.y,8,deep()||p.slab==null?'#a6b1ac':Forge.slabs[p.slab].color);
 for(const p of [...g.towers,...g.draft])dot(p.x,p.y,11,deep()?'#50665b':tints[p.type]);
 const stops=TD.maps[g.map].stops;
 stops.forEach(([x,y],i)=>dot(x,y,16,deep()?'#155940':!i?'#167553':i===stops.length-1?'#b95317':'#234562'));
 if(walk){
  const [x,y]=walk.path[Math.floor(walk.step)];dot(x,y,17,'#eb9220')
 }
 for(const e of g.enemies)dot(e.x,e.y,12,'#bd6232');
 if(zoom>100){
  const x=mapScroll.scrollLeft*w/bw,y=mapScroll.scrollTop*h/bh,vw=mapScroll.clientWidth*w/bw,vh=mapScroll.clientHeight*h/bh;
  c.beginPath();c.rect(0,0,w,h);c.rect(x,y,vw,vh);c.fillStyle='#21403323';c.fill('evenodd');
  c.lineWidth=4;c.strokeStyle='#116844';c.strokeRect(x+2,y+2,vw-4,vh-4)
 }
}
function goLeg(i){
 if(cover||!legs[i])return;
 opts.flow=true;markedLeg=markedLeg===i?-1:i;refresh();
 if(zoom>100&&markedLeg>=0){
  const seg=legs[i],[x,y]=seg[Math.floor(seg.length/2)];
  centerMap((x+.5)/TD.W,(y+.5)/TD.H)
 }
}
function syncAxes(){
 if(cover)return;
 if(mapScroll.clientWidth===lastViewWidth&&mapScroll.clientHeight===lastViewHeight){
  scrollXRatio=bw>lastViewWidth?mapScroll.scrollLeft/(bw-lastViewWidth):.5;
  scrollYRatio=bh>lastViewHeight?mapScroll.scrollTop/(bh-lastViewHeight):.5
 }
 $('cols').style.transform='translateX('+-mapScroll.scrollLeft+'px)';
 $('rows').style.transform='translateY('+-mapScroll.scrollTop+'px)';
 drawMini()
}
function layoutMap(){
 // Size the map and the frozen headers from one integral cell edge.
 const roomX=matrixView.clientWidth-$('corner').offsetWidth;
 const roomY=matrixView.clientHeight-$('corner').offsetHeight;
 if(roomX<=0||roomY<=0)return;
 const fit=Math.min(roomX/TD.W,roomY/TD.H);
 const u=Math.max(1,zoom===100?Math.floor(fit):Math.round(fit*zoom/100));
 const x=TD.W*u,y=TD.H*u,a=Math.min(roomX,x),b=Math.min(roomY,y);
 const px=x+'px',py=y+'px';
 if(board.style.width!==px||board.style.height!==py||a!==lastViewWidth||b!==lastViewHeight){
  matrixView.style.setProperty('--view-x',a+'px');
  matrixView.style.setProperty('--view-y',b+'px');
  matrixView.style.setProperty('--cell',u+'px');
  board.style.width=$('cols').style.width=px;
  board.style.height=$('rows').style.height=py;
  board.style.setProperty('--unit',u+'px');
  board.style.setProperty('--tileW',u+'px');
  board.classList.toggle('tight',u<35);
  board.classList.toggle('tiny',u<19);
  matrixView.classList.toggle('compactCells',u<17);
   matrixView.classList.toggle('tinyCells',u<12);
  mapScroll.scrollLeft=scrollXRatio*(x-a);mapScroll.scrollTop=scrollYRatio*(y-b);
  lastMiniTime=-200
 }
 lastViewWidth=a;lastViewHeight=b
}
function ensureVisible(t){
 if(!t)return;
 const a=mapScroll.clientWidth,b=mapScroll.clientHeight,x=X(t.x),y=Y(t.y);
 if(x-cw/2<mapScroll.scrollLeft||x+cw/2>mapScroll.scrollLeft+a)mapScroll.scrollLeft=x-a/2;
 if(y-ch/2<mapScroll.scrollTop||y+ch/2>mapScroll.scrollTop+b)mapScroll.scrollTop=y-b/2;
 syncAxes()
}
function centerMap(x,y){
 mapScroll.scrollLeft=x*bw-mapScroll.clientWidth/2;
 mapScroll.scrollTop=y*bh-mapScroll.clientHeight/2;syncAxes()
}
function syncZoom(){
 const s=$('scale');
 s.min=cover?75:100;s.max=cover?140:250;s.step=cover?5:25;
 s.value=cover?reportScale:zoom;
 put('scaleLabel',s.value+'%');
 board.classList.toggle('zoomed',zoom>100);
 $('navigator').querySelector('[data-action=detail]').disabled=zoom===250;
 $('scaleLabel').title=cover?'重設縮放':'顯示全圖'
}
function resetView(){
 markedLeg=-1;zoom=100;mapScroll.scrollTop=mapScroll.scrollLeft=0;syncZoom()
}
function zoomTo(z,at){
 if(cover){reportScale=Math.min(140,Math.max(75,z));$('report').style.zoom=reportScale/100;syncZoom();return}
 const before=mapScroll.getBoundingClientRect();
 const x=at?.x??mapScroll.clientWidth/2,y=at?.y??mapScroll.clientHeight/2;
 const ax=(mapScroll.scrollLeft+x)/bw,ay=(mapScroll.scrollTop+y)/bh;
 const pin=focusCell&&Math.abs(X(focusCell.x)-mapScroll.scrollLeft-x)<=x&&Math.abs(Y(focusCell.y)-mapScroll.scrollTop-y)<=y;
 zoom=Math.min(250,Math.max(100,z));
 hover=null;syncZoom();resizeBoard();
 const after=mapScroll.getBoundingClientRect();
 mapScroll.scrollLeft=ax*bw-(at?x+before.left-after.left:after.width/2);
 mapScroll.scrollTop=ay*bh-(at?y+before.top-after.top:after.height/2);
 if(!at&&pin)ensureVisible(focusCell);
 if(z===100&&markedLeg!==-1){markedLeg=-1;renderGrid()}
 syncAxes();highlightCell();formula();paint()
}
function toggleNav(){
 if(cover)return;
 const open=!$('navigator').clientWidth;
 $('navigator').style.display=open?'flex':'none';
 resizeBoard();syncAxes();paint()
}
function expandView(){
 if(cover)return;
 const on=document.body.classList.toggle('expanded');
 put('expand',on?'收合 F9':'展開 F9');
 $('expand').title=on?'收合工作表 F9':'展開工作表 F9';
 resizeBoard();syncAxes();paint()
}
mapScroll.addEventListener('scroll',syncAxes,{passive:true});
matrixView.addEventListener('wheel',e=>{
 if(!e.ctrlKey&&!e.metaKey||!e.deltaY)return;
 e.preventDefault();const r=mapScroll.getBoundingClientRect();
 zoomTo(zoom-25*Math.sign(e.deltaY),{x:Math.max(0,Math.min(r.width,e.clientX-r.left)),y:Math.max(0,Math.min(r.height,e.clientY-r.top))})
},{passive:false});
function locateMini(e){
 const r=miniMap.getBoundingClientRect();
 if(!r.width||!r.height)return;
 if(zoom===100)zoomTo(175);
 centerMap((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
}
miniMap.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;
 if(e.isTrusted&&miniDrag===null){miniMap.setPointerCapture(e.pointerId);miniDrag=e.pointerId}
 locateMini(e)
});
miniMap.addEventListener('pointermove',e=>{if(miniMap.hasPointerCapture(e.pointerId))locateMini(e)});
miniMap.addEventListener('lostpointercapture',e=>{if(miniDrag===e.pointerId)miniDrag=null});
mapScroll.addEventListener('pointerdown',e=>{
 swallowClick=false;
 if(zoom<=100||e.button>1||dragState)return;
 if(e.button===1)e.preventDefault();
 dragState={id:e.pointerId,x:e.clientX,y:e.clientY,l:mapScroll.scrollLeft,t:mapScroll.scrollTop}
},true);
window.addEventListener('pointermove',e=>{
 const d=dragState;if(!d||e.pointerId!==d.id)return;
 const x=d.x-e.clientX,y=d.y-e.clientY;
 if(!dragging&&Math.hypot(x,y)<5)return;
 if(!dragging){
  dragging=swallowClick=true;hover=null;highlightCell();formula();paint();
  if(e.isTrusted)mapScroll.setPointerCapture(d.id);
  board.classList.add('dragging')
 }
 mapScroll.scrollLeft=d.l+x;mapScroll.scrollTop=d.t+y;
},true);
function releaseDrag(e){
 if(miniDrag!==null&&(e.pointerId===undefined||e.pointerId===miniDrag)){
  if(miniMap.hasPointerCapture(miniDrag))miniMap.releasePointerCapture(miniDrag);
  miniDrag=null
 }
 if(!dragState||e.pointerId!==undefined&&e.pointerId!==dragState.id)return;
 if(mapScroll.hasPointerCapture(dragState.id))mapScroll.releasePointerCapture(dragState.id);
 dragState=null;dragging=false;board.classList.remove('dragging')
}
for(const event of ['pointerup','pointercancel','blur'])window.addEventListener(event,releaseDrag,true);
mapScroll.addEventListener('click',e=>{
 if(swallowClick){swallowClick=false;e.stopPropagation();e.preventDefault()}
},true);

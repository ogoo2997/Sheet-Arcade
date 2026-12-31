const paths={
 play:'M6 4l13 8-13 8Z',pause:'M7 5v14m10-14v14',left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',up:'M5 12l7-7 7 7M5 19l7-7 7 7',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',x:'M6 6l12 12M18 6L6 18',tick:'M5 12l5 5L20 6',search:'M21 21l-5-5 M18 10A7.5 7.5 0 1 1 3 10a7.5 7.5 0 1 1 15 0',
 table:'M3 4H21V20H3ZM3 9h18M3 14h18M9 4v16',save:'M4 3h13l4 4v14H4zM8 3v6h8V3M8 21v-7h9v7',
 cloud:'M7 18H6a4.5 4.5 0 0 1-.7-8.94A7 7 0 0 1 19 10a4 4 0 0 1 0 8h-2M9 15l2.5 2.5L16 12',
 branch:'M4 6h5a4 4 0 0 1 4 4v4a4 4 0 0 0 4 4h4m-4-4 4 4-4 4M6 3v6H1V3zM13 10c0-3 2-4 4-4h4m-4-4 4 4-4 4',
 scan:'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M2 12h20M7 8v1m4-1v1m3-1v1m3-1v1M7 15v1m4-1v1m3-1v1m3-1v1',
 cold:'M12 2v20M4 7l16 10M4 17L20 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-1-4m10 12-1-4 4-1M7 18l1-4-4-1M17 6l-1 4 4 1',
 batch:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 audit:'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 flag:'M5 22V4q4-2 8 0t7 0v10q-4 2-7 0t-8 0',sheet:'M5 2h10l4 4v16H5zM14 2v6h5m-10 4h6m-6 5h6',
 parcel:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
 budget:'M3 5h15v3M4 4h14M3 5v14h18V8H5c-3 0-3-4 0-4M21 12h-6v4h6',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 11l3 3 5-5',
 chart:'M3 3v17h18M7 15v-4m5 4V6m5 9V8',refresh:'M20 9a8 8 0 1 0 0 6m0-12v6h-6',
 help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.7 2.5c-1.2.8-1.7 1.1-1.7 2.5M12 17v.2',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',sort:'M8 4v16m-4-4 4 4 4-4m4 4V4m-4 4 4-4 4 4',filter:'M3 4h18l-7 8v7l-4 2v-9z',
 location:'M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 wipe:'M3 6h18M9 3h6M5 6l2 15h10l2-15M10 10v7m4-7v7',
 auto:'M6 6h13l-3-3m3 3-3 3M20 10v4a4 4 0 0 1-4 4H5l3-3m-3 3 3 3M4 14v-4a4 4 0 0 1 2-4',
 dots:'M4 4h16v16H4zM9 9h6v6H9z',clock:'M12 6v6l4 2M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0',
 focus:'M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M9 12h6m-3-3v6',undo:'M8 5l-5 5 5 5M3 10h12a5 5 0 0 1 0 10h-3'
};
const icon=(id,size=17)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(id==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(id==='pause'?3:1.7)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[id]||paths.table)+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const tints=['#c23849','#2360bb','#137755','#b4740a','#7942ad','#47648e','#007e99','#9a507d','#506277','#00866a','#19734b','#bc2937','#493955','#b44724','#a77708','#97223f','#0e513d','#aa7011','#b84283','#478132','#008890'];
const cuts=['#ec4660','#3484e9','#13aa76','#f5b126','#a55ae7','#95accc','#20bcd1','#dc84af','#b1c5d8','#24be92','#43b672','#ef3646','#514263','#fc6052','#ffc027','#cb1842','#126449','#ecaa17','#ff84c9','#93cd32','#14c8c7'];
const labels=['整批處理','延緩流速','持續降速','多線處理','空運專用','陸運快件','高速分流','周邊加速','整批延緩','單件降速','多線處理','空運減阻','周邊增產','大批分揀','大批降速','持續加熱','隨機停滯','單件減阻','陸運加急','區域減速','陸運減阻'];
const codes=['紅','藍','翠','黃','紫','鑽','海','蛋','銀','玉','孔','晶','貓','星','彩','血','闇','金','粉','鈾','帕'];
const gemLetters=['R','S','E','T','A','D','Q','O'];
const gradeNames=['','碎裂','瑕疵','普通','無瑕','完美','巨型'];
const difficultyNames=['輕量','標準','高負載'];
const rank=n=>['','Ⅰ','Ⅱ','Ⅲ','Ⅳ','Ⅴ','Ⅵ'][n]||'';
const titleOf=t=>t.evolved?word(towerName(t.type)+(t.evolved===2?'・二次加工':'・進階'),TD.evolution(t)?.name||towerName(t.type)):towerName(t.type);
const tag=(t)=>titleOf(t)+' '+rank(t.level)+(t.mastery?' +'+t.mastery:'');
// The compact labels keep recipe rows and inventory cells readable.
const gemCode=t=>gemLetters[t.type]+t.level;
const recipeCode=r=>r.needs.map((id,i)=>gemLetters[id]+r.grades[i]).join(' + ');
function gemTitle(t){
 if(!isPlay()||t.type>=8)return tag(t);
 return gradeNames[t.level]+(t.level===6?'':'的')+towerName(t.type)+'　'+gemCode(t)+(t.mastery?' +'+t.mastery:'')
}
function jewel(i,size=24,evolved=false){
 if(deep())return '<i class="colorchip" style="background:'+tints[i]+'"></i>';
 const shape=i>=8?[[12,1],[18,4],[23,10],[20,18],[12,23],[4,18],[1,10],[6,4]]:[
 [[12,1],[22,9],[19,17],[12,23],[5,17],[2,9]],
 [[12,1],[20,6],[20,18],[12,23],[4,18],[4,6]],
 [[7,2],[17,2],[21,6],[21,18],[17,22],[7,22],[3,18],[3,6]],
 [[12,1],[22,12],[12,23],[2,12]],
 [[12,1],[21,7],[19,17],[12,23],[5,17],[3,7]],
 [[6,4],[18,4],[23,10],[12,22],[1,10]],
 [[6,3],[18,3],[22,9],[18,20],[6,20],[2,9]],
 [[12,1],[20,5],[23,12],[19,20],[12,23],[5,20],[1,12],[4,5]]
 ][i];
 const center=shape.map(([x,y])=>[12+(x-12)*.52,11+(y-12)*.50]);
 let svg='<svg class="crystal" aria-hidden="true" viewBox="0 0 24 24" width="'+size+'" height="'+size+'"><polygon fill="'+cuts[i]+'" points="'+shape.join(' ')+'"/>';
 shape.forEach((p,j)=>{
  const k=(j+1)%shape.length,[x,y]=p,[xx,yy]=shape[k],d=(x+xx)*.6+y+yy;
  svg+='<polygon fill="'+(d<33?'white':'#061835')+'" opacity="'+(d<33?.55-(d-14)/70:.10+(d-30)/90)+'" points="'+[p,shape[k],center[k],center[j]].join(' ')+'"/>'
 });
 svg+='<polygon fill="'+cuts[i]+'" points="'+center.join(' ')+'"/><path fill="#fff" opacity=".32" d="M'+center[0]+' L'+center[1]+' 12,12 '+center[center.length-1]+'Z"/><polygon fill="none" stroke="'+tints[i]+'" stroke-width=".65" points="'+shape.join(' ')+'"/>';
 if(evolved===2)svg+='<path d="M4 7L12 3L20 7L20 16L12 21L4 16Z" fill="none" stroke="#ffdb6a" stroke-width="2"/><path d="M5 9L9 12L12 6L15 12L19 9L17 16H7Z" stroke="#946003" stroke-width=".6" fill="#fff8b6"/>';
 else if(evolved)svg+='<path d="M4 7L12 3L20 7L20 16L12 21L4 16Z" fill="none" stroke="#ffdb6a" stroke-width="2"/><path d="M12 4L14 10L19 12L14 14L12 20L10 14L5 12L10 10Z" fill="#fff8c5"/>';
 else if(i>=8)svg+='<path fill="#fff5d2" d="M12 3L14 9 20 11 14 14 12 20 10 14 4 11 10 9Z"/>';
 return svg+'</svg>'
}
function badge(i,size=22,evolved=false){return '<span class="badge" style="background:'+cuts[i]+'15">'+jewel(i,size,evolved)+'</span>'}

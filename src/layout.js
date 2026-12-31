// Measure the worksheet at auto-fit, before applying any manual zoom.
// Only the coded play area is square. Inventory and quantity columns keep
// their assigned widths, including when the surrounding viewport is wider.
function ledgerLayout(width,height,dataCols,board,report,simple){
 const cols=[39,19,...dataCols,18];
 const total=()=>cols.reduce((a,b)=>a+b,0);
 const fit=Math.max(.65,Math.min(1.15,Math.floor(20*(width-15)/total())/20));
 const available=height/fit;
 let rh;
 if(!report&&simple){
   const first=6; // Row numbers, margin and four product columns precede play.
   const n=board?.w||9,rows=board?.h||9;
   const reserved=board?170:261;
   rh=Math.max(n===15?22:27,Math.min(cols[first],Math.floor((available-reserved)/rows)));
   cols.fill(rh,first,first+n)
 }else{
   rh=Math.max(22,Math.min(33,Math.floor((available-88)/(report?18:board?.name==='five'?18:16))))
 }
 return {fit,rh,cols,needed:total()}
}

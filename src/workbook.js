// Only create the TD document when its worksheet is opened for the first time.
// Reuse it between visits so that the current placement and viewport survive.
window.sheetHub=(()=>{
 let frame=null,visible=false,returnToTD=false,icons=false;
 const names=raw=>raw?['庫存總覽','數獨','西洋棋','五子棋','象棋','寶石 TD']:ledger.tabs;
 function wake(){
  if(!visible)return;
  const api=frame.contentWindow.tdSheet;
  if(!api){
   frame.remove();frame=null;visible=false;returnToTD=false;
   document.body.classList.remove('tdActive');
   switchReport(true);
   dialog('出貨排程','無法載入工作表。請下載完整的 HTML，使用瀏覽器開啟。',[['關閉']]);
   return
  }
  frame.contentWindow.focus();
  api.wake(icons)
 }
 function open(raw=false){
  if(visible)return;
  switchReport(true);
  visible=true;icons=raw;
  document.body.classList.add('tdActive');
  if(!frame){
   frame=document.createElement('iframe');
   frame.id='tdFrame';frame.title='出貨排程';
   frame.addEventListener('load',wake);
   frame.srcdoc=tdDocument;
   document.body.appendChild(frame)
  }else if(frame.contentWindow.tdSheet)wake()
 }
 function leave(index,raw=false){
  if(!visible||!Number.isInteger(index)||index<0||index>4)return;
  visible=false;
  frame.contentWindow.tdSheet?.sleep();
  document.body.classList.remove('tdActive');
  returnToTD=index===0;
  ledger.sheet(index,raw)
 }
 function resume(raw){
  if(!report||!returnToTD)return false;
  open(raw);
  return true
 }
 return {open,leave,resume,names,active:()=>visible,forget(){returnToTD=false}}
})();

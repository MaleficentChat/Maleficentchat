/* Extracted from index.html; kept at the original execution point. */
/* Dedicated, full-height room browser panel. */
(function(){
  var panel=document.getElementById("kpRoomsPanel");
  var open=document.getElementById("openRoomsPanel");
  var close=document.getElementById("closeRoomsPanel");
  if(!panel||!open||!close)return;
  function show(){panel.classList.remove("hidden");document.body.classList.add("kp-rooms-panel-open");var search=document.getElementById("roomSearch");if(search)search.focus({preventScroll:true});}
  function hide(){panel.classList.add("hidden");document.body.classList.remove("kp-rooms-panel-open");open.focus({preventScroll:true});}
  open.addEventListener("click",show);
  close.addEventListener("click",hide);
  panel.addEventListener("click",function(event){if(event.target===panel)hide();});
  document.addEventListener("keydown",function(event){if(event.key==="Escape"&&!panel.classList.contains("hidden"))hide();});
})();

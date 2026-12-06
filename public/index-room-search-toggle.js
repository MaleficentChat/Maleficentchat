/* Extracted from index.html; kept at the original execution point. */
(function(){
  const toggle=document.getElementById('mcRoomSearchToggle');
  const row=document.getElementById('mcRoomSearchRow');
  const input=document.getElementById('roomSearch');
  if(!toggle||!row)return;
  toggle.addEventListener('click',function(){
    const open=row.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded',String(open));
    if(open&&input)input.focus();
    if(!open&&input){input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));}
  });
})();

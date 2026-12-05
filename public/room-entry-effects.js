
(function(){
  'use strict';
  const valid=new Set(['royal-portal','butterfly-dreams','cosmic-arrival','crystal-wave','enchanted-garden','aurora-lights']);
  const glyphs={
    'royal-portal':['✦','✧','✨','⋆','✶'],
    'butterfly-dreams':['🦋','🦋','✧','🦋'],
    'cosmic-arrival':['✦','✧','⋆','✷','·'],
    'crystal-wave':['◇','✧','❖','✦'],
    'enchanted-garden':['✧','✿','❀','•','✨'],
    'aurora-lights':['✦','✧','·','✷']
  };
  function themeFor(room){
    const name=String(room?.name||'').toLowerCase();
    return name.includes('adult')?'adult':'teen';
  }
  function run(style,room){
    if(!valid.has(style)||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    document.querySelectorAll('.mc-room-entry-overlay').forEach(node=>node.remove());
    const overlay=document.createElement('div');
    overlay.className='mc-room-entry-overlay mc-room-theme-'+themeFor(room);
    overlay.dataset.style=style;
    overlay.setAttribute('aria-hidden','true');
    const options=glyphs[style]||glyphs['royal-portal'];
    const count=style==='butterfly-dreams'?9:16;
    for(let i=0;i<count;i++){
      const particle=document.createElement('span');
      particle.className='mc-room-entry-particle';
      particle.textContent=options[i%options.length];
      particle.style.setProperty('--x',(7+Math.random()*86)+'%');
      particle.style.setProperty('--y',(45+Math.random()*48)+'%');
      particle.style.setProperty('--size',(12+Math.random()*14)+'px');
      particle.style.setProperty('--dx',(-55+Math.random()*110)+'px');
      particle.style.setProperty('--delay',(Math.random()*.22)+'s');
      overlay.appendChild(particle);
    }
    document.body.appendChild(overlay);
    const header=document.getElementById('roomName');
    if(header){
      header.classList.remove('mc-room-entry-header-glow');
      header.style.setProperty('--mc-room-entry-a',themeFor(room)==='adult'?'#e9b95e':'#4da9ff');
      header.style.setProperty('--mc-room-entry-b',themeFor(room)==='adult'?'#ffdf9a':'#7ce7ff');
      void header.offsetWidth;
      header.classList.add('mc-room-entry-header-glow');
      window.setTimeout(()=>header.classList.remove('mc-room-entry-header-glow'),1450);
    }
    window.setTimeout(()=>overlay.remove(),1500);
  }
  window.MCRoomEntryEffects={
    play(room,user){
      const prefs=user?.roomEntryEffects&&typeof user.roomEntryEffects==='object'?user.roomEntryEffects:{enabled:true,style:'royal-portal'};
      if(prefs.enabled===false)return;
      run(valid.has(prefs.style)?prefs.style:'royal-portal',room);
    },
    preview(style,room){run(style,room||{name:'Teen Chat'});}
  };
})();

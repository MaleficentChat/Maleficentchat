/* Extracted from index.html; kept at the original execution point. */
// Keep the Login/Register tabs responsive even if the main application bundle is stale in cache.
(function(){
  const login=document.getElementById("tabLogin"), register=document.getElementById("tabRegister");
  if(!login||!register)return;
  function showLoginMode(isLogin){
    login.classList.toggle("active",isLogin); register.classList.toggle("active",!isLogin);
    document.querySelectorAll("#auth .register-only").forEach(function(el){el.classList.toggle("hidden",isLogin);});
    ["displayName","registerEmail","dateOfBirth","gender","confirmPassword"].forEach(function(id){const el=document.getElementById(id);if(el)el.required=!isLogin;});
    const pass=document.getElementById("password"); if(pass)pass.autocomplete=isLogin?"current-password":"new-password";
    const submit=document.getElementById("authSubmit"); if(submit)submit.textContent=isLogin?"Login":"Register";
    const msg=document.getElementById("authMsg"); if(msg)msg.textContent="";
  }
  login.addEventListener("click",function(){showLoginMode(true);},true);
  register.addEventListener("click",function(){showLoginMode(false);},true);

  // Do not authenticate and reload while the main bundle is still starting.
  // That old recovery path created an endless login loop whenever app.js was
  // delayed or failed before registering its real submit handler.
  const form=document.getElementById("authForm");
  if(form&&!form.dataset.safeSubmitGuard){
    form.dataset.safeSubmitGuard="true";
    form.addEventListener("submit",function(event){
      if(window.__MC_APP_READY__) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const msg=document.getElementById("authMsg");
      const button=document.getElementById("authSubmit");
      if(msg)msg.textContent="Maleficent Chat is still loading. Please wait a moment, then tap Login again.";
      if(button){
        button.disabled=true;
        button.textContent="Loading…";
        setTimeout(function(){
          if(window.__MC_APP_READY__){
            button.disabled=false;
            button.textContent="Login";
            if(msg)msg.textContent="";
          }
        },1200);
      }
    },true);
  }
})();

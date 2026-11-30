const themeToggle=document.getElementById('themeToggle');
function updateThemeButton(){
 const dark=document.documentElement.dataset.theme==='dark';
 themeToggle.textContent=dark?'Светлая тема':'Тёмная тема';
 themeToggle.setAttribute('aria-pressed',String(dark));
 themeToggle.setAttribute('aria-label',dark?'Включить светлую тему':'Включить тёмную тему');
}
themeToggle.onclick=()=>{
 const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
 document.documentElement.dataset.theme=theme;
 try{localStorage.setItem('monitor-theme',theme)}catch(e){}
 updateThemeButton();
};
updateThemeButton();

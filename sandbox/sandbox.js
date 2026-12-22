'use strict';
(async()=>{
 const status=document.querySelector('#sandbox-status'), start=document.querySelector('#startup p');
 let worker, n=0, pending=new Map(), ready=false;
 const nativeFetch=window.fetch.bind(window);
 const rpc=(action,args={})=>new Promise((resolve,reject)=>{
  const id=++n;pending.set(id,{resolve,reject});worker.postMessage({id,action,...args});
 });
 function showError(msg){status.textContent='Ошибка запуска';start.textContent=msg;document.querySelector('#startup h1').textContent='Не удалось запустить песочницу';}
 const boot=async()=>{
  worker=new Worker('./engine.js');
  worker.onmessage=({data:r})=>{const p=pending.get(r.id);if(!p)return;pending.delete(r.id);r.error?p.reject(Error(r.error)):p.resolve(r);};
  worker.onerror=e=>{for(const p of pending.values())p.reject(Error(e.message||'Ошибка загрузки Python'));pending.clear();};
  start.textContent='Загружаем движок Python для работы в браузере и открываем отдельную тестовую базу…';
  await rpc('init');ready=true;
  const api=async(url,options={})=>{
   const u=String(url);
   if(!u.startsWith('/api/'))return nativeFetch(url,options);
   const method=options?.method||'GET';
   const out=await rpc('request',{path:u,method,body:options?.body||''});
   if(method==='POST'&&out.code<400)status.textContent='Сохранено в браузере';
   return new Response(out.buffer,{status:out.code,headers:out.headers});
  };
  window.fetch=api;
  const js=document.createElement('script');js.src='./app.js';
  js.onload=()=>{
   document.addEventListener('click',async e=>{
    const a=e.target.closest('a[href^="/api/"][download]');
    if(!a||e.defaultPrevented)return;
    e.preventDefault();
    try{
     const r=await api(a.getAttribute('href'));
     if(!r.ok)throw Error((await r.json()).error||'Ошибка выгрузки');
     const blob=await r.blob(), u=URL.createObjectURL(blob);
     const save=document.createElement('a');save.href=u;save.download=(r.headers.get('Content-Disposition')||'').match(/filename="([^"]+)"/)?.[1]||'eska.xlsx';
     document.body.append(save);save.click();save.remove();setTimeout(()=>URL.revokeObjectURL(u),15000);
    }catch(error){alert(error.message);}
   });
  };
  document.head.append(js);
  const backup=document.querySelector('#sandbox-backup');backup.disabled=false;
  backup.onclick=async()=>{
   try{const r=await rpc('backup'),u=URL.createObjectURL(new Blob([r.buffer],{type:'application/vnd.sqlite3'}));
    const a=document.createElement('a');a.href=u;a.download='ESKA-test-backup-'+new Date().toISOString().slice(0,10)+'.sqlite';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),15000);
   }catch(e){alert(e.message);}
  };
  status.textContent='База открыта · изменения сохраняются';
 };
 try{
  if(!navigator.locks){showError('Браузер не поддерживает безопасную блокировку локальной базы. Откройте в Chrome или Edge.');return;}
  await navigator.locks.request('eska-browser-sandbox-v1',{ifAvailable:true},async lock=>{
   if(!lock){showError('Песочница уже открыта в другой вкладке. Закройте её и обновите страницу.');return;}
   await boot();
   await new Promise(()=>{});
  });
 }catch(e){showError(String(e.message||e));}
})();

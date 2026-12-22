'use strict';
let py, request, ready=false, blocked=false;
const sync=populate=>new Promise((resolve,reject)=>py.FS.syncfs(populate,e=>e?reject(e):resolve()));
const actualRuntime='https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
const isLocal=location.hostname==='127.0.0.1'||location.hostname==='localhost';
const runtime=isLocal?'../runtime/':actualRuntime;
let chain=Promise.resolve();
self.onmessage=({data})=>{
 chain=chain.then(async()=>{
  const {id,action,path,method,body}=data;
  try{
   if(action==='init'){
    importScripts(runtime+'pyodide.js');
    py=await loadPyodide({indexURL:new URL(runtime,location.href).href});
    await py.loadPackage(['sqlite3','pydecimal']);
    py.FS.mkdir('/eska-data');
    py.FS.mount(py.FS.filesystems.IDBFS,{},'/eska-data');
    await sync(true);
    py.FS.mkdir('/app');
    const files=await (await fetch('./source.json')).json();
    for(const [name,source] of Object.entries(files))py.FS.writeFile('/app/'+name,source);
    py.FS.writeFile('/app/bridge.py',await (await fetch('./bridge.py')).text());
    await py.runPythonAsync("import sys\nsys.path.insert(0,'/app')\nimport bridge\nbridge.init()");
    await sync(false);
    request=py.runPython('bridge.request');
    ready=true;
    self.postMessage({id,ok:true});return;
   }
   if(!ready||blocked)throw new Error('Локальное хранилище недоступно. Перезагрузите страницу.');
   if(action==='backup'){
    await sync(false);
    const raw=py.FS.readFile('/eska-data/test.sqlite');
    self.postMessage({id,buffer:raw.buffer},[raw.buffer]);return;
   }
   if(action==='request'){
    const result=JSON.parse(request(path,method,body||''));
    if(method==='POST'&&result.code<400){
     try{await sync(false)}catch(e){blocked=true;throw new Error('Не удалось записать базу в браузер. Сохранение не подтверждено; дальнейшие изменения остановлены.')}
    }
    const raw=Uint8Array.from(atob(result.body),s=>s.charCodeAt(0));
    self.postMessage({id,code:result.code,headers:result.headers,buffer:raw.buffer},[raw.buffer]);
   }
  }catch(e){self.postMessage({id,error:String(e.message||e)});}
 });
};

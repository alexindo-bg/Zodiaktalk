// Daftar proyek: disimpan di browser (localStorage) dan disinkronkan otomatis ke server (/api/projects).
window.Store=(function(){
  const BASE='zodiaktalk-projects-v2';
  let KEY=BASE, enabled=null, timer=null, retry=0, busy=false, listeners=[], state=null;
  let q={push:[],del:[]};
  const setState=s=>{if(state!==s){state=s;listeners.forEach(f=>f(s))}};
  // Daftar proyek dipisah per akun. Data versi tanpa login pindah ke akun pertama yang masuk.
  function use(user){
    KEY=BASE+':'+user; enabled=null; q={push:[],del:[]};
    try{
      const old=localStorage.getItem(BASE);
      if(old!==null&&localStorage.getItem(KEY)===null){localStorage.setItem(KEY,old);localStorage.removeItem(BASE)}
      const sq=JSON.parse(localStorage.getItem(KEY+':q')||'null'); if(sq&&Array.isArray(sq.push)&&Array.isArray(sq.del)) q=sq;
    }catch{}
  }
  const valid=p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&p.data;
  function raw(){
    let txt=null;
    try{txt=localStorage.getItem(KEY); if(!txt) return []; return JSON.parse(txt).filter(valid)}
    catch{ // data rusak: amankan salinannya sebelum tertimpa
      try{if(txt)localStorage.setItem(KEY+'-rusak',txt)}catch{}
      return [];
    }
  }
  const all=()=>raw().filter(p=>!p.sys); // proyek saja; catatan sistem (audiens, invoice, rate card) disembunyikan
  const write=list=>{try{localStorage.setItem(KEY,JSON.stringify(list));return true}catch{return false}};
  const saveQ=()=>{try{localStorage.setItem(KEY+':q',JSON.stringify(q))}catch{}};
  const mark=id=>{q.del=q.del.filter(x=>x!==id);if(!q.push.includes(id))q.push.push(id);saveQ();schedule()};
  const rev=p=>Number(p.rev||p.updated)||0;
  const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null;
  function add(name,data,extra={}){
    const now=Date.now();
    const p={id:now.toString(36)+Math.random().toString(36).slice(2,8),name,created:now,updated:now,rev:now,
      uploaded:day(extra.uploaded),link:typeof extra.link==='string'?extra.link:'',ups:extra.ups&&typeof extra.ups==='object'?extra.ups:undefined,data:JSON.parse(JSON.stringify(data))};
    if(!write([...raw(),p])) return null; mark(p.id); return p;
  }
  function update(id,patch,touch=true){
    const list=raw(), p=list.find(p=>p.id===id); if(!p) return false;
    Object.assign(p,patch,touch?{updated:Date.now()}:{},{rev:Date.now()}); const ok=write(list); if(ok) mark(id); return ok;
  }
  function remove(id){
    const ok=write(raw().filter(p=>p.id!==id));
    if(ok){q.push=q.push.filter(x=>x!==id);if(!q.del.includes(id))q.del.push(id);saveQ();schedule(300)}
    return ok;
  }
  // Catatan sistem per akun (audiens, invoice, rate card): disimpan & disinkronkan seperti proyek, tetapi tidak muncul di daftar proyek.
  const sysId=n=>'sys'+n;
  const sysGet=(n,def)=>{const p=raw().find(x=>x.id===sysId(n)); return p?p.data:def};
  function sysSet(n,data){
    const list=raw(), now=Date.now(); let p=list.find(x=>x.id===sysId(n));
    if(p){p.data=JSON.parse(JSON.stringify(data));p.updated=p.rev=now}
    else list.push({id:sysId(n),name:'sys:'+n,sys:true,created:now,updated:now,rev:now,data:JSON.parse(JSON.stringify(data))});
    const ok=write(list); if(ok) mark(sysId(n)); return ok;
  }
  function migrate(oldKey,clean){
    try{
      const old=localStorage.getItem(oldKey);
      if(old&&localStorage.getItem(KEY)===null&&add('Proyek sebelumnya',clean(JSON.parse(old)))) localStorage.removeItem(oldKey);
    }catch{}
  }

  // ---- Sinkronisasi ke server ----
  async function api(body,keepalive=false){
    const r=await fetch('/api/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive});
    if(r.status===401){location.replace('/login.html');throw new Error('login')}
    if(!r.ok) throw new Error('server '+r.status);
    return r.json();
  }
  function schedule(ms=1500){
    if(enabled===false) return;
    setState('saving'); clearTimeout(timer); timer=setTimeout(flush,ms);
  }
  async function flush(keepalive=false){
    if(enabled===false||busy) return;
    if(enabled===null){ try{await pull(false)}catch{return} if(enabled===false) return }
    if(!q.push.length&&!q.del.length){setState('saved');return}
    busy=true;
    try{
      if(q.del.length){const ids=q.del.slice(0,50); await api({op:'delete',ids},keepalive); q.del=q.del.filter(x=>!ids.includes(x))}
      while(q.push.length){
        const ids=q.push.slice(0,10), sent=raw().filter(p=>ids.includes(p.id)), ver=new Map(sent.map(p=>[p.id,rev(p)]));
        if(sent.length) await api({op:'save',projects:sent},keepalive);
        // hanya hapus dari antrean jika proyek tidak berubah lagi selama pengiriman
        const now=new Map(raw().map(p=>[p.id,rev(p)]));
        q.push=q.push.filter(x=>!(ids.includes(x)&&(!now.has(x)||now.get(x)===ver.get(x))));
        saveQ();
      }
      saveQ(); retry=0; setState('saved');
    }catch(e){
      saveQ(); setState('offline'); retry=Math.min(retry+1,6); clearTimeout(timer); timer=setTimeout(flush,Math.min(60000,5000*2**retry));
    }finally{busy=false}
    if(q.push.length||q.del.length) schedule(500);
  }
  // Ambil data server lalu gabungkan (versi terbaru menang); yang hanya ada di satu sisi disalin ke sisi lain.
  async function pull(notify=true){
    const d=await api({op:'list'});
    enabled=!!d.enabled; if(!enabled){setState('local');return false}
    const local=raw(), byId=new Map(local.map(p=>[p.id,p])), srv=new Map(d.projects.map(p=>[p.id,p])), gone=d.gone||{};
    let changed=false, list=[...local];
    for(const s of d.projects){
      const l=byId.get(s.id);
      if(q.del.includes(s.id)) continue;
      if(!l){list.push(s);changed=true}
      else if(rev(s)>rev(l)){list=list.map(p=>p.id===s.id?s:p);changed=true}
      else if(rev(l)>rev(s)&&!q.push.includes(s.id)) q.push.push(s.id);
    }
    for(const l of local){
      if(srv.has(l.id)) continue;
      if(gone[l.id]&&gone[l.id]>=rev(l)){list=list.filter(p=>p.id!==l.id);changed=true} // dihapus di perangkat lain
      else if(!q.push.includes(l.id)) q.push.push(l.id);
    }
    if(changed) write(list);
    saveQ();
    if(q.push.length||q.del.length) schedule(300); else setState('saved');
    if(changed&&notify) listeners.forEach(f=>f('changed'));
    return changed;
  }
  const flushNow=()=>{if(enabled!==false&&(q.push.length||q.del.length)){clearTimeout(timer);flush(true)}};
  addEventListener('pagehide',flushNow);
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='hidden') flushNow();
    else if(enabled&&!q.push.length&&!q.del.length&&document.body.dataset.view!=='editor') pull().catch(()=>{});
  });
  addEventListener('online',()=>{if(q.push.length||q.del.length)flush()});
  return {get KEY(){return KEY},use,all,raw,sysGet,sysSet,add,update,migrate,remove,get:id=>all().find(p=>p.id===id),
    sync:()=>pull(false).catch(()=>setState('offline')), onChange:f=>listeners.push(f), get state(){return state}, flush};
})();

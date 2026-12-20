// Daftar proyek, disimpan di browser (localStorage)
window.Store=(function(){
  const BASE='zodiaktalk-projects-v2';
  let KEY=BASE;
  // Daftar proyek dipisah per akun. Data versi tanpa login pindah ke akun pertama yang masuk.
  function use(user){
    KEY=BASE+':'+user;
    try{
      const old=localStorage.getItem(BASE);
      if(old!==null&&localStorage.getItem(KEY)===null){localStorage.setItem(KEY,old);localStorage.removeItem(BASE)}
    }catch{}
  }
  const valid=p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&p.data;
  function all(){
    let raw=null;
    try{raw=localStorage.getItem(KEY); if(!raw) return []; return JSON.parse(raw).filter(valid)}
    catch{ // data rusak: amankan salinannya sebelum tertimpa
      try{if(raw)localStorage.setItem(KEY+'-rusak',raw)}catch{}
      return [];
    }
  }
  const write=list=>{try{localStorage.setItem(KEY,JSON.stringify(list));return true}catch{return false}};
  const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null;
  function add(name,data,extra={}){
    const now=Date.now();
    const p={id:now.toString(36)+Math.random().toString(36).slice(2,8),name,created:now,updated:now,
      uploaded:day(extra.uploaded),link:typeof extra.link==='string'?extra.link:'',ups:extra.ups&&typeof extra.ups==='object'?extra.ups:undefined,data:JSON.parse(JSON.stringify(data))};
    return write([...all(),p])?p:null;
  }
  function update(id,patch,touch=true){
    const list=all(), p=list.find(p=>p.id===id); if(!p) return false;
    Object.assign(p,patch,touch?{updated:Date.now()}:{}); return write(list);
  }
  function migrate(oldKey,clean){
    try{
      const old=localStorage.getItem(oldKey);
      if(old&&localStorage.getItem(KEY)===null&&add('Proyek sebelumnya',clean(JSON.parse(old)))) localStorage.removeItem(oldKey);
    }catch{}
  }
  return {get KEY(){return KEY},use,all,add,update,migrate,get:id=>all().find(p=>p.id===id),remove:id=>write(all().filter(p=>p.id!==id))};
})();

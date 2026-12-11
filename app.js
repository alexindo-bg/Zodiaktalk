(function(){
const $=s=>document.querySelector(s);
const KEY='zodiaktalk-v1', W=1080, H=1350;
const IDS=SIGNS.map(s=>s[0]);
const defaults=()=>({
  tag:'Talk about Zodiak', title:'KENDALA ZODIAK\nDALAM\nPERCINTAAN', header:'', year:'2026', pink:'#ff4d8d',
  signs:Object.fromEntries(SIGNS.map(([id,name,text])=>[id,{name,text,size:0}]))
});
// Gabungkan data tersimpan dengan bawaan; hanya terima bentuk yang valid
function clean(d){
  const s=defaults(); if(!d||typeof d!=='object') return s;
  for(const k of ['tag','title','header','year','pink']) if(typeof d[k]==='string') s[k]=d[k];
  for(const id of IDS){const x=d.signs?.[id]; if(!x) continue;
    if(typeof x.name==='string') s.signs[id].name=x.name;
    if(typeof x.text==='string') s.signs[id].text=x.text;
    if(Number.isFinite(x.size)) s.signs[id].size=x.size;}
  return s;
}
let state=defaults(), current=null; // current = proyek yang sedang dibuka
let page=0, backup=null, img={}, overflow={};
const cv=$('#cv'), ctx=cv.getContext('2d');
const pages=['cover',...IDS,'closing'];
const status=m=>$('#status').textContent=m;
let saved='';
function persist(){
  if(!current) return;
  const json=JSON.stringify(state); if(json===saved) return;
  if(Store.update(current,{data:JSON.parse(json)})) saved=json;
  else status('Gagal menyimpan: penyimpanan browser penuh atau diblokir. Unduh cadangan proyek.');
}

const load=n=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>{img[n]=i;ok()};i.onerror=()=>no(new Error('Gagal memuat '+n));i.src=`assets/${n}.png`});
const HEAD='"League Spartan", Poppins, sans-serif', COVER='Outfit, "League Spartan", Poppins, sans-serif';

const titleCase=s=>s.replace(/\s+/g,' ').trim().toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());
const headerText=()=>state.header.trim()||titleCase(state.title);

function fit(c,text,weight,size,family,max){
  do{c.font=`${weight} ${size}px ${family}`}while(c.measureText(text).width>max&&--size>10);
  return size;
}
function star(c,x,y,r){c.beginPath();c.moveTo(x,y-r);for(const [px,py,qx,qy] of [[r*.28,-r*.28,r,0],[r*.28,r*.28,0,r],[-r*.28,r*.28,-r,0],[-r*.28,-r*.28,0,-r]])c.quadraticCurveTo(x+px,y+py,x+qx,y+qy);c.fill()}

// Teks rata kanan-kiri; bagian di antara **...** diberi warna sorotan
function layout(c,text,width){
  const lines=[]; let hi=false;
  for(const para of text.split('\n')){
    let line=[],w=0; const space=c.measureText(' ').width;
    const words=[];
    for(const raw of para.split(/\s+/).filter(Boolean)){
      const parts=[]; raw.split('**').forEach((p,i)=>{if(i)hi=!hi;if(p)parts.push({t:p,hi})});
      if(!parts.length) continue;
      const ww=parts.reduce((a,p)=>a+c.measureText(p.t).width,0);
      if(ww<=width){words.push({parts,w:ww});continue}
      let t='',h=parts[0].hi; // kata terlalu panjang dipotong
      for(const ch of parts.map(p=>p.t).join('')){if(t&&c.measureText(t+ch).width>width){words.push({parts:[{t,hi:h}],w:c.measureText(t).width});t=''}t+=ch}
      words.push({parts:[{t,hi:h}],w:c.measureText(t).width});
    }
    for(const word of words){
      if(line.length&&w+space+word.w>width){lines.push({words:line,last:false});line=[];w=0}
      w+=(line.length?space:0)+word.w; line.push(word);
    }
    lines.push({words:line,last:true});
  }
  return lines;
}
function body(c,id){
  const s=state.signs[id], x=106, y=450, width=884, bottom=1180;
  let size=s.size||37, lines, lh;
  for(;;){
    c.font=`400 ${size}px Poppins, sans-serif`; c.letterSpacing=(size*.055).toFixed(2)+'px';
    lines=layout(c,s.text,width); lh=Math.round(size*1.36);
    if(s.size||y+(lines.length-1)*lh<=bottom-8||size<=22) break; size--;
  }
  overflow[id]=y+(lines.length-1)*lh>bottom;
  c.textAlign='left';
  lines.forEach((l,i)=>{
    const total=l.words.reduce((a,w)=>a+w.w,0), n=l.words.length-1;
    const gap=!l.last&&n?(width-total)/n:c.measureText(' ').width;
    let px=x;
    l.words.forEach((w,j)=>{
      w.parts.forEach(p=>{c.fillStyle=p.hi?state.pink:'#000';c.fillText(p.t,px,y+i*lh);px+=c.measureText(p.t).width});
      if(j<n) px+=gap;
    });
  });
  c.letterSpacing='0px';
}
function draw(c,index){
  const p=pages[index];
  c.save(); c.letterSpacing='0px'; c.textBaseline='alphabetic';
  c.fillStyle='#fff'; c.fillRect(0,0,W,H);
  if(p==='cover'){
    c.drawImage(img['logo-cover'],100,135);
    if(state.tag==='Talk about Zodiak') c.drawImage(img.script,100,335);
    else{c.fillStyle='#444';const f='"Segoe Script", "Bradley Hand", cursive';fit(c,state.tag,'italic 400',58,f,870);c.fillText(state.tag,110,395)}
    const lines=state.title.split('\n').map(t=>t.trim().toUpperCase()).filter(Boolean);
    let size=96; const widest=()=>Math.max(0,...lines.map((t,i)=>{c.font=`${i?600:800} ${size}px ${COVER}`;return c.measureText(t).width}));
    while(size>20&&(widest()>870||lines.length*size*.93>430))size--;
    const lh=size*.93, y0=740-Math.max(0,lines.length-3)*lh/2; c.fillStyle='#000';
    lines.forEach((t,i)=>{c.font=`${i?600:800} ${size}px ${COVER}`;c.fillText(t,106,y0+i*lh)});
    c.font='italic 300 23px Poppins, sans-serif';
    c.fillText('Connect',109,1207);c.textAlign='center';c.fillText('With',545,1207);c.textAlign='right';c.fillText('Unveils',956,1207);
  }else if(p==='closing'){
    c.drawImage(img.closing,0,0);
    if(state.year!=='2026'){
      c.fillStyle='#fff';c.fillRect(740,985,300,100);
      c.fillStyle='#000';c.textAlign='right';fit(c,'©'+state.year,800,72,HEAD,280);c.fillText('©'+state.year,1005,1058);
    }
  }else{
    const s=state.signs[p];
    c.drawImage(img['wm-'+p],540,930);
    c.fillStyle='#000';star(c,108,155,10);star(c,983,155,10);
    c.fillStyle='#1b1b1b';c.textAlign='center';fit(c,headerText(),800,42,HEAD,800);c.fillText(headerText(),545,165);
    c.fillStyle='#000';c.beginPath();c.roundRect(109,264,440,91,45);c.fill();
    c.fillStyle='#fff';c.textBaseline='middle';fit(c,s.name,800,62,HEAD,380);c.fillText(s.name,329,312);c.textBaseline='alphabetic';
    c.drawImage(img['icon-'+p],895,257);
    body(c,p);
    c.drawImage(img['logo-footer'],95,1215);
    c.fillStyle='#000';c.textAlign='right';c.font=`800 17px ${HEAD}`;c.fillText('Connect with Unveils!',989,1254);
  }
  c.restore();
}

const thumbs=pages.map((p,i)=>{
  const b=document.createElement('button'), t=document.createElement('canvas'); t.width=216;t.height=270;
  b.title=`Halaman ${i+1}`; b.setAttribute('aria-label',b.title); b.append(t); b.onclick=()=>go(i); $('#thumbs').append(b); return {b,t};
});
function thumb(i){const c=thumbs[i].t.getContext('2d');c.setTransform(.2,0,0,.2,0,0);draw(c,i)}
function warn(){const w=$('#overflow');if(w)w.hidden=!overflow[pages[page]]}
function render(all){draw(ctx,page);(all?pages.map((_,i)=>i):[page]).forEach(thumb);warn();persist()}

// ---- Panel isian ----
function field(label,value,onInput,{area,type,rows}={}){
  const l=document.createElement('label'), e=document.createElement(area?'textarea':'input');
  l.textContent=label; if(type)e.type=type; if(rows)e.rows=rows; e.value=value;
  e.oninput=()=>{onInput(e.value);render(true)}; l.append(e); $('#fields').append(l); return e;
}
function note(t,cls='note',id){const p=document.createElement('p');p.className=cls;p.textContent=t;if(id)p.id=id;$('#fields').append(p);return p}
function panel(){
  const p=pages[page]; $('#fields').textContent='';
  $('#pageName').textContent=`Halaman ${page+1} dari ${pages.length}: ${p==='cover'?'Sampul':p==='closing'?'Penutup':state.signs[p].name}`;
  $('#aiOne').disabled=p==='cover'||p==='closing';
  if(p==='cover'){
    field('Judul (baris pertama paling tebal; Enter = baris baru)',state.title,v=>state.title=v,{area:true,rows:3});
    field('Teks tulisan tangan',state.tag,v=>state.tag=v);
    field('Judul di halaman zodiak (kosong = ikut judul sampul)',state.header,v=>state.header=v);
  }else if(p==='closing'){
    field('Tahun',state.year,v=>state.year=v.slice(0,9));
    note('Bagian lain di halaman ini sengaja dikunci.');
  }else{
    const s=state.signs[p];
    field('Judul atas (berlaku untuk semua halaman zodiak)',headerText(),v=>state.header=v);
    field('Nama zodiak',s.name,v=>s.name=v);
    field('Isi teks',s.text,v=>s.text=v,{area:true,rows:11});
    note('Apit kalimat dengan **dua bintang** untuk memberi warna sorotan.');
    field('Warna sorotan',state.pink,v=>state.pink=v,{type:'color'});
    field('Ukuran huruf isi (0 = otomatis)',s.size,v=>s.size=Math.min(60,Math.max(0,+v||0)),{type:'number'});
    note('Teks terlalu panjang untuk halaman ini. Pendekkan teks atau set ukuran huruf ke 0.','note warn','overflow');
  }
}
function go(i){closeInline();page=i;thumbs.forEach((t,j)=>t.b.setAttribute('aria-current',i===j));panel();render()}

// ---- Edit langsung di atas gambar ----
let inline=null;
function closeInline(){if(!inline)return;const e=inline;inline=null;e.remove();panel();render(true)}
function openInline([x,y,w,h],value,set,fs){
  closeInline();
  const e=document.createElement('textarea'), k=cv.clientWidth/W;
  e.className='inline'; e.value=value;
  Object.assign(e.style,{left:x*k+'px',top:y*k+'px',width:w*k+'px',height:Math.max(h*k,40)+'px',fontSize:Math.max(13,fs*k)+'px'});
  e.oninput=()=>{set(e.value);render()};
  e.onkeydown=ev=>{if(ev.key==='Escape')closeInline()};
  e.onblur=closeInline; $('#wrap').append(e); inline=e; e.focus();
}
cv.addEventListener('mousedown',ev=>ev.preventDefault());
cv.addEventListener('click',ev=>{
  closeInline();
  const r=cv.getBoundingClientRect(), x=(ev.clientX-r.left)*W/r.width, y=(ev.clientY-r.top)*H/r.height, p=pages[page];
  const hit=([a,b,w,h])=>x>=a&&x<=a+w&&y>=b&&y<=b+h;
  let zones;
  if(p==='cover') zones=[[[90,640,900,320],()=>state.title,v=>state.title=v,50],[[90,320,900,110],()=>state.tag,v=>state.tag=v,44]];
  else if(p==='closing') zones=[[[740,985,300,100],()=>state.year,v=>state.year=v.replace(/\n/g,'').slice(0,9),60]];
  else{const s=state.signs[p];zones=[
    [[130,115,830,75],headerText,v=>state.header=v,38],
    [[109,264,440,91],()=>s.name,v=>s.name=v.replace(/\n/g,''),48],
    [[90,400,915,800],()=>s.text,v=>s.text=v,34]];}
  const z=zones.find(z=>hit(z[0])); if(z) openInline(z[0],z[1](),z[2],z[3]);
});
addEventListener('resize',closeInline);

// ---- Isi massal ----
function snapshot(){backup=JSON.stringify(state);$('#undo').disabled=false}
$('#undo').onclick=()=>{state=clean(JSON.parse(backup));backup=null;$('#undo').disabled=true;panel();render(true);status('Isi sebelumnya dikembalikan.')};
$('#reset').onclick=()=>{if(!confirm('Kembalikan semua halaman ke isi awal?'))return;snapshot();state=defaults();panel();render(true)};

async function generate(ids){
  const topic=($('#aiTopic').value.trim()||state.title.replace(/\s+/g,' ')).trim();
  const owner=current;
  const btns=[$('#aiAll'),$('#aiOne')]; btns.forEach(b=>b.disabled=true); status('AI sedang menulis…');
  try{
    const res=await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({topic,tone:$('#aiTone').value,words:+$('#aiWords').value,signs:ids})});
    if(res.status===401) return toLogin();
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data?.items) throw new Error(data?.error||`Server AI tidak tersedia (kode ${res.status}). Pastikan sudah di-deploy ke Vercel.`);
    if(current!==owner) return;
    snapshot(); let n=0;
    for(const id of ids) if(typeof data.items[id]==='string'&&data.items[id].trim()){state.signs[id].text=data.items[id].trim();state.signs[id].size=0;n++}
    // tema baru dari kolom AI ikut menjadi judul
    const typed=$('#aiTopic').value.trim(); if(typed&&ids.length===IDS.length){state.title=typed;state.header=''}
    panel();render(true);status(`${n} dari ${ids.length} teks terisi. Periksa dulu sebelum diunggah.`);
  }catch(e){if(current===owner)status(e.message)}
  finally{btns.forEach(b=>b.disabled=false);const p=pages[page];$('#aiOne').disabled=p==='cover'||p==='closing'}
}
$('#aiAll').onclick=()=>generate(IDS);
$('#aiOne').onclick=()=>generate([pages[page]]);

const ALIAS={sagitarius:'sagittarius',kaprikornus:'capricorn',capricornus:'capricorn',akuarius:'aquarius',skorpio:'scorpio',kanser:'cancer'};
$('#xl').onchange=async ev=>{
  const f=ev.target.files[0]; if(!f)return;
  const owner=current;
  try{
    const rows=await readTable(f); if(current!==owner){ev.target.value='';return}
    const next=clean(JSON.parse(JSON.stringify(state))); let n=0, other=0, newTitle=false, newHeader=false;
    for(const r of rows){
      const k=String(r[0]??'').trim().toLowerCase(), v=String(r[1]??'').replace(/\r/g,'').trim(); if(!v)continue;
      const id=ALIAS[k]||k;
      if(IDS.includes(id)){next.signs[id].text=v;next.signs[id].size=0;n++}
      else if(k==='judul'){next.title=v;newTitle=true;other++}
      else if(k==='judul halaman'){next.header=v;newHeader=true;other++}
      else if(k==='tulisan tangan'){next.tag=v;other++}
      else if(k==='tahun'){next.year=v.slice(0,9);other++}
    }
    if(!n&&!other) throw new Error('Tidak ada baris yang cocok. Kolom A = nama zodiak, kolom B = teks.');
    if(newTitle&&!newHeader) next.header='';
    snapshot();state=next;panel();render(true);status(`Excel dimuat: ${n} zodiak, ${other} isian lain.`);
  }catch(e){status('Gagal membaca file: '+e.message)}
  ev.target.value='';
};

// ---- Unduh & proyek ----
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
const png=i=>new Promise((ok,no)=>{const c=document.createElement('canvas');c.width=W;c.height=H;draw(c.getContext('2d'),i);c.toBlob(b=>b?ok(b):no(new Error('Gagal membuat PNG')),'image/png')});
const fname=i=>`${String(i+1).padStart(2,'0')}-${pages[i]}.png`;
$('#dlOne').onclick=async()=>{try{closeInline();download(await png(page),fname(page))}catch(e){status(e.message)}};
$('#dlAll').onclick=async()=>{
  try{closeInline();status('Menyiapkan ZIP…');const zip=new JSZip();
    for(let i=0;i<pages.length;i++)zip.file(fname(i),await png(i));
    download(await zip.generateAsync({type:'blob'}),'zodiaktalk.zip');
    const long=IDS.filter(id=>overflow[id]);
    status(long.length?'ZIP diunduh. Teks kepanjangan di: '+long.join(', '):'ZIP berisi 14 halaman sudah diunduh.');
  }catch(e){status(e.message)}
};
$('#save').onclick=()=>download(new Blob([JSON.stringify(state,null,1)],{type:'application/json'}),(Store.get(current)?.name.replace(/[^\w-]+/g,'-')||'proyek')+'.json');
$('#open').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;
  const owner=current;
  try{const d=JSON.parse(await f.text());if(current!==owner){ev.target.value='';return}if(!d.signs)throw 0;snapshot();state=clean(d);panel();render(true);status('Cadangan dimuat ke proyek ini.')}catch{status('File proyek tidak valid.')}ev.target.value=''};

// ---- Akun ----
const toLogin=()=>location.replace('/login.html');
async function checkSession(){
  const r=await fetch('/api/me',{cache:'no-store'});
  if(r.status===401){toLogin();return null}
  if(!r.ok) throw new Error('Server login tidak tersedia (kode '+r.status+').');
  return await r.json(); // { user, admin }
}
let me=null;
async function recheck(){
  if(!me||document.visibilityState!=='visible') return;
  try{const d=await checkSession(); if(d&&d.user!==me) location.reload()}catch{}
}
document.addEventListener('visibilitychange',recheck);
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
document.querySelectorAll('.logout').forEach(b=>b.onclick=async()=>{
  closeInline();
  try{const r=await fetch('/api/logout',{method:'POST'});if(!r.ok)throw 0;toLogin()}
  catch{alert('Gagal keluar. Periksa koneksi lalu coba lagi.')}
});

// ---- Dashboard & navigasi ----
let filter='all';
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const tanggal=v=>new Date(v).toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'});
const el=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const open_=id=>location.hash='#/p/'+id;

function coverThumb(data){
  const t=el('canvas',{width:324,height:405}), c=t.getContext('2d'), keep=state;
  state=clean(data); c.setTransform(.3,0,0,.3,0,0); draw(c,0); state=keep; return t;
}
function uploadBadge(p){return el('span',{className:'badge '+(p.uploaded?'done':'draft'),textContent:p.uploaded?'✓ Sudah diupload · '+tanggal(p.uploaded):'● Belum diupload'})}

function askUpload(id){
  const p=Store.get(id); if(!p) return;
  $('#upName').textContent=p.name; $('#upDate').value=p.uploaded||today(); $('#upLink').value=p.link;
  $('#upUndo').hidden=!p.uploaded; $('#upDialog').dataset.id=id; $('#upDialog').showModal();
}
function refresh(){current?editorHeader():dashboard()}
function saveUpload(patch){
  if(!Store.update($('#upDialog').dataset.id,patch,false)) alert('Status gagal disimpan di browser ini.');
  $('#upDialog').close(); refresh();
}
$('#upForm').onsubmit=e=>{e.preventDefault();saveUpload({uploaded:$('#upDate').value||today(),link:$('#upLink').value.trim()})};
$('#upUndo').onclick=()=>saveUpload({uploaded:null,link:''});

function card(p){
  const btn=(text,fn,cls='')=>el('button',{type:'button',textContent:text,onclick:fn,className:cls});
  const preview=btn('',()=>open_(p.id),'preview'); preview.setAttribute('aria-label','Buka '+p.name); preview.append(coverThumb(p.data));
  const info=el('div',{className:'info'},uploadBadge(p),el('h3',{textContent:p.name}),el('small',{textContent:'Diubah '+tanggal(p.updated)}));
  if(/^https?:\/\//i.test(p.link)) info.append(el('a',{href:p.link,target:'_blank',rel:'noopener noreferrer',textContent:'Lihat postingan ↗'}));
  info.append(
    el('div',{className:'row'},btn('Buka',()=>open_(p.id),'primary'),btn(p.uploaded?'Ubah status upload':'Tandai sudah diupload',()=>askUpload(p.id))),
    el('div',{className:'row minor'},
      btn('Ganti nama',()=>{const n=prompt('Nama proyek',p.name)?.trim();if(n){Store.update(p.id,{name:n.slice(0,80)});dashboard()}}),
      btn('Duplikat',()=>{if(!Store.add((p.name+' (salinan)').slice(0,80),p.data))alert('Gagal menyimpan salinan.');dashboard()}),
      btn('Hapus',()=>{if(confirm(`Hapus proyek "${p.name}"? Tindakan ini tidak bisa dibatalkan.`)){Store.remove(p.id);dashboard()}},'danger')));
  return el('article',{className:'card'},preview,info);
}
function dashboard(){
  const all=Store.all().sort((a,b)=>b.updated-a.updated), done=all.filter(p=>p.uploaded).length;
  $('#nAll').textContent=all.length; $('#nDraft').textContent=all.length-done; $('#nDone').textContent=done;
  document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter));
  const last=all[0]; $('#resume').hidden=!last;
  if(last){$('#resume').textContent='Lanjutkan: '+last.name;$('#resume').onclick=()=>open_(last.id)}
  const q=$('#search').value.trim().toLowerCase();
  const list=all.filter(p=>(filter==='all'||(filter==='done')===!!p.uploaded)&&(p.name+' '+(p.data?.title||'')).toLowerCase().includes(q));
  $('#list').replaceChildren(...list.map(card));
  $('#empty').hidden=!!list.length;
  $('#empty').textContent=all.length?'Tidak ada proyek yang cocok.':'Belum ada proyek. Klik "Buat proyek baru" untuk memulai.';
}
$('#search').oninput=dashboard;
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;dashboard()});

$('#new').onclick=()=>{$('#newForm').reset();$('#newDialog').showModal()};
$('#newForm').onsubmit=e=>{
  e.preventDefault();
  const name=$('#newName').value.trim(); if(!name) return $('#newName').focus();
  const data=defaults(), title=$('#newTitle').value.trim();
  if(title) data.title=title.toUpperCase();
  if($('#newStart').value==='blank') for(const id of IDS) data.signs[id].text='';
  const p=Store.add(name,data);
  if(!p) return alert('Proyek gagal disimpan. Penyimpanan browser penuh atau diblokir.');
  $('#newDialog').close(); open_(p.id);
};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());

$('#backup').onclick=()=>download(new Blob([JSON.stringify({projects:Store.all()},null,1)],{type:'application/json'}),`cadangan-zodiaktalk-${today()}.json`);
$('#restore').onchange=async ev=>{
  const f=ev.target.files[0]; if(!f) return;
  try{
    const d=JSON.parse(await f.text());
    const items=Array.isArray(d.projects)?d.projects:d.signs?[{name:f.name.replace(/\.json$/i,''),data:d}]:[];
    let n=0;
    for(const p of items) if(p?.data?.signs&&Store.add(String(p.name||'Proyek').slice(0,80),clean(p.data),{uploaded:p.uploaded,link:p.link})) n++;
    alert(n?`${n} proyek ditambahkan.`:'Tidak ada proyek yang bisa dipulihkan.');
  }catch{alert('File cadangan tidak valid.')}
  ev.target.value=''; dashboard();
};

function editorHeader(){
  const p=Store.get(current); if(!p) return;
  $('#projName').value=p.name;
  $('#upBtn').textContent=p.uploaded?'✓ Sudah diupload':'Tandai sudah diupload';
  $('#upBtn').classList.toggle('done',!!p.uploaded);
}
$('#upBtn').onclick=()=>{closeInline();askUpload(current)};
$('#projName').onchange=e=>{const n=e.target.value.trim();if(n)Store.update(current,{name:n.slice(0,80)});editorHeader()};

function route(){
  closeInline();
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  const id=location.hash.match(/^#\/p\/([\w-]+)$/)?.[1], p=id&&Store.get(id);
  if(id&&!p){location.hash='#/';return}
  current=null; backup=null; $('#undo').disabled=true; status('');
  document.body.dataset.view=p?'editor':'home';
  if(p){
    state=clean(p.data); saved=JSON.stringify(state); current=id;
    $('#aiTopic').value=''; editorHeader(); go(0); render(true);
  }else dashboard();
}
addEventListener('hashchange',route);
// Perubahan dari tab lain
addEventListener('storage',e=>{
  if(e.key!==Store.KEY) return;
  if(!current) return dashboard();
  const p=Store.get(current);
  if(!p) {current=null;location.hash='#/';return}
  closeInline(); state=clean(p.data); saved=JSON.stringify(state); editorHeader(); panel(); render(true);
});

const names=['logo-cover','script','logo-footer','closing',...IDS.flatMap(i=>['icon-'+i,'wm-'+i])];
(async()=>{
  let sess; try{sess=await checkSession()}catch(e){$('#boot').textContent=e.message+' Aplikasi harus dijalankan lewat Vercel.';return}
  if(!sess) return;
  me=sess.user; document.querySelectorAll('.adminlink').forEach(a=>a.hidden=!sess.admin);
  Store.use(me); document.querySelectorAll('.who').forEach(s=>s.textContent=me);
  try{await Promise.all(names.map(load))}catch(e){alert(e.message);return}
  const fonts=['800 40px "League Spartan"','800 40px Outfit','600 40px Outfit','400 36px Poppins','300 23px Poppins','italic 300 23px Poppins'];
  const loading=Promise.allSettled(fonts.map(f=>document.fonts.load(f)));
  await Promise.race([loading,new Promise(r=>setTimeout(r,4000))]);
  // Pindahkan pekerjaan dari versi sebelumnya (satu proyek) ke daftar proyek
  Store.migrate(KEY,clean);
  route();
  loading.then(()=>current?render(true):dashboard());
  document.body.dataset.ready='1';
})();
})();

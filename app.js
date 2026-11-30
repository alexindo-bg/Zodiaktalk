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
let state; try{state=clean(JSON.parse(localStorage.getItem(KEY)))}catch{state=defaults()}
let page=0, backup=null, img={}, overflow={};
const cv=$('#cv'), ctx=cv.getContext('2d');
const pages=['cover',...IDS,'closing'];
const status=m=>$('#status').textContent=m;
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}};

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
  const btns=[$('#aiAll'),$('#aiOne')]; btns.forEach(b=>b.disabled=true); status('AI sedang menulis…');
  try{
    const res=await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({topic,tone:$('#aiTone').value,words:+$('#aiWords').value,signs:ids,password:$('#aiPass').value})});
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data?.items) throw new Error(data?.error||`Server AI tidak tersedia (kode ${res.status}). Pastikan sudah di-deploy ke Vercel.`);
    snapshot(); let n=0;
    for(const id of ids) if(typeof data.items[id]==='string'&&data.items[id].trim()){state.signs[id].text=data.items[id].trim();state.signs[id].size=0;n++}
    // tema baru dari kolom AI ikut menjadi judul
    const typed=$('#aiTopic').value.trim(); if(typed&&ids.length===IDS.length){state.title=typed;state.header=''}
    panel();render(true);status(`${n} dari ${ids.length} teks terisi. Periksa dulu sebelum diunggah.`);
  }catch(e){status(e.message)}
  finally{btns.forEach(b=>b.disabled=false);const p=pages[page];$('#aiOne').disabled=p==='cover'||p==='closing'}
}
$('#aiAll').onclick=()=>generate(IDS);
$('#aiOne').onclick=()=>generate([pages[page]]);

const ALIAS={sagitarius:'sagittarius',kaprikornus:'capricorn',capricornus:'capricorn',akuarius:'aquarius',skorpio:'scorpio',kanser:'cancer'};
$('#xl').onchange=async ev=>{
  const f=ev.target.files[0]; if(!f)return;
  try{
    const rows=await readTable(f), next=clean(JSON.parse(JSON.stringify(state))); let n=0, other=0, newTitle=false, newHeader=false;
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
$('#save').onclick=()=>download(new Blob([JSON.stringify(state,null,1)],{type:'application/json'}),'proyek-zodiaktalk.json');
$('#open').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;
  try{const d=JSON.parse(await f.text());if(!d.signs)throw 0;snapshot();state=clean(d);panel();render(true);status('Proyek dibuka.')}catch{status('File proyek tidak valid.')}ev.target.value=''};

const names=['logo-cover','script','logo-footer','closing',...IDS.flatMap(i=>['icon-'+i,'wm-'+i])];
(async()=>{
  try{await Promise.all(names.map(load))}catch(e){status(e.message);return}
  const fonts=['800 40px "League Spartan"','800 40px Outfit','600 40px Outfit','400 36px Poppins','300 23px Poppins','italic 300 23px Poppins'];
  const loading=Promise.allSettled(fonts.map(f=>document.fonts.load(f)));
  await Promise.race([loading,new Promise(r=>setTimeout(r,4000))]);
  go(0);render(true);
  document.fonts.ready.then(()=>render(true)); loading.then(()=>render(true));
  document.body.dataset.ready='1';
})();
})();

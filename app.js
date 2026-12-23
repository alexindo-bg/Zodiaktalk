(function(){
const $=s=>document.querySelector(s);
// ---- Batas kuota AI: bila Gemini menolak karena kuota, tombol AI dikunci sementara dengan hitung mundur ----
const AI_BTNS=['#aiAll','#aiOne','#capAI','#ttGo','#thAI'];
let aiUntil=0, aiTimer=null;
function aiLock(){
  const left=Math.ceil((aiUntil-Date.now())/1000);
  AI_BTNS.forEach(sel=>{const b=document.querySelector(sel); if(!b) return;
    if(b.dataset.label===undefined) b.dataset.label=b.textContent;
    if(left>0){b.disabled=true;b.textContent=`Tunggu ${left} dtk`}
    else{b.textContent=b.dataset.label;delete b.dataset.label;b.disabled=false}});
  if(left<=0){clearInterval(aiTimer);aiTimer=null}
}
function aiCooldown(sec){aiUntil=Date.now()+sec*1000; if(!aiTimer) aiTimer=setInterval(aiLock,500); setTimeout(aiLock,0)}
const _fetch=window.fetch.bind(window);
window.fetch=async(...a)=>{
  const r=await _fetch(...a);
  if(r.status===429&&String(a[0]).includes('/api/generate')){
    r.clone().json().then(d=>{if(d?.quota&&!d.daily) aiCooldown(d.retryAfter||60)}).catch(()=>{});
  }
  return r;
};
const KEY='zodiaktalk-v1';
const IDS=SIGNS.map(s=>s[0]);
const DIMS={instagram:[1080,1350],tiktok:[1080,1080]};
const dimsOf=st=>DIMS[st.format]||DIMS.instagram;
const fmtName=f=>f==='tiktok'?'TikTok 1:1':'Instagram 4:5';

function defaults(format='instagram'){
  const tt=format==='tiktok';
  return {
    format:tt?'tiktok':'instagram', footer:true, tag:'Talk about Zodiak', part:'Part 1',
    title:tt?'CARA SETIAP ZODIAK\nMENUNJUKKAN\nPERHATIAN':'KENDALA ZODIAK\nDALAM\nPERCINTAAN',
    header:'', year:'2026', pink:'#ff4d8d', tail:'', bodyAlign:'middle', bodyDy:0, titleDy:0, cap:{ig:'',tt:'',mode:'global',signs:{}},
    signs:Object.fromEntries(SIGNS.map(([id,name,text])=>[id,{name,text:tt?TT_SAMPLE[id]:text,size:0}])),
    alt:Object.fromEntries(SIGNS.map(([id,,text])=>[id,tt?text:TT_SAMPLE[id]]))
  };
}
// Gabungkan data tersimpan dengan bawaan; hanya terima bentuk yang valid
function clean(d){
  const s=defaults(d&&d.format==='tiktok'?'tiktok':'instagram'); if(!d||typeof d!=='object') return s;
  for(const k of ['tag','part','title','header','year','tail']) if(typeof d[k]==='string') s[k]=d[k];
  if(typeof d.pink==='string'&&/^#[0-9a-f]{6}$/i.test(d.pink)) s.pink=d.pink;
  if(typeof d.footer==='boolean') s.footer=d.footer;
  if(d.cap&&typeof d.cap==='object'){
    if(typeof d.cap.ig==='string') s.cap.ig=d.cap.ig.slice(0,2200);
    if(typeof d.cap.tt==='string') s.cap.tt=d.cap.tt.slice(0,4000);
    if(d.cap.mode==='sign') s.cap.mode='sign';
    for(const id of IDS) if(typeof d.cap.signs?.[id]==='string') s.cap.signs[id]=d.cap.signs[id].slice(0,2200);
  }
  if(d.bodyAlign==='top'||d.bodyAlign==='middle') s.bodyAlign=d.bodyAlign;
  for(const k of ['bodyDy','titleDy']) if(Number.isFinite(d[k])) s[k]=Math.max(-300,Math.min(300,Math.round(d[k])));
  for(const id of IDS) if(typeof d.alt?.[id]==='string') s.alt[id]=d.alt[id];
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
const TTCOVER='"Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif';
const SCRIPT='"Segoe Script", "Bradley Hand", "Snell Roundhand", cursive';

const titleCase=Threads.titleCase;
const headerText=(st=state)=>st.header.trim()||titleCase(st.title);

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
// cfg: x,y (garis dasar baris pertama), w, bottom, start (ukuran awal), lh (rasio tinggi baris)
function body(c,id,st,cfg){
  const s=st.signs[id], {x,y,w:width,bottom,start,lh:ratio}=cfg;
  let size=s.size||start, lines, lh;
  for(;;){
    c.font=`400 ${size}px Poppins, sans-serif`; c.letterSpacing=(size*.055).toFixed(2)+'px';
    lines=layout(c,s.text,width); lh=Math.round(size*ratio);
    if(s.size||y+(lines.length-1)*lh<=bottom-8||size<=22) break; size--;
  }
  if(st===state) overflow[id]=y+(lines.length-1)*lh>bottom;
  c.textAlign='left';
  let y0=y;
  if(st.bodyAlign==='middle'){ // pusatkan blok teks secara vertikal di area antara label zodiak dan footer
    const blockH=(lines.length-1)*lh+size, area=bottom-cfg.top;
    if(blockH<area) y0=cfg.top+(area-blockH)/2+size*.78;
  }
  y0+=st.bodyDy||0;
  lines.forEach((l,i)=>{
    const total=l.words.reduce((a,w)=>a+w.w,0), n=l.words.length-1;
    const gap=!l.last&&n?(width-total)/n:c.measureText(' ').width;
    let px=x;
    l.words.forEach((w,j)=>{
      w.parts.forEach(p=>{c.fillStyle=p.hi?st.pink:'#000';c.fillText(p.t,px,y0+i*lh);px+=c.measureText(p.t).width});
      if(j<n) px+=gap;
    });
  });
  c.letterSpacing='0px';
}

// ---- Instagram 1080x1350 ----
function coverIG(c,st){
  c.drawImage(img['logo-cover'],100,135);
  if(st.tag==='Talk about Zodiak') c.drawImage(img.script,100,335);
  else{c.fillStyle='#444';fit(c,st.tag,'italic 400',58,SCRIPT,870);c.fillText(st.tag,110,395)}
  const lines=st.title.split('\n').map(t=>t.trim().toUpperCase()).filter(Boolean);
  let size=96; const widest=()=>Math.max(0,...lines.map((t,i)=>{c.font=`${i?600:800} ${size}px ${COVER}`;return c.measureText(t).width}));
  while(size>20&&(widest()>870||lines.length*size*.93>430))size--;
  const lh=size*.93, y0=740-Math.max(0,lines.length-3)*lh/2+(st.titleDy||0); c.fillStyle='#000';
  lines.forEach((t,i)=>{c.font=`${i?600:800} ${size}px ${COVER}`;c.fillText(t,106,y0+i*lh)});
  if(st.footer){
    c.font='italic 300 23px Poppins, sans-serif';
    c.fillText('Connect',109,1207);c.textAlign='center';c.fillText('With',545,1207);c.textAlign='right';c.fillText('Unveils',956,1207);
  }
}
function closingIG(c,st){
  c.drawImage(img.closing,0,0);
  if(st.year!=='2026'){
    c.fillStyle='#fff';c.fillRect(740,985,300,100);
    c.fillStyle='#000';c.textAlign='right';fit(c,'©'+st.year,800,72,HEAD,280);c.fillText('©'+st.year,1005,1058);
  }
}
function signIG(c,id,st){
  const s=st.signs[id];
  c.drawImage(img['wm-'+id],540,930);
  c.fillStyle='#000';star(c,108,155,10);star(c,983,155,10);
  const t=headerText(st);
  c.fillStyle='#1b1b1b';c.textAlign='center';fit(c,t,800,42,HEAD,800);c.fillText(t,545,165);
  c.fillStyle='#000';c.beginPath();c.roundRect(109,264,440,91,45);c.fill();
  c.fillStyle='#fff';c.textBaseline='middle';fit(c,s.name,800,62,HEAD,380);c.fillText(s.name,329,312);c.textBaseline='alphabetic';
  c.drawImage(img['icon-'+id],895,257);
  body(c,id,st,{x:106,y:450,top:395,w:884,bottom:st.footer?1190:1290,start:37,lh:1.36});
  if(st.footer){
    c.drawImage(img['logo-footer'],95,1215);
    c.fillStyle='#000';c.textAlign='right';c.font=`800 17px ${HEAD}`;c.fillText('Connect with Unveils!',989,1254);
  }
}

// ---- TikTok 1080x1080 (koordinat diukur dari contoh) ----
function coverTT(c,st){
  c.drawImage(img['tt-logo-cover'],170,85);
  if(st.tag==='Talk about Zodiak') c.drawImage(img['tt-script'],168,308);
  else{c.fillStyle='#444';c.textAlign='left';fit(c,st.tag,'italic 400',54,SCRIPT,560);c.fillText(st.tag,177,372)}
  const part=(st.part||'').trim();
  if(part==='Part 1') c.drawImage(img['tt-part'],790,320);
  else if(part){c.fillStyle='#444';c.textAlign='right';fit(c,part,'italic 400',54,SCRIPT,240);c.fillText(part,913,372)}
  const lines=st.title.split('\n').map(t=>t.trim().toUpperCase()).filter(Boolean);
  let size=91; const widest=()=>Math.max(0,...lines.map(t=>{c.font=`700 ${size}px ${TTCOVER}`;c.letterSpacing=(-.022*size).toFixed(2)+'px';return c.measureText(t).width}));
  while(size>20&&(widest()>740||lines.length*size*.94>400))size--;
  c.font=`700 ${size}px ${TTCOVER}`;c.letterSpacing=(-.022*size).toFixed(2)+'px';
  const lh=size*.94, y0=693-(lines.length-1)*lh/2+(size-91)*.1+(st.titleDy||0); c.fillStyle='#000';c.textAlign='left';
  lines.forEach((t,i)=>c.fillText(t,182,y0+i*lh));
  c.letterSpacing='0px';
  if(st.footer){
    c.fillStyle='#000';c.font='italic 300 23px Poppins, sans-serif';
    c.textAlign='left';c.fillText('Connect',183,967);c.textAlign='center';c.fillText('With',586.5,967);c.textAlign='right';c.fillText('Unveils',917,967);
  }
}
function signTT(c,id,st){
  const s=st.signs[id];
  c.fillStyle='#000';star(c,110,128,9);star(c,1002,128,9);
  const t=headerText(st);
  c.fillStyle='#1b1b1b';c.textAlign='center';fit(c,t,800,32,HEAD,800);c.fillText(t,556.5,138);
  c.fillStyle='#000';c.beginPath();c.roundRect(100,276,475,96,48);c.fill();
  c.fillStyle='#fff';c.textBaseline='middle';fit(c,s.name,800,65,HEAD,420);c.fillText(s.name,337.5,326);c.textBaseline='alphabetic';
  const ic=img['icon-'+id], k=97/90; c.drawImage(ic,845-5*k,276-6*k,ic.width*k,ic.height*k);
  body(c,id,st,{x:101,y:470,top:410,w:839,bottom:st.footer?960:1040,start:48,lh:1.39});
  if(st.footer){
    c.drawImage(img['tt-logo-footer'],95,975);
    c.fillStyle='#000';c.textAlign='right';c.font=`800 17px ${HEAD}`;c.fillText('Connect with Unveils!',946,1007);
  }
}

function draw(c,index,st=state){
  const p=pages[index], [W,H]=dimsOf(st), tt=st.format==='tiktok';
  c.save(); c.letterSpacing='0px'; c.textBaseline='alphabetic';
  c.fillStyle='#fff'; c.fillRect(0,0,W,H);
  if(p==='cover') (tt?coverTT:coverIG)(c,st);
  else if(p==='closing'){ if(tt) c.drawImage(img['tt-closing'],0,0); else closingIG(c,st); }
  else (tt?signTT:signIG)(c,p,st);
  c.restore();
}

const thumbs=pages.map((p,i)=>{
  const b=document.createElement('button'), t=document.createElement('canvas'); t.width=216;t.height=270;
  b.title=`Halaman ${i+1}`; b.setAttribute('aria-label',b.title); b.append(t); b.onclick=()=>go(i); $('#thumbs').append(b); return {b,t};
});
function applyFormat(){
  const [w,h]=dimsOf(state);
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  thumbs.forEach(t=>{const th=Math.round(216*h/w);if(t.t.height!==th||t.t.width!==216){t.t.width=216;t.t.height=th}});
  document.querySelectorAll('#fmtBtns [data-fmt]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.fmt===state.format));
  $('#wm').checked=state.footer; $('#bodyAlign').value=state.bodyAlign; $('#bodyDy').value=state.bodyDy; $('#titleDy').value=state.titleDy;
  $('#bodyDyV').textContent=state.bodyDy; $('#titleDyV').textContent=state.titleDy;
}
function thumb(i){const c=thumbs[i].t.getContext('2d');c.setTransform(.2,0,0,.2,0,0);draw(c,i)}
function warn(){const w=$('#overflow');if(w)w.hidden=!overflow[pages[page]]}
function render(all){
  const [w,h]=dimsOf(state); if(cv.width!==w||cv.height!==h) applyFormat();
  draw(ctx,page);(all?pages.map((_,i)=>i):[page]).forEach(thumb);warn();persist();
}

// ---- Panel isian ----
function field(label,value,onInput,{area,type,rows}={}){
  const l=document.createElement('label'), e=document.createElement(area?'textarea':'input');
  l.textContent=label; if(type)e.type=type; if(rows)e.rows=rows; e.value=value;
  e.oninput=()=>{onInput(e.value);render(true)}; l.append(e); $('#fields').append(l); return e;
}
function note(t,cls='note',id){const p=document.createElement('p');p.className=cls;p.textContent=t;if(id)p.id=id;$('#fields').append(p);return p}
function panel(){
  const p=pages[page], tt=state.format==='tiktok'; $('#fields').textContent='';
  $('#pageName').textContent=`Halaman ${page+1} dari ${pages.length}: ${p==='cover'?'Sampul':p==='closing'?'Penutup':state.signs[p].name}`;
  $('#aiOne').disabled=p==='cover'||p==='closing';
  if(p==='cover'){
    field('Judul (Enter = baris baru)',state.title,v=>state.title=v,{area:true,rows:3});
    field('Teks tulisan tangan',state.tag,v=>state.tag=v);
    if(tt) field('Teks "Part" (tulisan tangan di kanan)',state.part,v=>state.part=v.slice(0,20));
    field('Judul di halaman zodiak (kosong = ikut judul sampul)',state.header,v=>state.header=v);
  }else if(p==='closing'){
    if(tt) note('Halaman penutup TikTok tetap dan tidak bisa diubah.');
    else{field('Tahun',state.year,v=>state.year=v.slice(0,9));note('Bagian lain di halaman ini sengaja dikunci.')}
  }else{
    const s=state.signs[p];
    field('Judul atas (berlaku untuk semua halaman zodiak)',headerText(),v=>state.header=v);
    field('Nama zodiak',s.name,v=>s.name=v);
    field('Isi teks',s.text,v=>s.text=v,{area:true,rows:tt?5:11});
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
  const e=document.createElement('textarea'), k=cv.clientWidth/cv.width;
  e.className='inline'; e.value=value;
  Object.assign(e.style,{left:x*k+'px',top:y*k+'px',width:w*k+'px',height:Math.max(h*k,40)+'px',fontSize:Math.max(13,fs*k)+'px'});
  e.oninput=()=>{set(e.value);render()};
  e.onkeydown=ev=>{if(ev.key==='Escape')closeInline()};
  e.onblur=closeInline; $('#wrap').append(e); inline=e; e.focus();
}
cv.addEventListener('mousedown',ev=>ev.preventDefault());
cv.addEventListener('click',ev=>{
  closeInline();
  const r=cv.getBoundingClientRect(), x=(ev.clientX-r.left)*cv.width/r.width, y=(ev.clientY-r.top)*cv.height/r.height, p=pages[page], tt=state.format==='tiktok';
  const hit=([a,b,w,h])=>x>=a&&x<=a+w&&y>=b&&y<=b+h;
  let zones=[];
  if(p==='cover'){
    zones=tt?[[[170,530,780,270],()=>state.title,v=>state.title=v,50],[[165,300,380,100],()=>state.tag,v=>state.tag=v,44],[[785,315,150,75],()=>state.part,v=>state.part=v.replace(/\n/g,'').slice(0,20),40]]
            :[[[90,640,900,320],()=>state.title,v=>state.title=v,50],[[90,320,900,110],()=>state.tag,v=>state.tag=v,44]];
  }else if(p==='closing'){ if(!tt) zones=[[[740,985,300,100],()=>state.year,v=>state.year=v.replace(/\n/g,'').slice(0,9),60]]; }
  else{const s=state.signs[p];zones=tt?[
    [[140,100,830,55],()=>headerText(),v=>state.header=v,30],
    [[100,276,475,96],()=>s.name,v=>s.name=v.replace(/\n/g,''),48],
    [[95,440,850,520],()=>s.text,v=>s.text=v,34]]:[
    [[130,115,830,75],()=>headerText(),v=>state.header=v,38],
    [[109,264,440,91],()=>s.name,v=>s.name=v.replace(/\n/g,''),48],
    [[90,400,915,800],()=>s.text,v=>s.text=v,34]];}
  const z=zones.find(z=>hit(z[0])); if(z) openInline(z[0],z[1](),z[2],z[3]);
});
addEventListener('resize',closeInline);

// ---- Desain: format & watermark ----
function swapFormat(st){
  st.format=st.format==='tiktok'?'instagram':'tiktok';
  for(const id of IDS){const s=st.signs[id],a=st.alt[id]||'';st.alt[id]=s.text;s.text=a;s.size=0}
  if(st.format==='tiktok'&&!st.part) st.part='Part 1';
}
document.querySelectorAll('#fmtBtns [data-fmt]').forEach(b=>b.onclick=()=>{
  closeInline();
  if(b.dataset.fmt==='threads'){openThreads(current);return}
  if((b.dataset.fmt==='tiktok')!==(state.format==='tiktok')) swapFormat(state);
  aiUi();applyFormat();panel();render(true);
});
$('#bodyAlign').onchange=e=>{state.bodyAlign=e.target.value==='top'?'top':'middle';render(true)};
for(const k of ['bodyDy','titleDy']) $('#'+k).oninput=e=>{state[k]=+e.target.value||0;$('#'+k+'V').textContent=state[k];render(true)};
$('#posReset').onclick=()=>{state.bodyAlign='middle';state.bodyDy=0;state.titleDy=0;applyFormat();render(true)};
$('#wm').onchange=e=>{state.footer=e.target.checked;render(true)};

// ---- Isi massal ----
function snapshot(){backup=JSON.stringify(state);$('#undo').disabled=false}
$('#undo').onclick=()=>{state=clean(JSON.parse(backup));backup=null;$('#undo').disabled=true;applyFormat();panel();render(true);status('Isi sebelumnya dikembalikan.')};
$('#reset').onclick=()=>{if(!confirm('Kembalikan semua halaman ke isi awal?'))return;snapshot();state=defaults(state.format);applyFormat();panel();render(true)};

function aiUi(){
  const f=$('#aiFormat').value, tt=f==='tiktok';
  $('#aiIg').hidden=tt; $('#aiRules').hidden=f==='instagram';
  $('#aiTopic').placeholder=tt?'Contoh: Cara Setiap Zodiak Menunjukkan Perhatian':'Kosongkan = pakai judul proyek';
}
$('#aiFormat').onchange=aiUi;
const gen1=async(format,ids,topic)=>{
  const res=await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({topic,format,tone:$('#aiTone').value,words:+$('#aiWords').value,signs:ids})});
  if(res.status===401){toLogin();return null}
  const data=await res.json().catch(()=>null);
  if(!res.ok||!data?.items) throw new Error(data?.error||`Server AI tidak tersedia (kode ${res.status}). Pastikan sudah di-deploy ke Vercel.`);
  return data;
};
async function generate(ids){
  const topic=($('#aiTopic').value.trim()||headerText()).trim();
  const owner=current, sel=$('#aiFormat').value, both=sel==='both';
  const btns=[$('#aiAll'),$('#aiOne')]; btns.forEach(b=>b.disabled=true); status('AI sedang menulis…');
  try{
    const fmts=both?['instagram','tiktok']:[sel];
    // satu perintah: kedua format ditulis bersamaan
    const out=await Promise.all(fmts.map(f=>gen1(f,ids,topic)));
    if(out.some(o=>!o)) return;
    if(current!==owner) return;
    snapshot(); let n=0; const bad=[];
    fmts.forEach((f,k)=>{
      const data=out[k], active=f===state.format;
      for(const id of ids){const t=data.items[id]; if(typeof t!=='string'||!t.trim()) continue;
        if(active){state.signs[id].text=t.trim();state.signs[id].size=0;n++} else {state.alt[id]=t.trim()}}
      (data.warnings||[]).forEach(w=>bad.push(`${f}/${w.id}`));
    });
    const typed=$('#aiTopic').value.trim(); if(typed&&ids.length===IDS.length){state.title=typed;state.header=''}
    panel();render(true);
    status((both?`Teks Instagram dan TikTok terisi untuk ${ids.length} zodiak.`:`${n} dari ${ids.length} teks terisi.`)+(bad.length?` Periksa ${bad.join(', ')}: belum sepenuhnya sesuai aturan.`:' Periksa dulu sebelum diunggah.'));
  }catch(e){if(current===owner)status(e.message)}
  finally{btns.forEach(b=>b.disabled=false);const p=pages[page];$('#aiOne').disabled=p==='cover'||p==='closing'}
}
$('#aiAll').onclick=()=>generate(IDS);
$('#aiOne').onclick=()=>generate([pages[page]]);

// ---- Excel / CSV ----
const ALIAS={sagitarius:'sagittarius',kaprikornus:'capricorn',capricornus:'capricorn',akuarius:'aquarius',skorpio:'scorpio',kanser:'cancer'};
const YES=/^(ya|y|yes|true|1|on|aktif|pakai|dengan)$/i, NO=/^(tidak|no|n|false|0|off|nonaktif|tanpa)$/i;
// Terapkan baris Excel (kolom A = kunci, kolom B = isi) ke data proyek `next`
function applyRows(next,rows){
  let n=0, other=0, newTitle=false, newHeader=false, name='';
  for(const r of rows){
    const k=String(r[0]??'').trim().toLowerCase(), v=String(r[1]??'').replace(/\r/g,'').trim(); if(!v)continue;
    const id=ALIAS[k]||k;
    if(IDS.includes(id)){next.signs[id].text=v;next.signs[id].size=0;n++}
    else if(k==='judul'){next.title=v;newTitle=true;other++}
    else if(k==='judul halaman'){next.header=v;newHeader=true;other++}
    else if(k==='tulisan tangan'){next.tag=v;other++}
    else if(k==='tahun'){next.year=v.slice(0,9);other++}
    else if(k==='part'){next.part=v.slice(0,20);other++}
    else if(k==='penutup threads'){next.tail=v.slice(0,200);other++}
    else if(k==='format'){if(/tik/i.test(v)!==(next.format==='tiktok'))swapFormat(next);other++}
    else if(k==='watermark'){if(YES.test(v))next.footer=true;else if(NO.test(v))next.footer=false;other++}
    else if(k==='nama proyek'){name=v.slice(0,80);other++}
  }
  if(newTitle&&!newHeader) next.header='';
  return {n,other,name};
}
$('#xl').onchange=async ev=>{
  const f=ev.target.files[0]; if(!f)return;
  const owner=current;
  try{
    const rows=await readTable(f); if(current!==owner){ev.target.value='';return}
    const next=clean(JSON.parse(JSON.stringify(state))), r=applyRows(next,rows);
    if(!r.n&&!r.other) throw new Error('Tidak ada baris yang cocok. Kolom A = nama zodiak, kolom B = teks.');
    snapshot();state=next;applyFormat();panel();render(true);status(`Excel dimuat: ${r.n} zodiak, ${r.other} isian lain.`);
  }catch(e){status('Gagal membaca file: '+e.message)}
  ev.target.value='';
};

// ---- Unduh & proyek ----
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
const png=i=>new Promise((ok,no)=>{const [w,h]=dimsOf(state),c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),i);c.toBlob(b=>b?ok(b):no(new Error('Gagal membuat PNG')),'image/png')});
const fname=i=>`${String(i+1).padStart(2,'0')}-${pages[i]}.png`;
const slugOf=n=>String(n||'zodiaktalk').replace(/[^\w-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,50)||'zodiaktalk';
const slug=()=>slugOf(Store.get(current)?.name);
$('#dlOne').onclick=async()=>{try{closeInline();download(await png(page),fname(page))}catch(e){status(e.message)}};
const pngOf=(st,i)=>new Promise((ok,no)=>{const [w,h]=dimsOf(st),c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),i,st);c.toBlob(b=>b?ok(b):no(new Error('Gagal membuat PNG')),'image/png')});
const asFormat=(st,f)=>{if(st.format===f)return st;const o=clean(JSON.parse(JSON.stringify(st)));swapFormat(o);return o};
function captionFiles(st){
  const c=st.cap, out=[];
  if(c.mode==='sign'){
    const parts=IDS.filter(id=>(c.signs[id]||'').trim()).map(id=>`${st.signs[id].name.toUpperCase()}\n${c.signs[id].trim()}`);
    if(parts.length) out.push({f:'instagram',name:'caption-instagram.txt',text:parts.join('\n\n---\n\n')});
  }else if(c.ig.trim()) out.push({f:'instagram',name:'caption-instagram.txt',text:c.ig.trim()});
  if(c.tt.trim()) out.push({f:'tiktok',name:'caption-tiktok.txt',text:c.tt.trim()});
  return out;
}
// which: instagram | tiktok | both. Dipakai di editor maupun dashboard (tanpa membuka proyek).
async function exportZip(st,name,which,caps=true){
  const fs=which==='both'?['instagram','tiktok']:[which], zip=new JSZip();
  for(const f of fs){const sf=asFormat(st,f), dir=fs.length>1?zip.folder(f):zip;
    for(let i=0;i<pages.length;i++) dir.file(fname(i),await pngOf(sf,i));}
  if(caps) for(const c of captionFiles(st)) if(fs.includes(c.f)) (fs.length>1?zip.folder(c.f):zip).file(c.name,c.text);
  download(await zip.generateAsync({type:'blob'}),`${slugOf(name)}-${which==='both'?'instagram-tiktok':which}.zip`);
}
$('#dlBoth').onclick=async()=>{try{closeInline();status('Menyiapkan ZIP kedua format…');await exportZip(state,Store.get(current)?.name,'both');status('ZIP berisi folder instagram (1080×1350) dan tiktok (1080×1080) sudah diunduh.')}catch(e){status(e.message)}};
$('#dlAll').onclick=async()=>{try{closeInline();status('Menyiapkan ZIP…');await exportZip(state,Store.get(current)?.name,state.format);
  const long=IDS.filter(id=>overflow[id]);status(long.length?'ZIP diunduh. Teks kepanjangan di: '+long.join(', '):'ZIP berisi 14 halaman sudah diunduh.')}catch(e){status(e.message)}};
$('#save').onclick=()=>download(new Blob([JSON.stringify(state,null,1)],{type:'application/json'}),slug()+'.json');
$('#open').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;
  const owner=current;
  try{const d=JSON.parse(await f.text());if(current!==owner){ev.target.value='';return}if(!d.signs)throw 0;snapshot();state=clean(d);applyFormat();panel();render(true);status('Cadangan dimuat ke proyek ini.')}catch{status('File proyek tidak valid.')}ev.target.value=''};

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
const copy=async t=>{try{await navigator.clipboard.writeText(t);return true}catch{prompt('Salin teks ini:',t);return false}};

function coverThumb(data){
  const st=clean(data), [w,h]=dimsOf(st), t=el('canvas',{width:324,height:Math.round(324*h/w)}), c=t.getContext('2d');
  c.setTransform(.3,0,0,.3,0,0); draw(c,0,st); return t;
}
const PLATS=[['instagram','Instagram'],['tiktok','TikTok'],['threads','Threads']];
const isDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v);
// Status upload per platform dan per zodiak: ups[platform] = {date, link, signs:{id:true}}
const MKEYS=['views','likes','comments','shares','saves'];
function cleanMetrics(m){const o={};let any=false;for(const k of MKEYS){const n=Number(m?.[k]);o[k]=Number.isFinite(n)&&n>0?Math.round(n):0;if(o[k])any=true}return any?o:null}
function upsOf(p){
  const u={};
  for(const [pl] of PLATS){const r=p.ups?.[pl];
    u[pl]={date:isDay(r?.date)?r.date:'',link:typeof r?.link==='string'?r.link:'',signs:Object.fromEntries(IDS.filter(i=>r?.signs?.[i]===true).map(i=>[i,true])),metrics:cleanMetrics(r?.metrics)};}
  if(!p.ups&&p.uploaded) u.instagram={date:p.uploaded,link:p.link||'',signs:Object.fromEntries(IDS.map(i=>[i,true]))}; // data lama = Instagram sudah diupload
  return u;
}
const upCount=(u,pl)=>IDS.filter(i=>u[pl].signs[i]).length;
const derivedUploaded=u=>PLATS.map(([pl])=>upCount(u,pl)===IDS.length?(u[pl].date||today()):null).filter(Boolean).sort().pop()||null;
function uploadChips(p){
  const u=upsOf(p), wrap=el('span',{className:'chips'});
  for(const [pl,label] of PLATS){
    const n=upCount(u,pl), cls=n===IDS.length?'done':n?'part':'none';
    wrap.append(el('button',{type:'button',className:'chip '+cls,textContent:`${label} ${n===IDS.length?'✓'+(u[pl].date?' '+u[pl].date.slice(8,10)+'/'+u[pl].date.slice(5,7):''):n?n+'/'+IDS.length:'–'}`,title:`${label}: ${n} dari ${IDS.length} zodiak sudah diupload`,onclick:()=>askUpload(p.id)}));
  }
  return wrap;
}

function askUpload(id){
  const p=Store.get(id); if(!p) return;
  up={id,u:upsOf(p),names:clean(p.data).signs}; $('#upName').textContent=p.name; renderUp(); $('#upDialog').showModal();
}
let up=null;
function renderUp(){
  const {u,names}=up;
  $('#upPlats').replaceChildren(...PLATS.map(([pl,label])=>{
    const s=u[pl], n=upCount(u,pl), full=n===IDS.length, perSign=pl==='threads';
    const setDate=()=>{if(!s.date){s.date=today();dateEl.value=s.date}};
    const boxes=[];
    const sync=()=>{const c=upCount(u,pl);cb.checked=c===IDS.length;row.classList.toggle('full',cb.checked);if(cnt)cnt.textContent=` ${c}/${IDS.length} zodiak`};
    const cb=el('input',{type:'checkbox',checked:full,onchange:()=>{
      IDS.forEach(i=>{if(cb.checked)s.signs[i]=true;else delete s.signs[i]});
      boxes.forEach(x=>x.checked=cb.checked); if(cb.checked)setDate(); sync();
    }});
    const cnt=perSign?el('small'):(n&&!full?el('small',{textContent:` (sebagian: ${n}/${IDS.length} zodiak)`}):null);
    const dateEl=el('input',{type:'date',value:s.date,onchange:()=>s.date=dateEl.value});
    const linkEl=el('input',{type:'url',value:s.link,placeholder:'Link postingan (opsional)',oninput:()=>s.link=linkEl.value.trim()});
    const row=el('div',{className:'plat'+(full?' full':'')},
      el('label',{className:'opt platname'},cb,el('b',{textContent:label+(perSign?' (semua zodiak)':'')}),cnt||''));
    if(perSign) row.append(el('div',{className:'zchips'},...IDS.map(i=>{
      const x=el('input',{type:'checkbox',checked:!!s.signs[i],onchange:()=>{if(x.checked){s.signs[i]=true;setDate()}else delete s.signs[i];sync()}});
      boxes.push(x); return el('label',{className:'zc'},x,names[i].name)})));
    row.append(el('div',{className:'row two'},el('label',{},'Tanggal',dateEl),el('label',{},'Link',linkEl)));
    if(perSign) sync();
    return row;
  }));
}
$('#upForm').onsubmit=e=>{
  e.preventDefault(); const {id,u}=up;
  for(const [pl] of PLATS){const s=u[pl]; if(upCount(u,pl)&&!s.date) s.date=today(); if(!/^https?:\/\//i.test(s.link)) s.link=''}
  const link=PLATS.map(([pl])=>u[pl].link).find(Boolean)||'';
  if(!Store.update(id,{ups:u,uploaded:derivedUploaded(u),link},false)) alert('Status gagal disimpan di browser ini.');
  $('#upDialog').close(); refresh();
};
function refresh(){current?editorHeader():dashboard()}
function uploadBadge(p){return uploadChips(p)}

function card(p){
  const btn=(text,fn,cls='')=>el('button',{type:'button',textContent:text,onclick:fn,className:cls});
  const st=clean(p.data), posts=Threads.build(st).posts.length;
  const preview=btn('',()=>open_(p.id),'thumb'); preview.setAttribute('aria-label','Buka '+p.name); preview.append(coverThumb(p.data));
  const meta=el('div',{className:'meta'},uploadChips(p),el('span',{className:'tag',textContent:fmtName(st.format)}),el('small',{textContent:'Diubah '+tanggal(p.updated)}));
  for(const [pl,label] of PLATS){const l=upsOf(p)[pl].link; if(/^https?:\/\//i.test(l)) meta.append(el('a',{href:l,target:'_blank',rel:'noopener noreferrer',textContent:label+' ↗'}))}
  const main=el('div',{className:'main'},el('h3',{textContent:p.name}),meta);
  const menu=el('details',{className:'more'},el('summary',{textContent:'⋯',title:'Lainnya','aria-label':'Aksi lainnya'}),
    el('div',{className:'menu'},
      btn('Status upload',()=>askUpload(p.id)),
      btn('Ganti nama',()=>{const n=prompt('Nama proyek',p.name)?.trim();if(n){Store.update(p.id,{name:n.slice(0,80)});dashboard()}}),
      btn('Duplikat',()=>{if(!Store.add((p.name+' (salinan)').slice(0,80),p.data))alert('Gagal menyimpan salinan.');dashboard()}),
      btn('Hapus',()=>{if(confirm(`Hapus proyek "${p.name}"? Tindakan ini tidak bisa dibatalkan.`)){Store.remove(p.id);dashboard()}},'danger')));
  const acts=el('div',{className:'acts'},btn('Buka',()=>open_(p.id),'primary'),btn('Unduh',()=>openDl(p.id)),btn('Caption',()=>openCaption(p.id)),btn(`Threads (${posts})`,()=>openThreads(p.id)),menu);
  return el('article',{className:'card'},preview,main,acts);
}
const isDone=(p,pl)=>upCount(upsOf(p),pl)===IDS.length;
function dashboard(){
  const v=document.body.dataset.view;
  $('#cntProj').textContent=Store.all().length;
  if(v==='monitor') return monitorView();
  if(v==='overview') return overviewView();
  if(v==='projects') return projectsView();
  if(window.ZT.views[v]) return window.ZT.views[v]();
}
function projectsView(){
  const all=Store.all().sort((a,b)=>b.updated-a.updated);
  const last=all[0]; $('#resume').hidden=!last;
  if(last){$('#resume').textContent='Lanjutkan: '+last.name;$('#resume').onclick=()=>open_(last.id)}
  const q=$('#search').value.trim().toLowerCase();
  const list=all.filter(p=>(p.name+' '+(p.data?.title||'')).toLowerCase().includes(q));
  $('#list').replaceChildren(...list.map(card));
  $('#empty').hidden=!!list.length;
  $('#empty').textContent=all.length?'Tidak ada proyek yang cocok.':'Belum ada proyek. Upload template Excel di atas, atau klik "Buat proyek baru".';
}

// ---- Ringkasan: yang perlu dikerjakan + performa upload ----
let ov={pl:'all',range:30};
const DAY=864e5, PCOL={instagram:'#15231d',tiktok:'#d9a53a',threads:'#4fb3a6'};
const svgEl=(t,a={},...k)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const [x,y] of Object.entries(a))e.setAttribute(x,y);e.append(...k);return e};
function uploadEvents(pl){
  const ev=[];
  for(const p of Store.all()){const u=upsOf(p);
    for(const [k] of PLATS){ if(pl!=='all'&&pl!==k) continue;
      if(upCount(u,k)===IDS.length&&u[k].date) ev.push({t:new Date(u[k].date+'T12:00:00').getTime(),pl:k}); }}
  return ev;
}
function overviewView(){
  $('#hello').textContent='Halo, '+(me||'');
  document.querySelectorAll('#ovPl button').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.v===ov.pl);b.onclick=()=>{ov.pl=b.dataset.v;overviewView()}});
  document.querySelectorAll('#ovRange button').forEach(b=>{b.setAttribute('aria-pressed',+b.dataset.v===ov.range);b.onclick=()=>{ov.range=+b.dataset.v;overviewView()}});
  const all=Store.all().sort((a,b)=>b.updated-a.updated), plLabel=ov.pl==='all'?'semua platform':PLATS.find(x=>x[0]===ov.pl)[1];
  // Yang perlu dikerjakan
  const tasks=[];
  for(const p of all){
    const st=clean(p.data), empty=IDS.filter(id=>!st.signs[id].text.trim()).length;
    const miss=PLATS.filter(([k])=>(ov.pl==='all'||ov.pl===k)&&!isDone(p,k));
    if(empty) tasks.push({p,sub:`Teks zodiak belum lengkap (${empty} dari ${IDS.length} kosong)`,tag:'Isi teks',go:()=>open_(p.id)});
    else if(miss.length) tasks.push({p,sub:'Belum diupload di '+miss.map(x=>x[1]).join(', '),tag:miss.length+' platform',go:()=>askUpload(p.id)});
  }
  $('#todo').replaceChildren(...(tasks.length?tasks.slice(0,6).map(t=>{
    const b=el('button',{type:'button',className:'trow',onclick:t.go},
      el('span',{className:'ticon'},svgIcon('file')),el('span',{className:'tmain'},el('b',{textContent:t.p.name}),el('small',{textContent:t.sub})),
      el('span',{className:'pill',textContent:t.tag}),svgIcon('chev'));
    return b;
  }):[el('p',{className:'muted pad',textContent:all.length?'Semua beres. Tidak ada yang perlu dikerjakan.':'Belum ada proyek. Klik Tambah untuk mulai, atau impor template Excel.'})]));
  // Performa
  const R=ov.range, now=new Date(); const end=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1).getTime(), start=end-R*DAY;
  const ev=uploadEvents(ov.pl), cur=ev.filter(e=>e.t>=start&&e.t<end), prev=ev.filter(e=>e.t>=start-R*DAY&&e.t<start);
  const label={7:'7 hari',30:'30 hari',90:'3 bulan',365:'1 tahun'}[R];
  $('#perfT').textContent=`Performa ${label} terakhir`;
  $('#perfD').textContent=`Dihitung dari upload yang sudah ditandai pada ${plLabel}, dibandingkan dengan ${label} sebelumnya. Total proyek sekarang ${all.length}.`;
  const diff=cur.length-prev.length;
  const full=all.filter(p=>PLATS.every(([k])=>isDone(p,k))).length;
  const pending=ov.pl==='all'?all.reduce((n,p)=>n+PLATS.filter(([k])=>!isDone(p,k)).length,0):all.filter(p=>!isDone(p,ov.pl)).length;
  const emptyP=all.filter(p=>{const st=clean(p.data);return IDS.some(id=>!st.signs[id].text.trim())}).length;
  const tile=(cls,t,v,sub,chip)=>el('div',{className:'tile '+cls},el('span',{textContent:t}),el('b',{textContent:v}),chip||'',el('small',{textContent:sub}));
  $('#tiles').replaceChildren(
    tile('hl','Upload',cur.length,`sebelumnya ${prev.length}`,el('i',{className:'delta '+(diff<0?'down':''),textContent:diff===0?'sama':(diff>0?'naik ':'turun ')+Math.abs(diff)})),
    tile('','Proyek lengkap',`${full}/${all.length}`,'sudah di 3 platform'),
    tile('','Menunggu upload',pending,ov.pl==='all'?'slot platform belum terisi':'proyek belum diupload'),
    tile('','Teks belum lengkap',emptyP,'proyek perlu diisi'));
  // Grafik batang bertumpuk
  const n=R===7?7:R===30?30:R===90?13:12, size=R/n, bk=Array.from({length:n},()=>({instagram:0,tiktok:0,threads:0,sum:0}));
  for(const e of cur){const i=Math.min(n-1,Math.floor((e.t-start)/(size*DAY)));bk[i][e.pl]++;bk[i].sum++}
  const max=Math.max(4,...bk.map(b=>b.sum)), top=Math.ceil(max/4)*4, W=1000,H=250,L=34,B=24,T=10,cw=(W-L-6)/n, ch=H-B-T;
  const svg=svgEl('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':'Grafik upload menurut tanggal'});
  for(let g=0;g<=4;g++){const y=T+ch-ch*g/4;svg.append(svgEl('line',{x1:L,x2:W,y1:y,y2:y,stroke:'#e4e0d4','stroke-width':1}),svgEl('text',{x:L-6,y:y+4,'text-anchor':'end','font-size':10,fill:'#7b867f'},String(top*g/4)))}
  bk.forEach((b,i)=>{let y=T+ch; const x=L+i*cw+cw*.18, w=cw*.64;
    for(const [k] of PLATS){const hgt=ch*b[k]/top; if(!hgt) continue; y-=hgt; svg.append(svgEl('rect',{x,y,width:w,height:hgt,fill:PCOL[k],rx:2},svgEl('title',{},`${PLATS.find(q=>q[0]===k)[1]}: ${b[k]}`)))}
    const d=new Date(start+i*size*DAY); if(i===0||i===n-1||i===Math.floor(n/2)) svg.append(svgEl('text',{x:x+w/2,y:H-6,'text-anchor':'middle','font-size':10,fill:'#7b867f'},`${d.getDate()}/${d.getMonth()+1}`));});
  $('#chart').replaceChildren(svg);
  $('#legend').replaceChildren(...PLATS.filter(([k])=>ov.pl==='all'||ov.pl===k).map(([k,l])=>el('span',{},el('i',{style:`background:${PCOL[k]}`}),l)));
  if(!cur.length) $('#chart').append(el('p',{className:'muted center',textContent:'Belum ada upload yang ditandai pada rentang ini. Tandai di menu Monitoring.'}));
}
const svgIcon=n=>{const s=svgEl('svg',{class:'ic'});s.append(svgEl('use',{href:'#i-'+n}));return s};

// ---- Menu Monitoring: status upload semua proyek dalam satu tabel ----
let mf={pl:'all',st:'all'}; // pl: platform yang difilter, st: belum/sudah
const fmtDay=v=>v?tanggal(v+'T00:00:00'):'';
function monitorView(){
  const all=Store.all().sort((a,b)=>b.updated-a.updated), q=$('#mSearch').value.trim().toLowerCase();
  const total=all.length, full=all.filter(p=>PLATS.every(([pl])=>isDone(p,pl))).length;
  const cards=[el('div',{className:'mon'},el('b',{textContent:total}),el('span',{textContent:'Semua proyek'}),el('small',{textContent:`${full} lengkap di 3 platform`}))];
  for(const [pl,label] of PLATS){
    const n=all.filter(p=>isDone(p,pl)).length, pct=total?Math.round(n/total*100):0, on=mf.pl===pl&&mf.st==='belum';
    cards.push(el('button',{type:'button',className:'mon','aria-pressed':on,title:`Tampilkan yang belum diupload di ${label}`,onclick:()=>{mf=on?{pl:'all',st:'all'}:{pl,st:'belum'};monitorView()}},
      el('b',{textContent:`${n}/${total}`}),el('span',{textContent:label}),el('i',{className:'bar'},el('i',{style:`width:${pct}%`})),
      el('small',{textContent:total-n?`${total-n} belum diupload · klik untuk lihat`:'Semua sudah diupload'})));
  }
  $('#monitor').replaceChildren(...cards);
  $('#mFilter').value=mf.pl==='all'?'all':mf.pl+':'+mf.st;
  const rows=all.filter(p=>(mf.pl==='all'||(mf.st==='belum')===!isDone(p,mf.pl))&&(p.name+' '+(p.data?.title||'')).toLowerCase().includes(q));
  const cell=(p,pl)=>{const r=upsOf(p)[pl], n=upCount(upsOf(p),pl), ok=n===IDS.length;
    const td=el('td',{},el('button',{type:'button',className:'chip '+(ok?'done':n?'part':'none'),textContent:ok?'✓ Sudah':n?`Sebagian ${n}/${IDS.length}`:'Belum',onclick:()=>askUpload(p.id),title:'Ubah status'}));
    if(ok&&r.date) td.append(el('small',{textContent:fmtDay(r.date)}));
    if(/^https?:\/\//i.test(r.link)) td.append(el('a',{href:r.link,target:'_blank',rel:'noopener noreferrer',textContent:'Lihat ↗'}));
    return td};
  $('#mRows').replaceChildren(...rows.map(p=>el('tr',{},
    el('td',{className:'pn'},el('button',{type:'button',className:'linklike',textContent:p.name,onclick:()=>open_(p.id)})),
    el('td',{textContent:fmtName(clean(p.data).format)}),...PLATS.map(([pl])=>cell(p,pl)),el('td',{textContent:tanggal(p.updated)}))));
  $('#mEmpty').hidden=!!rows.length; $('#mEmpty').textContent=total?'Tidak ada proyek yang cocok dengan filter.':'Belum ada proyek.';
}
$('#mSearch').oninput=monitorView;
$('#mFilter').onchange=e=>{const v=e.target.value;mf=v==='all'?{pl:'all',st:'all'}:{pl:v.split(':')[0],st:v.split(':')[1]};monitorView()};
$('#mCsv').onclick=()=>{
  const q=v=>`"${String(v).replace(/"/g,'""')}"`, head=['Proyek','Format',...PLATS.flatMap(([,l])=>[l,l+' tanggal',l+' link']),'Diubah'];
  const lines=[head.map(q).join(',')];
  for(const p of Store.all().sort((a,b)=>b.updated-a.updated)){const u=upsOf(p);
    lines.push([p.name,fmtName(clean(p.data).format),...PLATS.flatMap(([pl])=>[isDone(p,pl)?'Sudah':'Belum',u[pl].date,u[pl].link]),new Date(p.updated).toISOString().slice(0,10)].map(q).join(','));}
  download(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),`monitoring-zodiaktalk-${today()}.csv`);
};
$('#search').oninput=dashboard;

document.querySelectorAll('.newBtn').forEach(b=>b.onclick=()=>{$('#newForm').reset();$('#newDialog').showModal()});
document.querySelectorAll('.bkProxy').forEach(b=>b.onclick=()=>$('#'+b.dataset.t).click());
$('#newForm').onsubmit=e=>{
  e.preventDefault();
  const name=$('#newName').value.trim(); if(!name) return $('#newName').focus();
  const data=defaults(document.querySelector('input[name=newFormat]:checked')?.value), title=$('#newTitle').value.trim();
  if(title) data.title=title.toUpperCase();
  data.footer=$('#newWm').checked;
  if($('#newStart').value==='blank') for(const id of IDS) data.signs[id].text='';
  const p=Store.add(name,data);
  if(!p) return alert('Proyek gagal disimpan. Penyimpanan browser penuh atau diblokir.');
  $('#newDialog').close(); open_(p.id);
};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());

// ---- Upload massal di beranda: satu file (atau satu lembar) = satu proyek ----
const MAX_FILES=50, MAX_BYTES=8e6, GENERIC_SHEET=/^(konten|sheet\d*|lembar\d*)$/i;
function projectFromRows(rows){
  const fv=rows.find(r=>String(r[0]??'').trim().toLowerCase()==='format');
  const data=defaults(/tik/i.test(String(fv?.[1]??''))?'tiktok':'instagram');
  for(const id of IDS) data.signs[id].text=''; // zodiak yang tidak ada di file dibiarkan kosong
  const r=applyRows(data,rows);
  return r.n||r.other?{data,...r,empty:IDS.filter(id=>!data.signs[id].text.trim()).length}:null;
}
let importing=false;
async function importFiles(files){
  if(current||importing||!files.length) return;
  importing=true; $('#drop').classList.add('busy');
  const results=[];
  if(files.length>MAX_FILES) results.push({ok:false,file:`${files.length-MAX_FILES} file lain`,error:`Dilewati: maksimal ${MAX_FILES} file sekali upload`});
  for(const f of files.slice(0,MAX_FILES)){
    try{
      if(!/\.(xlsx|csv)$/i.test(f.name)) throw new Error('Hanya file .xlsx atau .csv');
      if(f.size>MAX_BYTES) throw new Error('File lebih dari 8 MB');
      const base=f.name.replace(/\.(xlsx|csv)$/i,'').slice(0,60), sheets=await readWorkbook(f), made=[];
      for(const sh of sheets){
        const r=projectFromRows(sh.rows); if(!r) continue; // lembar petunjuk dsb. dilewati
        const name=r.name||(sheets.length>1&&sh.name&&!GENERIC_SHEET.test(sh.name)?`${base} - ${sh.name}`:base).slice(0,80);
        if(!Store.add(name,r.data)) throw new Error('Penyimpanan browser penuh atau diblokir');
        made.push({name,format:r.data.format,n:r.n,empty:r.empty});
      }
      if(!made.length) throw new Error('Tidak ada baris yang cocok. Kolom A = nama zodiak, kolom B = teks.');
      results.push({ok:true,file:f.name,made});
    }catch(e){results.push({ok:false,file:f.name,error:e.message})}
  }
  importing=false; $('#drop').classList.remove('busy'); showImport(results); dashboard();
}
function showImport(results){
  const made=results.flatMap(r=>r.ok?r.made:[]), fail=results.filter(r=>!r.ok);
  const box=$('#importResult');
  box.replaceChildren(
    el('b',{textContent:`${made.length} proyek dibuat`+(fail.length?`, ${fail.length} file gagal`:'')}),
    el('ul',{},...results.flatMap(r=>r.ok
      ?r.made.map(m=>el('li',{className:'ok',textContent:`✓ ${m.name} (${fmtName(m.format)}, ${m.n} zodiak terisi${m.empty?`, ${m.empty} kosong`:''})`}))
      :[el('li',{className:'bad',textContent:`✗ ${r.file}: ${r.error}`})])),
    el('button',{type:'button',textContent:'Tutup',onclick:()=>{box.hidden=true}}));
  box.hidden=false;
}
const drop=$('#drop');
['dragenter','dragover'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add('over')}));
['dragleave','drop'].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove('over')}));
drop.addEventListener('drop',e=>importFiles([...e.dataTransfer.files]));
addEventListener('dragover',e=>e.preventDefault()); addEventListener('drop',e=>e.preventDefault()); // cegah browser membuka file
$('#bulk').onchange=e=>{const f=[...e.target.files];e.target.value='';importFiles(f)};

// ---- Ringkasan Threads (maks. 500 karakter per post, sisanya utas lanjutan) ----
let th={id:null,over:null};
const projectState=id=>id===current?state:(Store.get(id)?clean(Store.get(id).data):null);
function openThreads(id){
  const st=projectState(id); if(!st) return;
  th={id,over:null};$('#thTitleOn').checked=true; $('#thTitle').textContent='Ringkasan Threads: '+(Store.get(id)?.name||'');
  $('#thTail').value=st.tail; $('#thMsg').textContent=''; renderThreads(); $('#thDialog').showModal();
}
// Centang "sudah diupload di Threads" per zodiak (tersimpan di status upload proyek)
function upBox(sid){
  const pr=Store.get(th.id); if(!pr) return '';
  const cb=el('input',{type:'checkbox',checked:!!upsOf(pr).threads.signs[sid],title:'Tandai zodiak ini sudah diupload di Threads',onchange:()=>{
    const p=Store.get(th.id); if(!p) return; const u=upsOf(p), t=u.threads;
    if(cb.checked){t.signs[sid]=true;if(!t.date)t.date=today()}else delete t.signs[sid];
    Store.update(th.id,{ups:u,uploaded:derivedUploaded(u)},false); renderThreads();
  }});
  return el('label',{className:'zc upz'},cb,'Sudah diupload');
}
function renderThreads(){
  const st=projectState(th.id); if(!st) return;
  const r=Threads.build(st,{overrides:th.over,title:$('#thTitleOn').checked});
  $('#thPosts').replaceChildren(...r.posts.map((p,i)=>{
    const ta=el('textarea',{value:p.text,rows:Math.min(12,Math.max(5,p.text.split('\n').length+1)),className:'thta'});
    const cnt=el('span',{className:'cnt'});
    const upd=()=>{const n=Threads.len(ta.value);cnt.textContent=`${n}/${Threads.LIMIT}`;cnt.classList.toggle('over',n>Threads.LIMIT)};
    ta.oninput=upd; upd();
    return el('div',{className:'post'},
      el('div',{className:'ph'},
        p.id?upBox(p.id):'',
        el('span',{className:'tag '+(p.kind==='main'?'':'cont'),textContent:(p.kind==='main'?'Post utama':`Utas lanjutan ${i}`)+(p.label?' · '+p.label:'')}),cnt,
        el('button',{type:'button',textContent:'Salin',onclick:async e=>{if(await copy(ta.value)){e.target.textContent='Tersalin ✓';setTimeout(()=>e.target.textContent='Salin',1500)}}})),
      ta);
  }));
  $('#thInfo').textContent=r.single?'Hanya 1 post.':`${r.posts.length} post: post 1 adalah post utama, sisanya utas lanjutan (satu zodiak per post, teks utuh). Posting berurutan sebagai balasan. Zodiak yang lebih dari 500 karakter dipecah dengan penanda "Next ↓".`;
  $('#thReset').hidden=!th.over;
  {const pr=Store.get(th.id); if(pr) $('#thProg').textContent=`Sudah diupload di Threads: ${upCount(upsOf(pr),'threads')} dari ${IDS.length} zodiak.`}
}
$('#thTitleOn').onchange=renderThreads;
$('#thTail').onchange=e=>{
  const v=e.target.value.slice(0,200), id=th.id;
  if(id===current){state.tail=v;render()}
  else{const p=Store.get(id);if(p)Store.update(id,{data:{...clean(p.data),tail:v}},false)}
  renderThreads();
};
$('#thCopyAll').onclick=async()=>{const t=[...document.querySelectorAll('#thPosts .thta')].map(x=>x.value).join('\n\n———\n\n');if(await copy(t))$('#thMsg').textContent='Semua post disalin (dipisah garis).'};
$('#thReset').onclick=()=>{th.over=null;$('#thMsg').textContent='';renderThreads()};
$('#thAI').onclick=async()=>{
  const id=th.id, st=projectState(id); if(!st) return;
  const sources=Object.fromEntries(IDS.map(k=>[k,st.signs[k].text.replace(/\*\*/g,'').trim()]).filter(([,t])=>t));
  if(!Object.keys(sources).length){$('#thMsg').textContent='Belum ada teks zodiak untuk diringkas.';return}
  $('#thAI').disabled=true;$('#thMsg').textContent='AI sedang meringkas…';
  try{
    const res=await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({format:'summary',sources,maxChars:120})});
    if(res.status===401) return toLogin();
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data?.items) throw new Error(data?.error||`Server AI tidak tersedia (kode ${res.status}).`);
    if(th.id!==id) return;
    th.over=Object.fromEntries(Object.entries(data.items).filter(([,v])=>typeof v==='string'&&v.trim()));
    $('#thMsg').textContent='Ringkasan AI dipakai. Periksa dulu sebelum diposting.'+(data.warnings?.length?` ${data.warnings.length} kalimat masih panjang.`:'');
    renderThreads();
  }catch(e){$('#thMsg').textContent=e.message}
  finally{$('#thAI').disabled=false}
};
$('#thDialog').addEventListener('close',()=>{if(!current)dashboard()});


// ---- Generate judul pembahasan zodiak (menghindari topik yang sudah ada di proyek) ----
const usedTitles=()=>{
  const out=new Map();
  for(const p of Store.all()){const d=p.data||{};
    for(const v of [d.title,d.header,p.name]){const t=String(v||'').replace(/\s+/g,' ').trim(); if(t&&!out.has(t.toLowerCase())) out.set(t.toLowerCase(),t)}}
  return [...out.values()];
};
function openIdeas(){
  $('#ttMsg').textContent=''; $('#ttList').replaceChildren();
  $('#ttUsed').textContent=`${usedTitles().length} judul/topik yang sudah ada di proyek akan dihindari.`;
  $('#ttDialog').showModal();
}
document.querySelectorAll('.ideasBtn').forEach(b=>b.onclick=openIdeas);
$('#ttGo').onclick=async()=>{
  const btn=$('#ttGo'), used=usedTitles(); btn.disabled=true; $('#ttMsg').textContent='AI sedang mencari judul…';
  try{
    const res=await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({format:'titles',count:+$('#ttCount').value,direction:$('#ttDir').value.trim(),used})});
    if(res.status===401) return toLogin();
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data?.titles) throw new Error(data?.error||`Server AI tidak tersedia (kode ${res.status}).`);
    $('#ttMsg').textContent=data.titles.length?(data.short?`Hanya ${data.titles.length} judul baru yang lolos (sisanya mirip topik lama). Coba lagi dengan arahan berbeda.`:'Judul baru, belum pernah dibahas. Pilih satu untuk dijadikan proyek.'):'Tidak ada judul baru yang lolos. Coba arahan tema yang berbeda.';
    $('#ttList').replaceChildren(...data.titles.map(t=>{
      const mk=fmt=>async e=>{
        const d=defaults(fmt); d.title=t.toUpperCase(); for(const id of IDS) d.signs[id].text='';
        const p=Store.add(t.replace(/\b\w/g,c=>c.toUpperCase()).slice(0,80),d);
        if(!p) return alert('Proyek gagal disimpan.');
        e.target.textContent='Dibuat ✓'; e.target.disabled=true; dashboard();
      };
      return el('div',{className:'idea'},el('b',{textContent:t}),
        el('div',{className:'row'},
          el('button',{type:'button',textContent:'Buat proyek TikTok',className:'primary',onclick:mk('tiktok')}),
          el('button',{type:'button',textContent:'Buat proyek Instagram',onclick:mk('instagram')}),
          el('button',{type:'button',textContent:'Salin',onclick:async e=>{if(await copy(t)){e.target.textContent='Tersalin ✓'}}})));
    }));
  }catch(e){$('#ttMsg').textContent=e.message}
  finally{btn.disabled=false}
};

// ---- Unduh dari dashboard (popup vertikal) ----
let dlId=null;
function openDl(id){const p=Store.get(id); if(!p) return; dlId=id; $('#dlName').textContent=p.name; $('#dlMsg').textContent=''; $('#dlDialog').showModal()}
document.querySelectorAll('#dlDialog [data-dl]').forEach(b=>b.onclick=async()=>{
  const p=Store.get(dlId); if(!p) return;
  const btns=[...document.querySelectorAll('#dlDialog [data-dl]')]; btns.forEach(x=>x.disabled=true); $('#dlMsg').textContent='Menyiapkan ZIP…';
  try{await exportZip(clean(p.data),p.name,b.dataset.dl,$('#dlCaps').checked);$('#dlMsg').textContent='ZIP diunduh.'}
  catch(e){$('#dlMsg').textContent=e.message}
  finally{btns.forEach(x=>x.disabled=false)}
});

// ---- Caption Instagram / TikTok (global atau per zodiak untuk Instagram) ----
let cp={id:null,st:null,tab:'instagram'};
const CAPMAX={instagram:2200,tiktok:4000};
function saveCap(){
  if(cp.id===current){render();return}
  const p=Store.get(cp.id); if(p) Store.update(cp.id,{data:JSON.parse(JSON.stringify(cp.st))},false);
}
function openCaption(id){
  const st=projectState(id); if(!st) return;
  cp={id,st,tab:'instagram'}; $('#capTitle').textContent='Caption: '+(Store.get(id)?.name||''); $('#capMsg').textContent='';
  renderCaption(); $('#capDialog').showModal();
}
function capBox(label,value,max,onInput){
  const ta=el('textarea',{value,rows:label?4:9,className:'thta'}), cnt=el('span',{className:'cnt'});
  const upd=()=>{const n=Threads.len(ta.value);cnt.textContent=`${n}/${max}`;cnt.classList.toggle('over',n>max)};
  ta.oninput=()=>{onInput(ta.value);upd();saveCap()}; upd();
  return el('div',{className:'post'},el('div',{className:'ph'},el('b',{textContent:label||'Caption'}),cnt,
    el('button',{type:'button',textContent:'Salin',onclick:async e=>{if(await copy(ta.value)){e.target.textContent='Tersalin ✓';setTimeout(()=>e.target.textContent='Salin',1500)}}})),ta);
}
function renderCaption(){
  const {st,tab}=cp, sign=tab==='instagram'&&st.cap.mode==='sign';
  document.querySelectorAll('#capTabs [data-cap]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.cap===tab));
  $('#capModeRow').hidden=tab!=='instagram';
  document.querySelectorAll('input[name=capMode]').forEach(r=>r.checked=r.value===st.cap.mode);
  $('#capCopyAll').hidden=!sign;
  if(sign) $('#capBody').replaceChildren(...IDS.map(id=>capBox(st.signs[id].name,st.cap.signs[id]||'',CAPMAX.instagram,v=>st.cap.signs[id]=v)));
  else{const k=tab==='tiktok'?'tt':'ig'; $('#capBody').replaceChildren(capBox('',st.cap[k],CAPMAX[tab],v=>st.cap[k]=v))}
}
document.querySelectorAll('#capTabs [data-cap]').forEach(b=>b.onclick=()=>{cp.tab=b.dataset.cap;$('#capMsg').textContent='';renderCaption()});
document.querySelectorAll('input[name=capMode]').forEach(r=>r.onchange=()=>{cp.st.cap.mode=r.value;saveCap();renderCaption()});
$('#capCopyAll').onclick=async()=>{
  const t=IDS.filter(id=>(cp.st.cap.signs[id]||'').trim()).map(id=>`${cp.st.signs[id].name.toUpperCase()}\n${cp.st.cap.signs[id].trim()}`).join('\n\n---\n\n');
  if(t&&await copy(t)) $('#capMsg').textContent='Semua caption disalin.';
};
$('#capAI').onclick=async()=>{
  const {st,tab,id}=cp, scope=tab==='instagram'&&st.cap.mode==='sign'?'sign':'global', sources={};
  for(const k of IDS){const t=(st.format===tab?st.signs[k].text:st.alt[k])||''; if(t.trim()) sources[k]=t.replace(/\*\*/g,'').trim().slice(0,600)}
  $('#capAI').disabled=true; $('#capMsg').textContent='AI sedang menulis caption…';
  try{
    const res=await fetch('/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({format:'caption',platform:tab,scope,topic:headerText(st),sources})});
    if(res.status===401) return toLogin();
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data?.items) throw new Error(data?.error||`Server AI tidak tersedia (kode ${res.status}).`);
    if(cp.id!==id) return;
    if(scope==='sign') for(const k of IDS) {if(typeof data.items[k]==='string') st.cap.signs[k]=data.items[k]}
    else st.cap[tab==='tiktok'?'tt':'ig']=data.items.caption||'';
    saveCap(); renderCaption();
    $('#capMsg').textContent='Caption terisi. Periksa dulu sebelum diposting.'+(data.warnings?.length?' Ada yang belum sesuai aturan bahasa.':'');
  }catch(e){$('#capMsg').textContent=e.message}
  finally{$('#capAI').disabled=false}
};
$('#capDialog').addEventListener('close',()=>{if(!current)dashboard()});
$('#capBtn').onclick=()=>{closeInline();openCaption(current)};

// ---- Cadangan semua proyek ----
$('#backup').onclick=()=>download(new Blob([JSON.stringify({projects:Store.raw()},null,1)],{type:'application/json'}),`cadangan-zodiaktalk-${today()}.json`);
$('#restore').onchange=async ev=>{
  const f=ev.target.files[0]; if(!f) return;
  try{
    const d=JSON.parse(await f.text());
    const items=Array.isArray(d.projects)?d.projects:d.signs?[{name:f.name.replace(/\.json$/i,''),data:d}]:[];
    let n=0;
    for(const p of items){ if(p?.sys&&/^sys\w+$/.test(p.id||'')&&p.data){Store.sysSet(p.id.slice(3),p.data);n++;continue} if(p?.data?.signs&&Store.add(String(p.name||'Proyek').slice(0,80),clean(p.data),{uploaded:p.uploaded,link:p.link,ups:p.ups})) n++; }
    alert(n?`${n} proyek ditambahkan.`:'Tidak ada proyek yang bisa dipulihkan.');
  }catch{alert('File cadangan tidak valid.')}
  ev.target.value=''; dashboard();
};

function editorHeader(){
  const p=Store.get(current); if(!p) return;
  $('#projName').value=p.name;
  const u=upsOf(p); $('#upBtn').textContent='Upload: '+PLATS.map(([pl,l])=>`${l==='Instagram'?'IG':l==='TikTok'?'TT':'Th'} ${upCount(u,pl)===IDS.length?'✓':'–'}`).join(' · ');
  $('#upBtn').classList.toggle('done',!!p.uploaded);
}
$('#upBtn').onclick=()=>{closeInline();askUpload(current)};
$('#projName').onchange=e=>{const n=e.target.value.trim();if(n)Store.update(current,{name:n.slice(0,80)});editorHeader()};

function route(){
  closeInline();
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  const id=location.hash.match(/^#\/p\/([\w-]+)$/)?.[1], p=id&&Store.get(id);
  if(id&&!p){location.hash='#/projects';return}
  current=null; backup=null; $('#undo').disabled=true; status('');
  const hv=['projects','monitor','import','postingan','analitik','audiens','invoice','ratecard'].find(v=>location.hash==='#/'+v)||'overview', view=p?'editor':hv;
  document.querySelectorAll('.pane').forEach(e=>e.hidden=e.dataset.view!==view);
  document.body.dataset.view=view;
  document.querySelectorAll('.menu a,.tabbar a').forEach(a=>a.setAttribute('aria-current',String(a.getAttribute('href')===(view==='overview'?'#/':'#/'+view))));
  window.scrollTo(0,0);
  if(p){
    state=clean(p.data); saved=JSON.stringify(state); current=id;
    $('#aiTopic').value=''; $('#aiFormat').value='both'; aiUi(); applyFormat(); editorHeader(); go(0); render(true);
  }else dashboard();
}
addEventListener('hashchange',route);
// Perubahan dari tab lain
addEventListener('storage',e=>{
  if(e.key!==Store.KEY) return;
  if(!current) return dashboard();
  const p=Store.get(current);
  if(!p) {current=null;location.hash='#/';return}
  closeInline(); state=clean(p.data); saved=JSON.stringify(state); applyFormat(); editorHeader(); panel(); render(true);
});

window.ZT={el,svgEl,svgIcon,upsOf,upCount,isDone,PLATS,IDS,today,tanggal,open_,askUpload,PCOL,copy,download,views:{},get me(){return me},refresh:()=>dashboard()};
const names=['logo-cover','script','logo-footer','closing','tt-logo-cover','tt-script','tt-part','tt-logo-footer','tt-closing',...IDS.flatMap(i=>['icon-'+i,'wm-'+i])];
(async()=>{
  let sess; try{sess=await checkSession()}catch(e){$('#boot').textContent=e.message+' Aplikasi harus dijalankan lewat Vercel.';return}
  if(!sess) return;
  me=sess.user; document.querySelectorAll('.adminlink').forEach(a=>a.hidden=!sess.admin);
  Store.use(me);
  Store.onChange(st=>{
    if(st==='changed'){ if(!current) dashboard(); return }
    const t={saved:'Tersimpan otomatis di server',saving:'Menyimpan…',offline:'Belum tersinkron, akan dicoba lagi',local:'Hanya di browser ini'}[st];
    document.querySelectorAll('.sync').forEach(e=>{(e.querySelector('span')||e).textContent=t;e.dataset.s=st});
  });
  await Promise.race([Store.sync(),new Promise(r=>setTimeout(r,4000))]); // tarik data dari server sebelum menampilkan daftar
  document.querySelectorAll('.who').forEach(s=>s.textContent=me); document.querySelectorAll('.avatar').forEach(s=>s.textContent=String(me).slice(0,2).toUpperCase());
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

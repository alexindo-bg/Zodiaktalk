// Menu tambahan: Postingan, Analitik, Audiens, Invoice, Rate card
(()=>{
const Z=window.ZT, {el,svgEl,svgIcon,upsOf,PLATS,PCOL,today,tanggal,copy}=Z;
const $=s=>document.querySelector(s);
const PN=Object.fromEntries(PLATS), DAY=864e5;
const rp=n=>'Rp'+new Intl.NumberFormat('id-ID').format(Math.round(n||0));
const num=n=>new Intl.NumberFormat('id-ID').format(Math.round(n||0));
const uid=()=>Math.random().toString(36).slice(2,10);
const pane=v=>$('#pane_'+v);
const seg=(opts,val,on,cls='')=>{const d=el('div',{className:'seg2 '+cls,role:'group'});
  for(const [v,l] of opts){const b=el('button',{type:'button',textContent:l});b.setAttribute('aria-pressed',String(v===val));b.onclick=()=>on(v);d.append(b)}return d};
const head=(t,sub,...act)=>el('div',{className:'phead'},el('div',{},el('h1',{textContent:t}),el('p',{textContent:sub})),el('div',{className:'pact'},...act));
const tile=(label,val,small,hl)=>el('div',{className:'tile'+(hl?' hl':'')},el('span',{textContent:label}),el('b',{textContent:val}),el('small',{textContent:small||'\u00a0'}));
const empty=t=>el('p',{className:'muted emptyp',textContent:t});
const dayNum=s=>Math.round(new Date(s+'T00:00:00Z')/DAY);
const addDays=(s,n)=>new Date((dayNum(s)+n)*DAY).toISOString().slice(0,10);
const sum=(a,f)=>a.reduce((t,x)=>t+(f(x)||0),0);
const ui={post:{pl:'all',q:''},ana:{pl:'all',range:30},aud:{},inv:{st:'all'}};
function dlg(cls,...kids){const d=el('dialog',{className:cls});d.append(...kids);document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();return d}
const close=d=>el('button',{type:'button',textContent:'Batal',onclick:()=>d.close()});
const field=(label,input)=>el('label',{className:'fld'},el('span',{textContent:label}),input);

// ===== data postingan (format tiap platform meniru spreadsheet masing-masing) =====
const COLS={
  instagram:[['title','Judul','t'],['date','Tanggal','d'],['views','View','n'],['likes','Like','n'],['comments','Komen','n'],['shares','Share','n'],['pu','PU (Posting ulang)','n'],['saves','Save','n'],['follow','New Follower','n'],['pq','Qty','n'],['song','Song','t'],['pay','Payment','n'],['reach','Dijangkau','n'],['visits','Kunj. Profil','n'],['sFeed','Kabar %','p'],['sStory','Cerita %','p'],['sProf','Profil %','p'],['sExp','Jelajahi %','p']],
  tiktok:[['title','Judul','t'],['caption','Caption','t'],['date','Tanggal','d'],['time','Jam Post','h'],['views','View','n'],['likes','Like','n'],['comments','Komen','n'],['shares','Share','n'],['saves','Save','n'],['follow','New Follower','n'],['pq','Qty','n'],['song','Song','t'],['pay','Payment','n']],
  threads:[['title','Judul','t'],['date','Tanggal','d'],['views','Tayangan','n'],['audience','Pemirsa','n'],['likes','Like','n'],['comments','Balasan','n'],['reposts','Repost','n'],['shares','Share','n'],['follow','Mengikuti','n'],['pq','Qty','n'],['song','Song','t'],['pay','Payment','n']]
};
const MON={jan:1,feb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,agt:8,ags:8,aug:8,sep:9,okt:10,oct:10,nov:11,des:12,dec:12};
function parseDate(v){v=String(v||'').trim();let m;
  if(/^\d{4}-\d{2}-\d{2}$/.test(v))return v;
  if(m=v.match(/^(\d{1,2})[-\/ .]([A-Za-z]+|\d{1,2})[-\/ .](\d{2,4})$/)){const d=+m[1],mo=isNaN(m[2])?MON[m[2].slice(0,3).toLowerCase()]:+m[2];let y=+m[3];if(y<100)y+=2000;
    if(mo&&d>=1&&d<=31&&mo<=12)return `${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`}
  return ''}
function parseNum(v){v=String(v??'').replace('%','');v=String(v??'').trim();if(!v||v==='-')return null;const n=Math.round(Number(v.replace(/\./g,'').replace(/\s/g,'').replace(',','.')));return Number.isFinite(n)&&n>=0?n:null}
const parseTime=v=>{const m=String(v||'').trim().match(/^(\d{1,2})[.:](\d{2})/);return m&&+m[1]<24?`${m[1].padStart(2,'0')}:${m[2]}`:''};
const pdoc=()=>{const d=Store.sysGet('posts',{});const D={list:Array.isArray(d.list)?d.list:[],gone:Array.isArray(d.gone)?d.gone:[]};if(autoSync(D))Store.sysSet('posts',D);return D};
const LIMIT=800;
const inter=r=>sum(['likes','comments','shares','saves','reposts','pu'],k=>r[k]);
const er=r=>r.views?inter(r)/r.views*100:null;
const pct=(a,b,d=1)=>b?(a/b*100).toFixed(d).replace('.',',')+'%':'-';
const sortPosts=a=>a.slice().sort((x,y)=>(y.date||'').localeCompare(x.date||''));
// Postingan otomatis mengikuti proyek yang sudah ditandai upload; baris input manual tidak disentuh.
function autoSync(D){
  let ch=false;
  for(const p of Store.all()){const u=upsOf(p);
    for(const [pl] of PLATS){const r=u[pl];if(!r.date&&!Z.upCount(u,pl))continue;
      const key=p.id+'|'+pl,ex=D.list.find(x=>x.pid===p.id&&x.pl===pl);
      if(ex){if(!ex.man){if(r.date&&ex.date!==r.date){ex.date=r.date;ch=true}if(ex.title!==p.name){ex.title=p.name;ch=true}}continue}
      if(D.gone.includes(key)||D.list.length>=LIMIT)continue;
      const m=r.metrics||{};
      D.list.push({id:uid(),pl,pid:p.id,title:p.name,date:r.date||today(),...Object.fromEntries(['views','likes','comments','shares','saves'].filter(k=>m[k]).map(k=>[k,m[k]]))});ch=true}}
  return ch;
}
function pasteDialog(pl,done){
  const cols=COLS[pl],d=dlg('wide');
  const ta=el('textarea',{rows:9,placeholder:'Tempel baris dari spreadsheet di sini…'});
  d.append(el('h2',{textContent:`Tempel data ${PN[pl]}`}),
    el('p',{className:'muted',textContent:'Salin baris dari Google Sheets / Excel (kolom NO boleh ikut). Urutan kolom:'}),
    el('p',{className:'colhint',textContent:cols.map(c=>c[1]).join(' · ')}),ta,
    el('div',{className:'row'},close(d),el('button',{type:'button',className:'primary',textContent:'Impor',onclick:()=>{
      const D=pdoc(),before=D.list.slice(),used=new Set();let add=0,upd=0,skip=0;
      for(const line of ta.value.split(/\r?\n/)){if(!line.trim())continue;let c=line.split('\t').map(x=>x.trim());
        const di=cols.findIndex(q=>q[2]==='d');if(/^\d{1,4}$/.test(c[0])&&!parseDate(c[di])&&parseDate(c[di+1]))c.shift();
        const o={};cols.forEach(([k,,t],i)=>{const v=c[i]??'';if(t==='n'||t==='p'){const n=parseNum(v);if(n!=null)o[k]=t==='p'?Math.min(100,n):n}else if(t==='d')o[k]=parseDate(v);else if(t==='h'){const h=parseTime(v);if(h)o[k]=h}else if(v)o[k]=v.slice(0,200)});
        if(!o.date||!o.title){skip++;continue}
        const ex=before.find(x=>!used.has(x.id)&&x.pl===pl&&x.title===o.title&&x.date===o.date);if(ex)used.add(ex.id);
        if(ex){Object.assign(ex,o);upd++}else{if(D.list.length>=LIMIT){skip++;continue}D.list.push({id:uid(),pl,...o});add++}}
      Store.sysSet('posts',D);d.close();alert(`Selesai: ${add} baris baru, ${upd} diperbarui, ${skip} dilewati.`);done()}})));
}
Z.views.postingan=()=>{
  const root=pane('postingan'),s=ui.post;if(!s.pl||s.pl==='all')s.pl='instagram';s.limit=s.limit||50;
  const D=pdoc(),cols=COLS[s.pl],save=()=>Store.sysSet('posts',D),again=()=>Z.views.postingan();
  const mine=sortPosts(D.list.filter(r=>r.pl===s.pl&&(r.title||'').toLowerCase().includes((s.q||'').toLowerCase())));
  const order=D.list.filter(r=>r.pl===s.pl).sort((a,b)=>(a.date||'').localeCompare(b.date||'')),no=new Map(order.map((r,i)=>[r.id,i+1]));
  const q=el('input',{type:'search',placeholder:'Cari judul…',value:s.q||''});
  q.oninput=()=>{s.q=q.value;again();const n=$('#pane_postingan input[type=search]');n.focus();n.setSelectionRange(99,99)};
  const cell=(r,[k,l,t])=>{
    const i=el('input',{className:'c-'+k,'aria-label':l});
    if(t==='d'){i.type='date';i.value=r[k]||''}else if(t==='n'||t==='p'){i.inputMode='numeric';i.value=r[k]!=null?num(r[k]):''}else{i.value=r[k]||'';if(t==='h')i.placeholder='hh:mm'}
    i.onchange=()=>{let v=i.value;if(k==='title'||k==='date')r.man=true;
      if(t==='n'||t==='p'){v=parseNum(v);if(v!=null&&t==='p')v=Math.min(100,v);if(v==null)delete r[k];else r[k]=v;i.value=v==null?'':num(v)}
      else if(t==='h'){v=parseTime(v);if(v)r[k]=v;else delete r[k];i.value=v}
      else if(t==='d'){r[k]=v}
      else{if(v.trim())r[k]=v.trim().slice(0,200);else delete r[k]}
      save();if(t==='d')again()};
    return el('td',{},i)};
  const tb=el('table',{className:'mtable sheetin'},el('thead',{},el('tr',{},el('th',{textContent:'NO'}),...cols.map(c=>el('th',{textContent:c[1]})),el('th'))));
  const body=el('tbody');
  for(const r of mine.slice(0,s.limit))body.append(el('tr',{},el('td',{className:'no',textContent:no.get(r.id)}),...cols.map(c=>cell(r,c)),
    el('td',{className:'acts'},r.pid&&Store.get(r.pid)?el('button',{type:'button',title:'Buka proyek',textContent:'↗',onclick:()=>Z.open_(r.pid)}):'',el('button',{type:'button',title:'Hapus baris','aria-label':'Hapus baris',textContent:'✕',onclick:()=>{if(r.pid)D.gone.push(r.pid+'|'+r.pl);D.list=D.list.filter(x=>x.id!==r.id);save();again()}}))));
  tb.append(body);
  const nAuto=D.list.filter(r=>r.pl===s.pl&&r.pid).length;
  const total=D.list.filter(r=>r.pl===s.pl).length;
  root.replaceChildren(head('Postingan','Proyek yang sudah diupload muncul otomatis di sini; lengkapi angkanya atau tambah baris manual sesuai format tiap platform.',
      seg(PLATS,s.pl,v=>{s.pl=v;s.limit=50;again()})),
    el('div',{className:'mbar'},q,
      el('button',{type:'button',className:'cta',textContent:'+ Baris',onclick:()=>{if(D.list.length>=LIMIT)return alert(`Maksimal ${LIMIT} baris.`);D.list.push({id:uid(),pl:s.pl,title:'',date:today()});save();s.q='';s.limit=50;again();setTimeout(()=>$('#pane_postingan tbody tr input.c-title')?.focus(),50)}}),
      el('button',{type:'button',textContent:'Tempel dari spreadsheet',onclick:()=>pasteDialog(s.pl,again)}),
      nAuto?el('span',{className:'muted autonote',textContent:`${nAuto} baris otomatis dari proyek (↗)`}):''),
    mine.length?el('div',{className:'tablewrap'},tb):empty(total?'Tidak ada yang cocok.':`Belum ada data ${PN[s.pl]}. Klik "+ Baris" atau tempel dari spreadsheet.`),
    mine.length>s.limit?el('p',{className:'center'},el('button',{type:'button',textContent:`Tampilkan semua (${mine.length})`,onclick:()=>{s.limit=1e9;again()}})):'');
};

// ===== analitik per platform =====
const DAYS=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const avg=a=>a.length?sum(a,x=>x)/a.length:0;
const median=a=>{const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length?(s.length%2?s[m]:(s[m-1]+s[m])/2):0};
function analyse(pl,rows){
  const L=[],w=rows.filter(r=>r.views>0),n=rows.length;
  if(!n)return L;
  if(!w.length)return['Belum ada data View, jadi analisa belum bisa dihitung. Isi kolom View dulu.'];
  const V=w.map(r=>r.views),av=avg(V),md=median(V),best=w.slice().sort((a,b)=>b.views-a.views)[0],worst=w.slice().sort((a,b)=>a.views-b.views)[0];
  L.push(`Rata-rata ${num(av)} view per postingan (median ${num(md)}) dari ${w.length} postingan yang ada data View-nya.`);
  L.push(`Terbaik: "${best.title}" (${tanggal(best.date)}) dengan ${num(best.views)} view, ${(best.views/av).toFixed(1).replace('.',',')}x rata-rata. Terendah: "${worst.title}" dengan ${num(worst.views)} view.`);
  const tv=sum(w,r=>r.views);
  L.push(`Engagement rate rata-rata ${pct(sum(w,inter),tv)}. Like ${pct(sum(w,r=>r.likes),tv)}, komen ${pct(sum(w,r=>r.comments),tv,2)}, share ${pct(sum(w,r=>r.shares),tv)}${pl==='tiktok'?`, save ${pct(sum(w,r=>r.saves),tv)}`:pl==='instagram'?`, save ${pct(sum(w,r=>r.saves),tv)}, posting ulang ${pct(sum(w,r=>r.pu),tv,2)}`:`, repost ${pct(sum(w,r=>r.reposts),tv)}`} dari total view.`);
  if(pl==='instagram'){const rr=w.filter(r=>r.reach>0);if(rr.length){const vv=sum(rr,r=>r.views),re=sum(rr,r=>r.reach);L.push(`Jangkauan: ${num(re)} akun dari ${num(vv)} tayangan, tiap akun rata-rata melihat ${(vv/re).toFixed(2).replace('.',',')}x. Semakin dekat ke 1x, semakin banyak orang baru yang terjangkau.`)}
    const pv=rows.filter(r=>r.visits>0);if(pv.length){const vi=sum(pv,r=>r.visits),fo=sum(pv,r=>r.follow),vw=sum(pv,r=>r.views),bp=pv.slice().sort((a,b)=>b.visits-a.visits)[0];L.push(`Kunjungan profil ${num(vi)} (${pct(vi,vw,2)} dari tayangan). ${fo?`Dari kunjungan itu ${pct(fo,vi)} jadi new follower. `:''}Terbanyak dari "${bp.title}" (${num(bp.visits)}).`)}
    const sr=w.filter(r=>r.sFeed!=null||r.sStory!=null||r.sProf!=null||r.sExp!=null);if(sr.length>=1){const sv=k=>sum(sr,r=>(r[k]||0)*r.views)/Math.max(1,sum(sr,r=>r.views)),S=[['Kabar',sv('sFeed')],['Cerita',sv('sStory')],['Profil',sv('sProf')],['Jelajahi',sv('sExp')]].sort((a,b)=>b[1]-a[1]);L.push(`Sumber tayangan terbesar: ${S[0][0]} (${S[0][1].toFixed(1).replace('.',',')}%), lalu ${S[1][0]} (${S[1][1].toFixed(1).replace('.',',')}%). Jelajahi hanya ${sv('sExp').toFixed(1).replace('.',',')}%${sv('sExp')<5?', jadi sebagian besar penonton masih dari pengikut sendiri.':'.'}`)}
    const rp2=w.filter(r=>r.pu>0);if(rp2.length>=2){const b2=rp2.slice().sort((a,b)=>b.pu-a.pu)[0];L.push(`Posting ulang terbanyak: "${b2.title}" (${num(b2.pu)} PU). Postingan yang banyak di-repost cenderung jangkauannya melebar ke akun baru.`)}}
  if(pl==='threads'){const au=w.filter(r=>r.audience>0);if(au.length)L.push(`Pemirsa rata-rata ${num(avg(au.map(r=>r.audience)))} per postingan; tiap pemirsa rata-rata melihat ${(sum(au,r=>r.views)/sum(au,r=>r.audience)).toFixed(2).replace('.',',')}x.`)}
  const chrono=w.slice().sort((a,b)=>a.date.localeCompare(b.date));
  if(chrono.length>=8){const k=Math.min(5,chrono.length>>1),a=avg(chrono.slice(-k).map(r=>r.views)),b=avg(chrono.slice(-2*k,-k).map(r=>r.views));
    if(b)L.push(`Tren: ${k} postingan terakhir rata-rata ${num(a)} view, ${a>=b?'naik':'turun'} ${Math.abs(Math.round((a-b)/b*100))}% dibanding ${k} sebelumnya (${num(b)}).`)}
  const byDay=DAYS.map((_,i)=>w.filter(r=>new Date(r.date+'T00:00:00Z').getUTCDay()===i)).map((a,i)=>({d:DAYS[i],n:a.length,v:avg(a.map(r=>r.views))})).filter(x=>x.n>=2).sort((a,b)=>b.v-a.v);
  if(w.length>=8&&byDay.length>=2)L.push(`Hari upload terbaik: ${byDay[0].d} (rata-rata ${num(byDay[0].v)} view dari ${byDay[0].n} postingan). Terlemah: ${byDay.at(-1).d} (${num(byDay.at(-1).v)}).`);
  if(pl==='tiktok'){const h={};for(const r of w){if(!r.time)continue;const k=r.time.slice(0,2);(h[k]=h[k]||[]).push(r.views)}
    const hh=Object.entries(h).filter(([,a])=>a.length>=2).map(([k,a])=>({k,v:avg(a),n:a.length})).sort((a,b)=>b.v-a.v);
    if(hh.length>=2)L.push(`Jam post terbaik: sekitar pukul ${hh[0].k}.00 (rata-rata ${num(hh[0].v)} view dari ${hh[0].n} postingan).`)}
  const g={};for(const r of w){const k=r.title.trim().toLowerCase();(g[k]=g[k]||{t:r.title.trim(),a:[]}).a.push(r.views)}
  const gs=Object.values(g).filter(x=>x.a.length>=2).sort((a,b)=>avg(b.a)-avg(a.a));
  if(gs.length>=2)L.push(`Judul/tema yang diulang paling kuat: "${gs[0].t}" (${gs[0].a.length}x, rata-rata ${num(avg(gs[0].a))} view). Paling lemah: "${gs.at(-1).t}" (${num(avg(gs.at(-1).a))}).`);
  const top=w.slice().sort((a,b)=>b.views-a.views).slice(0,Math.max(1,Math.round(w.length/4))),rest=w.filter(r=>!top.includes(r));
  if(rest.length)L.push(`25% postingan teratas rata-rata ${num(avg(top.map(r=>r.views)))} view, ${(avg(top.map(r=>r.views))/Math.max(1,avg(rest.map(r=>r.views)))).toFixed(1).replace('.',',')}x lipat sisanya (${num(avg(rest.map(r=>r.views)))}). Ambil pola judul dari kelompok ini.`);
  const fl=rows.filter(r=>r.follow>0);
  if(fl.length){const bf=fl.slice().sort((a,b)=>b.follow-a.follow)[0];L.push(`New follower total ${num(sum(rows,r=>r.follow))}. Terbanyak dari "${bf.title}" (+${num(bf.follow)}).`)}
  const pr=rows.filter(r=>r.pq>0||r.pay>0);
  if(pr.length)L.push(`${pr.length} postingan dipromosikan, total biaya ${rp(sum(pr,r=>r.pay))}${sum(pr,r=>r.pay)&&sum(pr,r=>r.follow)?`, sekitar ${rp(sum(pr,r=>r.pay)/Math.max(1,sum(pr,r=>r.follow)))} per new follower`:''}.`);
  return L;
}
function srcBars(rows){
  const sr=rows.filter(r=>r.views>0&&['sFeed','sStory','sProf','sExp'].some(k=>r[k]!=null));if(!sr.length)return[];
  const tv=Math.max(1,sum(sr,r=>r.views)),v=k=>sum(sr,r=>(r[k]||0)*r.views)/tv;
  return[el('h3',{className:'ch',textContent:'Sumber tayangan (rata-rata)'}),el('div',{className:'hbars'},...[['sFeed','Kabar'],['sStory','Cerita'],['sProf','Profil'],['sExp','Jelajahi']].map(([k,l])=>el('div',{className:'hb'},el('span',{textContent:l}),el('div',{className:'bar'},el('i',{style:`width:${v(k)}%;background:${PCOL.instagram}`})),el('b',{textContent:v(k).toFixed(1).replace('.',',')+'%'}))))]}
function barChart(pl,rows){
  const data=rows.filter(r=>r.date).sort((a,b)=>a.date.localeCompare(b.date)).slice(-40);
  const W=720,H=190,pad=34,top=Math.max(1,...data.map(r=>r.views||0)),bw=(W-pad)/Math.max(1,data.length);
  const svg=svgEl('svg',{viewBox:`0 0 ${W} ${H+24}`,class:'svgchart',role:'img','aria-label':`Views per postingan ${PN[pl]}`});
  svg.append(svgEl('line',{x1:pad,x2:W,y1:H,y2:H,stroke:'#d8d3c2'}),svgEl('text',{x:0,y:12,class:'ax'},num(top)));
  const av=avg(data.filter(r=>r.views).map(r=>r.views));
  data.forEach((r,i)=>{const h=(H-18)*(r.views||0)/top;const w=Math.min(bw*.7,30);svg.append(svgEl('rect',{x:pad+i*bw+(bw-w)/2,y:H-h,width:w,height:Math.max(h,0),fill:PCOL[pl],rx:2},svgEl('title',{},`${r.title} · ${tanggal(r.date)}: ${num(r.views)} view`)))});
  if(av){const y=H-(H-18)*av/top;svg.append(svgEl('line',{x1:pad,x2:W,y1:y,y2:y,stroke:'#b3261e','stroke-dasharray':'4 4'}),svgEl('text',{x:W,y:y-4,class:'ax','text-anchor':'end',fill:'#b3261e'},'rata-rata '+num(av)))}
  if(data.length)svg.append(svgEl('text',{x:pad,y:H+16,class:'ax'},tanggal(data[0].date)),svgEl('text',{x:W,y:H+16,class:'ax','text-anchor':'end'},tanggal(data.at(-1).date)));
  return svg;
}
function compBars(pl,rows){
  const defs=pl==='threads'?[['likes','Like'],['comments','Balasan'],['reposts','Repost'],['shares','Share'],['follow','Mengikuti']]:pl==='instagram'?[['likes','Like'],['comments','Komen'],['pu','PU (posting ulang)'],['shares','Share'],['saves','Save'],['follow','New follower'],['visits','Kunj. profil']]:[['likes','Like'],['comments','Komen'],['shares','Share'],['saves','Save'],['follow','New follower']];
  const vals=defs.map(([k,l])=>[l,sum(rows,r=>r[k])]),mx=Math.max(1,...vals.map(v=>v[1]));
  return el('div',{className:'hbars'},...vals.map(([l,v])=>el('div',{className:'hb'},el('span',{textContent:l}),el('div',{className:'bar'},el('i',{style:`width:${v/mx*100}%;background:${PCOL[pl]}`})),el('b',{textContent:num(v)}))));
}
Z.views.analitik=()=>{
  const root=pane('analitik'),s=ui.ana;if(!s.range||typeof s.range==='number')s.range='all';
  const D=pdoc(),t=today(),from=s.range==='all'?'0000-01-01':addDays(t,-(+s.range)+1);
  const pls=PLATS.filter(([k])=>s.pl==='all'||k===s.pl);
  const rowsOf=k=>D.list.filter(r=>r.pl===k&&r.date&&r.date>=from&&r.date<=t);
  const all=pls.flatMap(([k])=>rowsOf(k));
  const tiles=el('div',{className:'tiles'},tile('Postingan',num(all.length),'dalam periode',true),tile('Total view',num(sum(all,r=>r.views)),`rata-rata ${num(avg(all.filter(r=>r.views).map(r=>r.views)))} / post`),
    tile('Interaksi',num(sum(all,inter)),'like+komen+share+save+PU'),tile('Engagement rate',pct(sum(all.filter(r=>r.views),inter),sum(all,r=>r.views)),`+${num(sum(all,r=>r.follow))} follower`));
  const secs=pls.map(([k,l])=>{const rows=rowsOf(k),an=analyse(k,rows);
    return el('section',{className:'card2 pl'},el('div',{className:'phead2'},el('div',{},el('h2',{},el('i',{className:'dot',style:`background:${PCOL[k]}`}),l),el('p',{textContent:`${rows.length} postingan · ${num(sum(rows,r=>r.views))} view · ER ${pct(sum(rows.filter(r=>r.views),inter),sum(rows,r=>r.views))}`}))),
      rows.length?el('div',{},el('h3',{className:'ch',textContent:'View per postingan (40 terakhir)'}),el('div',{className:'chart'},barChart(k,rows)),
        el('h3',{className:'ch',textContent:'Total interaksi'}),compBars(k,rows),...(k==='instagram'?srcBars(rows):[]),
        el('h3',{className:'ch',textContent:'Analisa'}),el('ul',{className:'insights'},...an.map(x=>el('li',{textContent:x})))):
        empty(`Belum ada data ${l} di periode ini. Isi lewat menu Postingan.`))});
  root.replaceChildren(head('Analitik','Grafik batang dan analisa per platform dari proyek yang sudah diupload dan data yang kamu input manual.',
      seg([['all','Semua'],...PLATS],s.pl,v=>{s.pl=v;Z.views.analitik()}),
      seg([['7','7 hari'],['30','30 hari'],['90','3 bulan'],['365','1 tahun'],['all','Semua']],String(s.range),v=>{s.range=v;Z.views.analitik()},'sm')),tiles,...secs);
};

// ===== audiens =====
const aud=()=>{const d=Store.sysGet('audiens',{log:[]});d.log=Array.isArray(d.log)?d.log:[];return d};
Z.views.audiens=()=>{
  const root=pane('audiens'),d=aud(),log=d.log.slice().sort((a,b)=>a.date.localeCompare(b.date));
  const latest=pl=>log.filter(x=>x.pl===pl).slice(-1)[0];
  const ago=(pl,n)=>{const c=addDays(today(),-n);return log.filter(x=>x.pl===pl&&x.date<=c).slice(-1)[0]};
  const total=PLATS.reduce((t,[k])=>t+(latest(k)?.count||0),0);
  const tiles=el('div',{className:'tiles'},tile('Total pengikut',num(total),'gabungan semua platform',true),
    ...PLATS.map(([k,l])=>{const c=latest(k),o=ago(k,30);return tile(l,c?num(c.count):'-',c?(o?`${c.count>=o.count?'+':''}${num(c.count-o.count)} dalam 30 hari`:`per ${tanggal(c.date)}`):'belum dicatat')}));
  // grafik garis
  const W=720,H=200,pad=40,svg=svgEl('svg',{viewBox:`0 0 ${W} ${H+24}`,class:'svgchart',role:'img','aria-label':'Pertumbuhan pengikut'});
  if(log.length){
    const d0=dayNum(log[0].date),d1=Math.max(dayNum(log.at(-1).date),d0+1),mx=Math.max(1,...log.map(x=>x.count)),mn=Math.min(...log.map(x=>x.count)),lo=mn>mx*.8?Math.floor(mn*.95):0;
    const X=s=>pad+(dayNum(s)-d0)/(d1-d0)*(W-pad-8),Y=c=>H-8-(c-lo)/Math.max(1,mx-lo)*(H-28);
    svg.append(svgEl('line',{x1:pad,x2:W,y1:H,y2:H,stroke:'#d8d3c2'}),svgEl('text',{x:0,y:12,class:'ax'},num(mx)),svgEl('text',{x:0,y:H,class:'ax'},num(lo)),
      svgEl('text',{x:pad,y:H+16,class:'ax'},tanggal(log[0].date)),svgEl('text',{x:W,y:H+16,class:'ax','text-anchor':'end'},tanggal(log.at(-1).date)));
    for(const [k] of PLATS){const pts=log.filter(x=>x.pl===k);if(!pts.length)continue;
      svg.append(svgEl('polyline',{points:pts.map(x=>`${X(x.date)},${Y(x.count)}`).join(' '),fill:'none',stroke:PCOL[k],'stroke-width':2.5,'stroke-linejoin':'round'}));
      for(const x of pts)svg.append(svgEl('circle',{cx:X(x.date),cy:Y(x.count),r:3.5,fill:PCOL[k]},svgEl('title',{},`${PN[k]} ${tanggal(x.date)}: ${num(x.count)}`)))}
  }
  const fp=el('select',{},...PLATS.map(([k,l])=>el('option',{value:k,textContent:l}))),fd=el('input',{type:'date',value:today()}),fc=el('input',{type:'number',min:0,inputMode:'numeric',placeholder:'Jumlah pengikut'});
  const add=()=>{const c=Math.round(Number(fc.value));if(!Number.isFinite(c)||c<0||fc.value==='')return fc.focus();
    const x=aud();x.log=x.log.filter(e=>!(e.pl===fp.value&&e.date===fd.value));x.log.push({id:uid(),date:fd.value||today(),pl:fp.value,count:c});Store.sysSet('audiens',x);Z.views.audiens()};
  fc.onkeydown=e=>{if(e.key==='Enter')add()};
  const rows=log.slice().reverse().map(x=>el('tr',{},el('td',{textContent:tanggal(x.date)}),el('td',{},el('i',{className:'dot',style:`background:${PCOL[x.pl]}`}),PN[x.pl]),el('td',{className:'n',textContent:num(x.count)}),
    el('td',{},el('button',{type:'button',textContent:'Hapus',onclick:()=>{const y=aud();y.log=y.log.filter(e=>e.id!==x.id);Store.sysSet('audiens',y);Z.views.audiens()}}))));
  root.replaceChildren(head('Audiens','Catat jumlah pengikut tiap platform secara berkala untuk melihat pertumbuhannya.'),tiles,
    el('section',{className:'card2'},el('h2',{textContent:'Pertumbuhan pengikut'}),log.length?el('div',{className:'chart'},svg):empty('Belum ada catatan. Tambah jumlah pengikut di bawah.'),
      el('div',{className:'legend'},...PLATS.map(([k,l])=>el('span',{},el('i',{style:`background:${PCOL[k]}`}),l)))),
    el('section',{className:'card2'},el('h2',{textContent:'Catat pengikut'}),el('div',{className:'inlineform'},fp,fd,fc,el('button',{type:'button',className:'primary',textContent:'Tambah',onclick:add})),
      rows.length?el('div',{className:'tablewrap'},el('table',{className:'mtable'},el('thead',{},el('tr',{},...['Tanggal','Platform','Pengikut',''].map(t=>el('th',{textContent:t})))),el('tbody',{},...rows))):''));
};

// ===== rate card =====
const rates=()=>{const d=Store.sysGet('rates',{});return{biz:{name:'',contact:'',bank:'',...(d.biz||{})},items:Array.isArray(d.items)?d.items:[]}};
const SAMPLE=[['Carousel Instagram (12 slide)','instagram','Desain + caption + 1x posting'],['Video TikTok 1:1','tiktok','Konten zodiak 1 video + caption'],['Thread rangkuman','threads','Satu thread per zodiak'],['Paket 3 platform','instagram','Instagram + TikTok + Threads, satu tema']];
function rateDialog(it){
  const n=it||{id:uid(),name:'',platform:'instagram',desc:'',price:0},d=dlg('');
  const name=el('input',{value:n.name,placeholder:'Contoh: Carousel Instagram'}),pl=el('select',{},...PLATS.map(([k,l])=>el('option',{value:k,textContent:l,selected:k===n.platform})),el('option',{value:'lain',textContent:'Lainnya',selected:n.platform==='lain'})),
    desc=el('input',{value:n.desc,placeholder:'Isi layanan'}),price=el('input',{type:'number',min:0,inputMode:'numeric',value:n.price||''});
  d.append(el('h2',{textContent:it?'Ubah layanan':'Layanan baru'}),el('div',{className:'vstack'},field('Nama layanan',name),field('Platform',pl),field('Keterangan',desc),field('Harga (Rp)',price)),
    el('div',{className:'row'},close(d),el('button',{type:'button',className:'primary',textContent:'Simpan',onclick:()=>{
      if(!name.value.trim())return name.focus();
      const r=rates(),o={id:n.id,name:name.value.trim().slice(0,80),platform:pl.value,desc:desc.value.trim().slice(0,160),price:Math.max(0,Math.round(Number(price.value)||0))};
      const i=r.items.findIndex(x=>x.id===n.id);i<0?r.items.push(o):r.items[i]=o;Store.sysSet('rates',r);d.close();Z.views.ratecard()}})));
}
const rateText=r=>[r.biz.name||'Rate card','',...r.items.map(i=>`• ${i.name}${i.desc?' ('+i.desc+')':''}: ${rp(i.price)}`),'',r.biz.contact?'Kontak: '+r.biz.contact:''].join('\n').trim();
Z.views.ratecard=()=>{
  const root=pane('ratecard'),r=rates();
  const save=()=>Store.sysSet('rates',r);
  const bi=(k,l,ph)=>{const i=el('input',{value:r.biz[k],placeholder:ph});i.onchange=()=>{r.biz[k]=i.value.trim().slice(0,200);save()};return field(l,i)};
  const rows=r.items.map(i=>el('tr',{},el('td',{className:'pn'},i.name,el('small',{textContent:i.desc})),el('td',{},el('i',{className:'dot',style:`background:${PCOL[i.platform]||'#999'}`}),PN[i.platform]||'Lainnya'),el('td',{className:'n',textContent:rp(i.price)}),
    el('td',{className:'acts'},el('button',{type:'button',textContent:'Ubah',onclick:()=>rateDialog(i)}),el('button',{type:'button',textContent:'Hapus',onclick:()=>{if(!confirm(`Hapus "${i.name}"?`))return;r.items=r.items.filter(x=>x.id!==i.id);save();Z.views.ratecard()}}))));
  root.replaceChildren(head('Rate card','Daftar harga layananmu untuk brand / endorse.',
      el('button',{type:'button',textContent:'Salin teks',onclick:async e=>{await copy(rateText(r));e.target.textContent='Tersalin ✓';setTimeout(()=>e.target.textContent='Salin teks',1500)}}),
      el('button',{type:'button',textContent:'Cetak',onclick:()=>printHtml(rateSheet(r))}),
      el('button',{type:'button',className:'cta',textContent:'Tambah layanan',onclick:()=>rateDialog()})),
    el('section',{className:'card2'},el('h2',{textContent:'Profil usaha'}),el('div',{className:'grid3'},bi('name','Nama / brand','ZodiakTalk'),bi('contact','Kontak','Email / WhatsApp'),bi('bank','Rekening pembayaran','BCA 123456 a.n. …'))),
    rows.length?el('div',{className:'tablewrap'},el('table',{className:'mtable'},el('thead',{},el('tr',{},...['Layanan','Platform','Harga',''].map(t=>el('th',{textContent:t})))),el('tbody',{},...rows))):
      el('section',{className:'card2'},empty('Belum ada layanan.'),el('button',{type:'button',textContent:'Isi contoh layanan',onclick:()=>{r.items=SAMPLE.map(([name,platform,desc])=>({id:uid(),name,platform,desc,price:0}));save();Z.views.ratecard()}})));
};
function rateSheet(r){
  return el('div',{className:'sheet'},el('h1',{textContent:r.biz.name||'Rate card'}),el('p',{textContent:'Rate card'}),
    el('table',{className:'mtable'},el('thead',{},el('tr',{},el('th',{textContent:'Layanan'}),el('th',{textContent:'Platform'}),el('th',{className:'n',textContent:'Harga'}))),
      el('tbody',{},...r.items.map(i=>el('tr',{},el('td',{},i.name,el('small',{textContent:i.desc})),el('td',{textContent:PN[i.platform]||'Lainnya'}),el('td',{className:'n',textContent:rp(i.price)}))))),
    r.biz.contact?el('p',{textContent:'Kontak: '+r.biz.contact}):'',r.biz.bank?el('p',{textContent:'Pembayaran: '+r.biz.bank}):'');
}
function printHtml(node){const a=$('#printArea');a.replaceChildren(node);document.body.classList.add('printing');
  const done=()=>{document.body.classList.remove('printing');a.replaceChildren();removeEventListener('afterprint',done)};
  addEventListener('afterprint',done);setTimeout(()=>print(),50)}

// ===== invoice =====
const invDoc=()=>{const d=Store.sysGet('invoice',{});return{seq:Number(d.seq)||0,list:Array.isArray(d.list)?d.list:[]}};
const invTotal=i=>{const sub=sum(i.items,x=>x.qty*x.price),tax=Math.round(sub*(i.tax||0)/100);return{sub,tax,total:sub+tax}};
const ST=[['draf','Draf'],['terkirim','Terkirim'],['lunas','Lunas']];
const late=i=>i.status==='terkirim'&&i.due&&i.due<today();
function invDialog(inv){
  const doc=invDoc(),isNew=!inv,n=inv?JSON.parse(JSON.stringify(inv)):{id:uid(),no:`INV-${new Date().getFullYear()}-${String(doc.seq+1).padStart(3,'0')}`,client:'',date:today(),due:addDays(today(),14),status:'draf',items:[{desc:'',qty:1,price:0}],tax:0,notes:''};
  const d=dlg('wide invd'),client=el('input',{value:n.client,placeholder:'Nama brand / klien'}),no=el('input',{value:n.no}),date=el('input',{type:'date',value:n.date}),due=el('input',{type:'date',value:n.due}),
    tax=el('input',{type:'number',min:0,max:100,value:n.tax||0}),notes=el('textarea',{rows:2,value:n.notes,placeholder:'Catatan / info pembayaran'});
  if(!n.notes&&rates().biz.bank)notes.value='Pembayaran: '+rates().biz.bank;
  const list=el('div',{className:'lines'}),tot=el('div',{className:'totals'});
  const calc=()=>{const t=invTotal({items:n.items,tax:Number(tax.value)||0});tot.replaceChildren(el('div',{},'Subtotal',el('b',{textContent:rp(t.sub)})),el('div',{},`Pajak ${Number(tax.value)||0}%`,el('b',{textContent:rp(t.tax)})),el('div',{className:'gt'},'Total',el('b',{textContent:rp(t.total)})))};
  const draw=()=>{list.replaceChildren(...n.items.map((x,i)=>{
    const ds=el('input',{value:x.desc,placeholder:'Deskripsi'}),q=el('input',{type:'number',min:1,value:x.qty,className:'q'}),pr=el('input',{type:'number',min:0,value:x.price||'',placeholder:'Harga',className:'pr'});
    ds.oninput=()=>x.desc=ds.value;q.oninput=()=>{x.qty=Math.max(1,Number(q.value)||1);calc()};pr.oninput=()=>{x.price=Math.max(0,Number(pr.value)||0);calc()};
    return el('div',{className:'line'},ds,q,pr,el('button',{type:'button',textContent:'✕','aria-label':'Hapus baris',onclick:()=>{n.items.splice(i,1);if(!n.items.length)n.items.push({desc:'',qty:1,price:0});draw()}}))}));calc()};
  tax.oninput=calc;draw();
  const rc=rates().items,pick=el('select',{},el('option',{value:'',textContent:'+ Dari rate card'}),...rc.map(i=>el('option',{value:i.id,textContent:`${i.name} (${rp(i.price)})`})));
  pick.onchange=()=>{const i=rc.find(x=>x.id===pick.value);if(i){if(n.items.length===1&&!n.items[0].desc&&!n.items[0].price)n.items=[];n.items.push({desc:i.name,qty:1,price:i.price});draw()}pick.value=''};
  const grab=()=>{n.client=client.value.trim().slice(0,100);n.no=no.value.trim().slice(0,40)||n.no;n.date=date.value||today();n.due=due.value||'';n.tax=Math.min(100,Math.max(0,Number(tax.value)||0));n.notes=notes.value.slice(0,400);n.items=n.items.filter(x=>x.desc.trim()||x.price).map(x=>({desc:x.desc.slice(0,160),qty:x.qty,price:x.price}));if(!n.items.length)n.items=[{desc:'',qty:1,price:0}]};
  const store=()=>{if(!client.value.trim()){client.focus();return false}grab();const D=invDoc();const i=D.list.findIndex(x=>x.id===n.id);if(i<0){D.list.push(n);D.seq++}else D.list[i]=n;Store.sysSet('invoice',D);return true};
  d.append(el('h2',{textContent:isNew?'Invoice baru':'Ubah invoice'}),el('div',{className:'grid2'},field('Klien',client),field('No. invoice',no),field('Tanggal',date),field('Jatuh tempo',due)),
    el('h3',{className:'ch',textContent:'Item'}),list,el('div',{className:'row'},el('button',{type:'button',textContent:'+ Baris',onclick:()=>{n.items.push({desc:'',qty:1,price:0});draw()}}),rc.length?pick:''),
    el('div',{className:'grid2'},field('Pajak (%)',tax),tot),field('Catatan',notes),
    el('div',{className:'row'},close(d),el('button',{type:'button',textContent:'Cetak / PDF',onclick:()=>{if(store()){printHtml(invSheet(n));Z.views.invoice()}}}),el('button',{type:'button',className:'primary',textContent:'Simpan',onclick:()=>{if(store()){d.close();Z.views.invoice()}}})));
}
function invSheet(i){const t=invTotal(i),r=rates();
  return el('div',{className:'sheet'},el('div',{className:'sh'},el('div',{},el('h1',{textContent:r.biz.name||'Invoice'}),el('p',{textContent:r.biz.contact||''})),el('div',{className:'r'},el('h2',{textContent:'INVOICE'}),el('p',{textContent:i.no}))),
    el('p',{},'Kepada: ',el('b',{textContent:i.client})),el('p',{textContent:`Tanggal: ${tanggal(i.date)}${i.due?' · Jatuh tempo: '+tanggal(i.due):''}`}),
    el('table',{className:'mtable'},el('thead',{},el('tr',{},el('th',{textContent:'Deskripsi'}),el('th',{className:'n',textContent:'Qty'}),el('th',{className:'n',textContent:'Harga'}),el('th',{className:'n',textContent:'Jumlah'}))),
      el('tbody',{},...i.items.map(x=>el('tr',{},el('td',{textContent:x.desc}),el('td',{className:'n',textContent:x.qty}),el('td',{className:'n',textContent:rp(x.price)}),el('td',{className:'n',textContent:rp(x.qty*x.price)}))))),
    el('div',{className:'totals r'},el('div',{},'Subtotal',el('b',{textContent:rp(t.sub)})),i.tax?el('div',{},`Pajak ${i.tax}%`,el('b',{textContent:rp(t.tax)})):'',el('div',{className:'gt'},'Total',el('b',{textContent:rp(t.total)}))),
    i.notes?el('p',{className:'pre',textContent:i.notes}):'');
}
Z.views.invoice=()=>{
  const root=pane('invoice'),s=ui.inv,D=invDoc(),all=D.list.slice().sort((a,b)=>b.date.localeCompare(a.date)||b.no.localeCompare(a.no));
  const T=a=>sum(a,i=>invTotal(i).total),lunas=all.filter(i=>i.status==='lunas'),open=all.filter(i=>i.status==='terkirim'),tl=open.filter(late);
  const rows=all.filter(i=>s.st==='all'||(s.st==='terlambat'?late(i):i.status===s.st)).map(i=>{
    const sel=el('select',{},...ST.map(([v,l])=>el('option',{value:v,textContent:l,selected:v===i.status})));
    sel.onchange=()=>{const x=invDoc(),y=x.list.find(e=>e.id===i.id);if(y){y.status=sel.value;Store.sysSet('invoice',x)}Z.views.invoice()};
    return el('tr',{},el('td',{className:'pn'},el('button',{className:'linklike',textContent:i.no,onclick:()=>invDialog(i)}),el('small',{textContent:i.client})),
      el('td',{textContent:tanggal(i.date)}),el('td',{textContent:i.due?tanggal(i.due):'-'}),el('td',{className:'n',textContent:rp(invTotal(i).total)}),
      el('td',{},sel,late(i)?el('small',{className:'warn',textContent:'Terlambat'}):''),
      el('td',{className:'acts'},el('button',{type:'button',textContent:'Cetak',onclick:()=>printHtml(invSheet(i))}),el('button',{type:'button',textContent:'Hapus',onclick:()=>{if(!confirm(`Hapus ${i.no}?`))return;const x=invDoc();x.list=x.list.filter(e=>e.id!==i.id);Store.sysSet('invoice',x);Z.views.invoice()}})))});
  root.replaceChildren(head('Invoice','Tagihan untuk brand / endorse. Data tersimpan otomatis.',el('button',{type:'button',className:'cta',textContent:'Buat invoice',onclick:()=>invDialog()})),
    el('div',{className:'tiles'},tile('Total ditagih',rp(T(all.filter(i=>i.status!=='draf'))),`${all.filter(i=>i.status!=='draf').length} invoice`,true),tile('Lunas',rp(T(lunas)),`${lunas.length} invoice`),tile('Belum dibayar',rp(T(open)),`${open.length} invoice`),tile('Terlambat',rp(T(tl)),`${tl.length} invoice`)),
    el('div',{className:'mbar'},seg([['all','Semua'],...ST,['terlambat','Terlambat']],s.st,v=>{s.st=v;Z.views.invoice()},'sm')),
    rows.length?el('div',{className:'tablewrap'},el('table',{className:'mtable'},el('thead',{},el('tr',{},...['Invoice','Tanggal','Jatuh tempo','Total','Status',''].map(t=>el('th',{textContent:t})))),el('tbody',{},...rows))):empty(all.length?'Tidak ada invoice di filter ini.':'Belum ada invoice. Klik "Buat invoice".'));
};

// ===== menu Lainnya (mobile) =====
$('#moreBtn')?.addEventListener('click',()=>$('#moreDialog').showModal());
$('#moreDialog')?.addEventListener('click',e=>{if(e.target.closest('a,button.ideasBtn,button.newBtn,button.logout')||e.target.matches('[data-close]'))$('#moreDialog').close()});
addEventListener('hashchange',()=>$('#moreDialog')?.close());
// render ulang halaman aktif bila modul dimuat setelah route pertama
if(Z.views[document.body.dataset.view]) Z.refresh();
})();

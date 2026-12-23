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

// ===== data postingan =====
function posts(){
  const out=[];
  for(const p of Store.all()){const u=upsOf(p);
    for(const [pl] of PLATS){const r=u[pl],n=Z.upCount(u,pl);
      if(!r.date&&!n) continue;
      out.push({id:p.id,name:p.name,pl,date:r.date,link:r.link,n,done:n===12,m:r.metrics||{}})}}
  return out.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
}
const inter=m=>(m.likes||0)+(m.comments||0)+(m.shares||0)+(m.saves||0);
const er=m=>m.views?inter(m)/m.views*100:null;
const erT=m=>{const v=er(m);return v==null?'-':v.toFixed(1).replace('.',',')+'%'};

function metricDialog(r){
  const inp={};const d=dlg('');
  const form=el('div',{className:'vstack'});
  for(const [k,l] of [['views','Views / tayangan'],['likes','Suka'],['comments','Komentar'],['shares','Bagikan'],['saves','Simpan']]){
    inp[k]=el('input',{type:'number',min:0,inputMode:'numeric',value:r.m[k]||''});form.append(field(l,inp[k]))}
  d.append(el('h2',{textContent:`Metrik ${PN[r.pl]}`}),el('p',{className:'muted',textContent:r.name}),form,
    el('div',{className:'row'},close(d),el('button',{type:'button',className:'primary',textContent:'Simpan',onclick:()=>{
      const p=Store.get(r.id);if(!p)return d.close();
      const ups=JSON.parse(JSON.stringify(p.ups||{}));ups[r.pl]=ups[r.pl]||{date:r.date,link:r.link,signs:{}};
      const m={};for(const k in inp)m[k]=Math.max(0,Math.round(Number(inp[k].value)||0));
      ups[r.pl].metrics=m;Store.update(r.id,{ups},false);d.close();Z.refresh()}})));
}

Z.views.postingan=()=>{
  const root=pane('postingan'),s=ui.post,all=posts();
  const rows=all.filter(r=>(s.pl==='all'||r.pl===s.pl)&&r.name.toLowerCase().includes(s.q.toLowerCase()));
  const q=el('input',{type:'search',placeholder:'Cari proyek…',value:s.q});
  q.oninput=()=>{s.q=q.value;Z.views.postingan();const n=$('#pane_postingan input[type=search]');n.focus();n.setSelectionRange(99,99)};
  const tb=el('table',{className:'mtable'},el('thead',{},el('tr',{},...['Proyek','Platform','Tanggal','Views','Suka','Komentar','Bagikan','Simpan','ER',''].map(t=>el('th',{textContent:t})))));
  const tbody=el('tbody');
  for(const r of rows){
    tbody.append(el('tr',{},
      el('td',{className:'pn'},el('button',{className:'linklike',textContent:r.name,onclick:()=>Z.open_(r.id)})),
      el('td',{},el('i',{className:'dot',style:`background:${PCOL[r.pl]}`}),PN[r.pl],el('small',{textContent:r.done?'12/12 zodiak':`${r.n}/12 zodiak`})),
      el('td',{textContent:r.date?tanggal(r.date):'-'}),
      ...['views','likes','comments','shares','saves'].map(k=>el('td',{className:'n',textContent:r.m[k]?num(r.m[k]):'-'})),
      el('td',{className:'n',textContent:erT(r.m)}),
      el('td',{},el('button',{type:'button',textContent:'Isi metrik',onclick:()=>metricDialog(r)}))));}
  tb.append(tbody);
  root.replaceChildren(head('Postingan','Semua konten yang sudah diupload, plus metriknya (diisi manual).',
      seg([['all','Semua'],...PLATS],s.pl,v=>{s.pl=v;Z.views.postingan()})),
    el('div',{className:'mbar'},q),
    rows.length?el('div',{className:'tablewrap'},tb):empty(all.length?'Tidak ada yang cocok.':'Belum ada postingan. Tandai proyek sebagai sudah diupload dulu di Proyek.'));
};

// ===== analitik =====
Z.views.analitik=()=>{
  const root=pane('analitik'),s=ui.ana,t=today(),from=addDays(t,-s.range+1),pfrom=addDays(from,-s.range);
  const all=posts().filter(r=>r.date&&(s.pl==='all'||r.pl===s.pl));
  const cur=all.filter(r=>r.date>=from&&r.date<=t), prev=all.filter(r=>r.date>=pfrom&&r.date<from);
  const V=a=>sum(a,r=>r.m.views), I=a=>sum(a,r=>inter(r.m));
  const delta=(c,p)=>p?`${c>=p?'+':''}${Math.round((c-p)/p*100)}% vs periode lalu`:'';
  const tiles=el('div',{className:'tiles'},
    tile('Postingan',num(cur.length),delta(cur.length,prev.length),true),
    tile('Views',num(V(cur)),delta(V(cur),V(prev))),
    tile('Interaksi',num(I(cur)),delta(I(cur),I(prev))),
    tile('Engagement rate',V(cur)?(I(cur)/V(cur)*100).toFixed(1).replace('.',',')+'%':'-','interaksi / views'));
  // grafik views per hari (batang bertumpuk per platform), digabung per minggu bila >31 hari
  const step=s.range>31?7:1, nb=Math.ceil(s.range/step), bins=Array.from({length:nb},()=>({instagram:0,tiktok:0,threads:0}));
  for(const r of cur){const i=Math.min(nb-1,Math.floor((dayNum(r.date)-dayNum(from))/step));bins[i][r.pl]+=r.m.views||0}
  const W=720,H=200,pad=30,top=Math.max(1,...bins.map(b=>b.instagram+b.tiktok+b.threads));
  const svg=svgEl('svg',{viewBox:`0 0 ${W} ${H+24}`,class:'svgchart',role:'img','aria-label':'Views per periode'});
  const bw=(W-pad)/nb;
  svg.append(svgEl('line',{x1:pad,x2:W,y1:H,y2:H,stroke:'#d8d3c2'}),svgEl('text',{x:0,y:12,class:'ax'},num(top)));
  bins.forEach((b,i)=>{let y=H;const x=pad+i*bw+bw*.15,w=bw*.7;
    for(const [k] of PLATS){const h=(H-16)*b[k]/top;if(!h)continue;y-=h;svg.append(svgEl('rect',{x,y,width:w,height:h,fill:PCOL[k],rx:2},svgEl('title',{},`${PN[k]}: ${num(b[k])} views`)))}});
  svg.append(svgEl('text',{x:pad,y:H+16,class:'ax'},tanggal(from)),svgEl('text',{x:W,y:H+16,class:'ax','text-anchor':'end'},tanggal(t)));
  const withM=cur.filter(r=>r.m.views).sort((a,b)=>b.m.views-a.m.views).slice(0,5);
  const top5=el('ol',{className:'toplist'},...withM.map(r=>el('li',{},el('button',{className:'linklike',textContent:r.name,onclick:()=>Z.open_(r.id)}),
    el('span',{textContent:`${PN[r.pl]} · ${num(r.m.views)} views · ER ${erT(r.m)}`}))));
  const per=el('div',{className:'tiles three'},...PLATS.map(([k,l])=>{const a=cur.filter(r=>r.pl===k);
    return tile(l,num(a.length)+' post',`${num(V(a))} views · ER ${V(a)?(I(a)/V(a)*100).toFixed(1).replace('.',',')+'%':'-'}`)}));
  root.replaceChildren(head('Analitik','Performa konten dari metrik yang kamu isi di menu Postingan.',
      seg([['all','Semua'],...PLATS],s.pl,v=>{s.pl=v;Z.views.analitik()}),
      seg([[7,'7 hari'],[30,'30 hari'],[90,'3 bulan'],[365,'1 tahun']].map(([v,l])=>[String(v),l]),String(s.range),v=>{s.range=+v;Z.views.analitik()},'sm')),
    tiles,
    el('section',{className:'card2'},el('h2',{textContent:'Views menurut tanggal upload'}),V(cur)?el('div',{className:'chart'},svg):empty('Belum ada views di periode ini. Isi metrik lewat menu Postingan.'),
      el('div',{className:'legend'},...PLATS.map(([k,l])=>el('span',{},el('i',{style:`background:${PCOL[k]}`}),l)))),
    el('section',{className:'card2'},el('h2',{textContent:'Postingan terbaik'}),withM.length?top5:empty('Belum ada data.')),
    per);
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

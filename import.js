// Pembaca .xlsx / .csv sederhana (tanpa layanan luar). Mendukung banyak lembar.
(function(){
const xml = s => new DOMParser().parseFromString(s,'application/xml');
const tags = (n,t) => Array.from(n.getElementsByTagNameNS('*',t));
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const MAX_XML = 6e6, MAX_SHEETS = 60;

async function readXlsxAll(file){
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const text = async p => {
    const f = zip.file(p); if(!f) return null;
    const s = await f.async('string');
    if(s.length > MAX_XML) throw new Error('Isi lembar terlalu besar');
    return s;
  };
  const richText = n => tags(n,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('');
  const ss = await text('xl/sharedStrings.xml');
  const shared = ss ? tags(xml(ss),'si').map(richText) : [];
  const sheets = [];
  const wb = await text('xl/workbook.xml'), rels = await text('xl/_rels/workbook.xml.rels');
  if(wb && rels){
    const relMap = Object.fromEntries(tags(xml(rels),'Relationship').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
    for(const s of tags(xml(wb),'sheet')){
      if(/hidden/i.test(s.getAttribute('state')||'')) continue;
      const t = relMap[s.getAttributeNS(NS_R,'id') || s.getAttribute('r:id')]; if(!t) continue;
      sheets.push({name:s.getAttribute('name')||'', path:t.startsWith('/')?t.slice(1):'xl/'+t.replace(/^\.?\//,'')});
    }
  }
  if(!sheets.length) sheets.push({name:'',path:'xl/worksheets/sheet1.xml'});
  const out = [];
  for(const sh of sheets.slice(0,MAX_SHEETS)){
    const sheet = await text(sh.path); if(!sheet) continue;
    const rows = tags(xml(sheet),'row').map(row=>{
      const r=[];
      tags(row,'c').forEach((c,i)=>{
        const ref=(c.getAttribute('r')||'').match(/^[A-Z]+/);
        const col=ref?[...ref[0]].reduce((a,ch)=>a*26+ch.charCodeAt(0)-64,0)-1:i;
        const type=c.getAttribute('t'), v=tags(c,'v')[0];
        r[col]= type==='s' ? shared[+v?.textContent]??'' : type==='inlineStr' ? richText(c) : v?.textContent??'';
      });
      return r;
    });
    out.push({name:sh.name, rows});
  }
  if(!out.length) throw new Error('Lembar Excel tidak ditemukan');
  return out;
}
function readCsv(s){
  s=s.replace(/^\uFEFF/,'');
  const head=s.split(/\r?\n/)[0], d=head.split(';').length>head.split(',').length?';':head.includes('\t')?'\t':',';
  const rows=[[]]; let cell='',q=false;
  for(let i=0;i<s.length;i++){const ch=s[i];
    if(q){ if(ch==='"'){ if(s[i+1]==='"'){cell+='"';i++;} else q=false; } else cell+=ch; }
    else if(ch==='"'&&!cell) q=true;
    else if(ch===d){rows.at(-1).push(cell);cell='';}
    else if(ch==='\n'){rows.at(-1).push(cell);cell='';rows.push([]);}
    else if(ch!=='\r') cell+=ch;
  }
  rows.at(-1).push(cell); return rows;
}
// Semua lembar: [{name, rows}]. CSV selalu satu lembar.
window.readWorkbook = async f => /\.csv$/i.test(f.name) ? [{name:'',rows:readCsv(await f.text())}] : readXlsxAll(f);
// Lembar pertama saja
window.readTable = async f => (await window.readWorkbook(f))[0].rows;
})();

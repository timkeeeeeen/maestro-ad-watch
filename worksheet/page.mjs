import {capture} from '../watch.js';
import {book,adURL} from './book.mjs';
const $=id=>document.getElementById(id);
const form=$('query'), submit=form.querySelector('button'), notice=$('notice'), save=$('save');
let current=null, excel=false, version=0;
const text=(type,value)=>{const node=document.createElement(type); node.textContent=value;return node;};
if (window.Office?.onReady) {
  Office.onReady(info=>{
    if (info.host===Office.HostType.Excel && Office.context.requirements.isSetSupported('ExcelApi','1.8')){
      excel=true;
      save.textContent='Open in a new workbook';
      $('filehint').textContent='Excel opens a separate workbook with Ads and Formats sheets. Your current workbook stays unchanged.';
    }
  });
}
function clear(){
  ++version; current=null; $('results').hidden=true;notice.textContent='';
  submit.disabled=false; submit.textContent='Preview ads';
}
form.addEventListener('input',clear);
form.addEventListener('change',clear);
form.addEventListener('submit',async e=>{
  e.preventDefault();clear();const token=version;
  const f=new FormData(form), names=['first','second'].map(k=>String(f.get(k)).trim());
  if(!names[0]){notice.textContent='Enter an advertiser name first.';return;}
  if(names[0]===names[1]){notice.textContent='Enter a different second name or leave it empty.';return;}
  const limit=Number(f.get('limit')), platform=f.get('platform');
  submit.textContent='Finding ads…';submit.disabled=true;
  try{
    const samples=await Promise.all(names.filter(Boolean).map(n=>capture(n,platform,limit)));
    if(version!==token)return;
    const empty=samples.filter(s=>s.ads.length===0);
    if(empty.length)throw Error('No results for '+empty.map(s=>s.filter.advertiser).join(' or ')+'. Check capitalization or try the other platform.');
    current=book(samples);
    $('stats').replaceChildren();$('examples').replaceChildren();
    const count=samples.reduce((n,s)=>n+s.ads.length,0);
    notice.textContent=count+' ads ready to export. Showing up to three per advertiser below.';
    for(const {filter,ads,total} of samples){
      const card=document.createElement('section');
      card.append(text('h2',filter.advertiser),text('span',ads.length+' of '+total.toLocaleString()+' ads'));
      const counts=new Map();
      for(const a of ads)counts.set(a.format||'Unspecified',(counts.get(a.format||'Unspecified')||0)+1);
      for(const [label,n]of counts)card.append(text('div',n+' × '+label));
      $('stats').append(card);
      for(const a of ads.slice(0,3)){
        const link=document.createElement('a');
        link.target='_blank';link.rel='noopener';link.href=adURL(a.id,platform);
        link.append(text('span',[filter.advertiser,a.format,a.start].filter(Boolean).join(' · ')),text('strong',(a.headline||'View ad '+a.id)+' ↗'));
        $('examples').append(link);
      }
    }
    $('results').hidden=false;notice.scrollIntoView({block:'nearest'});
  }catch(err){if(token===version){current=null;notice.textContent=err instanceof TypeError?'Search unavailable. Check your connection and try again.':err.message;}}
  finally{if(token===version){submit.disabled=false;submit.textContent='Preview ads';}}
});
save.addEventListener('click',async()=>{
  if(!current)return;
  save.disabled=true;
  try{
    if(excel){
      let encoded='';
      for(let i=0;i<current.length;i+=8192)encoded+=String.fromCharCode(...current.subarray(i,i+8192));
      await Excel.createWorkbook(btoa(encoded));
      notice.textContent='Opened a new workbook. Save it to keep your notes.';
    }else{
      const url=URL.createObjectURL(new Blob([current],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
      const a=document.createElement('a');
      a.href=url;a.download='Ad-Watch-'+new Date().toISOString().slice(0,10)+'.xlsx';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    }
  }catch{notice.textContent='Could not open the workbook. Try the web version from the support page.';}
  finally{save.disabled=false;}
});

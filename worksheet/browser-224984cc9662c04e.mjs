import {options,validate} from '../watch.js';
import {book,adURL} from './book.mjs';
const $=id=>document.getElementById(id);
const form=$('query'), submit=form.querySelector('button'), notice=$('notice'), save=$('save');
let current=null, version=0;
const text=(type,value)=>{const node=document.createElement(type); node.textContent=value;return node;};
if(location.hash.startsWith('#filters=')){
  // Filters only. Require a user action before making a request.
  const q=new URLSearchParams(location.hash.slice(1));
  const first=q.get('first')||'',second=q.get('second')||'';
  const platform=q.get('platform'),limit=q.get('limit');
  if(q.get('filters')==='1' && first.trim() && first.length<=160 && second.length<=160 &&
      ['meta','linkedin'].includes(platform) && ['5','10','25','50'].includes(limit)){
    for(const [key,val] of Object.entries({first,second,platform,limit}))form.elements.namedItem(key).value=val;
    notice.textContent='Select Preview ads to refresh this search.';
  }
  try { history.replaceState(null,'',location.pathname+location.search); } catch {}
}
// Check raw IDs and filter metadata before any coercion, preview or export.
async function fetchSample(name,platform,limit,signal){
  const filter=options(name,platform,limit);
  const url='https://library.maestrogtm.com/api/v1/search?'+new URLSearchParams({...filter,sort:'newest'});
  const response=await fetch(url,{headers:{Accept:'application/json'},signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
  if(response.status!==200)throw Error('Ad Library returned HTTP '+response.status+'. Try again later.');
  const data=await response.json().catch(()=>null);
  const bad=()=>Error('The results did not match this search. Try again before downloading.');
  if(!data || data.error || data.success===false || data.limit!==limit || data.offset!==0 ||
      !Number.isSafeInteger(data.total) || !Array.isArray(data.items) ||
      data.items.length>limit || data.items.length>data.total || (!data.items.length && data.total))throw bad();
  const ads=data.items.map(row=>{
    if(!row || row.advertiser!==name || row.platform!==platform || typeof row.id!=='string' ||
       !(platform==='meta'?/^meta-[0-9]{1,32}$/:/^[0-9]{1,32}$/).test(row.id))throw bad();
    for(const value of [row.headline,row.format,row.run?.start,row.run?.end]){
      if(value!=null && typeof value!=='string')throw bad();
    }
    return {id:row.id,headline:(row.headline||'').trim(),format:row.format||'',
      start:row.run?.start||'',end:row.run?.end||'',url:'https://library.maestrogtm.com/ad/'+row.id};
  });
  if(new Set(ads.map(a=>a.id)).size!==ads.length)throw bad();
  const sample=validate({version:1,captured:new Date().toISOString(),filter,total:data.total,ads});
  if(data.total_capped===true)sample.total=data.total+'+';
  return sample;
}
let active=null;
function clear(){
  active?.abort();
  active=null;
  ++version; current=null;
  $('results').hidden=true;notice.textContent='';
  submit.disabled=false; submit.textContent='Preview ads';
}
form.addEventListener('input',clear);
form.addEventListener('change',clear);
form.addEventListener('submit',async e=>{
  e.preventDefault();clear();const token=version;
  const f=new FormData(form), names=['first','second'].map(k=>String(f.get(k)).trim());
  if(!names[0]){notice.textContent='Enter an advertiser name first.';return;}
  if(names[0]===names[1]){notice.textContent='Enter a different second name or leave it empty.';return;}
  if(names.some(n=>n.length>160)){notice.textContent='Use a public advertiser name of up to 160 characters.';return;}
  const limit=Number(f.get('limit')), platform=f.get('platform');
  submit.textContent='Finding ads…';submit.disabled=true;
  const controller=active=new AbortController();
  const timer=setTimeout(()=>controller.abort(),20000);
  try{
    const samples=await Promise.all(names.filter(Boolean).map(n=>fetchSample(n,platform,limit,controller.signal)));
    if(version!==token)return;
    if(controller.signal.aborted)throw Error('The search timed out. Try again.');
    const ids=samples.flatMap(s=>s.ads.map(a=>a.id));
    if(new Set(ids).size!==ids.length)throw Error('An ad appeared under both companies. Try again before downloading.');
    const empty=samples.filter(s=>s.ads.length===0);
    if(empty.length)throw Error('No results for '+empty.map(s=>s.filter.advertiser).join(' or ')+'. Check capitalization or try the other platform.');
    current=book(samples);
    $('stats').replaceChildren();$('examples').replaceChildren();
    const count=samples.reduce((n,s)=>n+s.ads.length,0);
    notice.textContent=count+(count===1?' ad':' ads')+' ready to download.';
    for(const {filter,ads,total} of samples){
      const card=document.createElement('section');
      card.append(text('h2',filter.advertiser),text('span',ads.length+' of '+total.toLocaleString()+' ads'));
      const counts=new Map();
      for(const a of ads)counts.set(a.format||'Unspecified',(counts.get(a.format||'Unspecified')||0)+1);
      for(const [label,n]of counts)card.append(text('div',n+' × '+label));
      $('stats').append(card);
      for(const a of ads){
        const link=document.createElement('a');
        link.target='_blank';link.rel='noopener noreferrer';link.href=adURL(a.id,platform);
        link.append(text('span',[filter.advertiser,a.format,a.start].filter(Boolean).join(' · ')),text('strong',(a.headline||'View ad '+a.id)+' ↗'));
        $('examples').append(link);
      }
    }
    $('results').hidden=false;notice.scrollIntoView({block:'nearest'});
  }catch(err){if(token===version){current=null;notice.textContent=controller.signal.aborted?'The search timed out. Try again.':err instanceof TypeError?'Search unavailable. Check your connection and try again.':err.message;}}
  finally{clearTimeout(timer);controller.abort();if(token===version){active=null;submit.disabled=false;submit.textContent='Preview ads';}}
});
save.addEventListener('click',()=>{
  if(!current)return;
  const a=document.createElement('a');
  try{
    const url=URL.createObjectURL(new Blob([current],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    a.href=url;
    a.download='Ad-Watch-'+new Date().toISOString().slice(0,10)+'.xlsx';
    document.body.append(a);
    a.click();
    notice.textContent='Check your downloads for '+a.download+'.';
  }catch{
    notice.textContent='Could not download the workbook. Please try again.';
  }finally{a.remove();}
});

// Prevent an unhandled native GET if a dependency failed to load.
$('startup').hidden=true;
submit.disabled=false;

import {capture, compare, csv, validate} from './watch.js';
if(!globalThis.chrome?.storage?.local) location.replace('../');
else start();
function start() {
  const by = id => document.getElementById(id);
  const form = document.querySelector('form');
  const storage = chrome.storage.local;
  const platformName = key => key === 'meta' ? 'Meta' : 'LinkedIn';
  const stamp = iso => new Date(iso).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'medium'});
  const keyFor = ({advertiser,platform}) => JSON.stringify([advertiser,platform]);
  const tags = {added:'Entered',both:'In both',missing:'Left',sample:'Sample'};
  const element = (tag, text, cls) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  let active, rows=[], busy=false;
  const message = text => {by('notice').textContent=text;};
  function show(pair) {
    const current = validate(pair.current), previous = pair.previous;
    const {advertiser,platform}=current.filter;
    active=keyFor(current.filter);
    rows=previous ? compare(previous,current) : current.ads.map(ad=>({...ad,status:'sample'}));
    rows=rows.map(row=>({...row,url:'https://maestrogtm.com/b2b-ad-library/ad/'+row.id}));
    by('name').value=advertiser;
    by('platform').value=platform;
    by('title').textContent=advertiser+' · '+platformName(platform);
    by('date').textContent=(previous ? stamp(previous.captured)+' → ' : 'First check · ')+stamp(current.captured);
    by('stats').replaceChildren(...(previous ? ['added','both','missing'] : ['sample']).map(key=>
      element('span', rows.filter(row=>row.status===key).length+' '+tags[key].toLowerCase()+(key==='sample'?' ads':''),key)));
    by('caveat').textContent=previous ? 'An ad leaving this sample doesn’t mean the advertiser stopped running it.' : 'Check the same advertiser and platform later to compare the two samples.';
    by('rows').replaceChildren(...rows.map(row=>{
      const link=element('a','','ad');
      link.href=row.url;
      link.target='_blank';
      link.rel='noreferrer';
      const label=element('span',row.headline || 'Ad '+row.id);
      label.append(element('small',[row.format,row.start && 'From '+row.start,'ID '+row.id].filter(Boolean).join('  ·  ')));
      link.append(label);
      if(previous) link.append(element('span',tags[row.status], 'status '+row.status));
      return link;
    }));
    by('report').hidden=false;
    message('');
  }
  async function refresh(key) {
    const data=await storage.get(null);
    const sorted=Object.values(data).sort((a,b)=>b.current.captured.localeCompare(a.current.captured));
    const pair=data[key] || sorted[0];
    if(pair) show(pair);
    else {
      active=undefined;
      rows=[];
      for(const id of ['title','rows','date','stats']) by(id).replaceChildren();
      by('report').hidden=true;
      message('Enter an advertiser’s exact name to save the first sample.');
    }
    by('saved').replaceChildren(...sorted.map(item=>{
      const {filter,captured}=item.current;
      const button=element('button',filter.advertiser);
      button.setAttribute('aria-pressed', String(active===keyFor(filter)));
      button.append(element('small',platformName(filter.platform)+' · '+new Date(captured).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})));
      button.onclick=()=>{if(!busy) refresh(keyFor(filter)).catch(problem);};
      return button;
    }));
    by('clear').hidden=!pair;
  }
  function problem() { message('Couldn’t access saved samples. Try reopening Ad Watch.'); }
  form.onsubmit=async event=>{
    event.preventDefault();
    if(busy) return;
    const name=by('name').value.trim();
    if(!name) return message('Enter an advertiser name.');
    busy=true;
    for(const control of form.elements) control.disabled=true;
    by('clear').disabled=true;
    message('Checking the latest ads…');
    try {
      const current=await capture(name,by('platform').value,10,(url,init)=>fetch(url,{...init,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'}));
      if(!current.ads.length) return message('No ads found for that name and platform. Check the spelling. Saved samples are unchanged.');
      const key=keyFor(current.filter);
      await navigator.locks.request('sample',async()=>{
        const previous=(await storage.get(key))[key]?.current;
        if(previous) compare(previous,current);
        await storage.set({[key]:{current,previous:previous||null}});
        await refresh(key);
      });
    } catch(error) {
      message(error.name==='QuotaExceededError' ? 'Storage is full. Export your results and clear saved samples.' : 'Couldn’t check this advertiser. Check your connection and try again.');
    } finally {
      busy=false;
      for(const control of form.elements) control.disabled=false;
      by('clear').disabled=false;
    }
  };
  by('export').onclick=()=>{
    if(!rows.length) return;
    const url=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}));
    const a=element('a','');
    a.href=url;
    a.download='maestro-ad-watch.csv';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  by('clear').onclick=async()=>{
    if(busy || !confirm('Delete all saved samples in this browser?')) return;
    try { await navigator.locks.request('sample',()=>storage.clear()); } catch {problem();}
  };
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local') return;
    if(Object.values(changes).some(change=>!change.newValue)) form.reset();
    if(!busy) refresh(active).catch(problem);
  });
  refresh().catch(problem);
}

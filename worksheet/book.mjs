/* Plain OOXML. Use literal inline strings, never formulas or macros. */
const utf = new TextEncoder();
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';
const esc = x => String(x ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,'')
  .replace(/_x[\da-f]{4}_/gi, s => '_x005F_' + s.slice(1))
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function crc(bytes) {
  let n=0xffffffff;
  for(const b of bytes) {
    n^=b;
    for(let k=0;k<8;k++) n=(n>>>1) ^ (n&1 ? 0xedb88320 : 0);
  }
  return (n^0xffffffff)>>>0;
}
function zip(files) {
  const local=[], central=[];
  let size=0, directory=0;
  const u16=x=>[x&255,(x>>>8)&255], u32=x=>[...u16(x),...u16(x>>>16)];
  for(const [path,s] of Object.entries(files)){
    const name=utf.encode(path), data=utf.encode(xml+s);
    const info=[...u16(20),0,0,0,0,0,0,33,0,...u32(crc(data)),...u32(data.length),...u32(data.length),...u16(name.length),0,0];
    const head=new Uint8Array([...u32(0x04034b50),...info,...name]);
    const index=new Uint8Array([...u32(0x02014b50),20,0,...info,0,0,0,0,0,0,0,0,0,0,...u32(size),...name]);
    local.push(head,data); central.push(index);
    size+=head.length+data.length;directory+=index.length;
  }
  const end=new Uint8Array([...u32(0x06054b50),0,0,0,0,...u16(central.length),...u16(central.length),...u32(directory),...u32(size),0,0]);
  const bytes=new Uint8Array(size+directory+end.length);
  let at=0;
  for(const part of [...local,...central,end]){bytes.set(part,at);at+=part.length;}
  return bytes;
}
export function adURL(id,platform){
  if(!(['meta','linkedin'].includes(platform))||!(platform==='meta'?/^meta-[0-9]{1,32}$/:/^[0-9]{1,32}$/).test(id))throw Error('Check the ad identifier.');
  return 'https://maestrogtm.com/b2b-ad-library/ad/'+id;
}
const styles='<styleSheet xmlns="'+ns+'">'+
 '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><u/><sz val="11"/><color rgb="FF096653"/><name val="Calibri"/></font></fonts>'+
 '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF153E35"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEAF6F0"/><bgColor indexed="64"/></patternFill></fill></fills>'+
 '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'+
 '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'+
 '<cellXfs count="5">'+[[0,0],[1,2],[0,3],[2,0],[2,3]].map(([font,fill])=>'<xf numFmtId="0" fontId="'+font+'" fillId="'+fill+'" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>').join('')+'</cellXfs>'+
 '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
const link=(n,type,target,ext=false)=>'<Relationship Id="rId'+n+'" Type="'+rel+'/'+type+'" Target="'+target+'"'+(ext?' TargetMode="External"':'')+'/>';
function sheet(name,rows,widths){
  const ref=(i,j)=>String.fromCharCode(65+j)+(i+1), last=ref(rows.length-1,widths.length-1);
  let links='',rels='';
  const body=rows.map((row,i)=>{
    let cells='';
    row.forEach((value,j)=>{
      const href=value?.href, v=href?value.text:value;
      if(href){
        if(!/^https:\/\/maestrogtm\.com\/b2b-ad-library\/ad\/(meta-)?[0-9]{1,32}$/.test(href))throw Error('Unexpected destination.');
        links+='<hyperlink ref="'+ref(i,j)+'" r:id="rId'+i+'"/>';rels+=link(i,'hyperlink',href,true);
      }
      const style=!i?1:((i%2?0:2)+(href?(i%2?3:2):0));
      const prefix='<c r="'+ref(i,j)+'" s="'+style+'"';
      cells+=typeof v==='number' ? prefix+'><v>'+v+'</v></c>':prefix+' t="inlineStr"><is><t xml:space="preserve">'+esc(v)+'</t></is></c>';
    });
    return '<row r="'+(i+1)+'" ht="'+(i&&name==='Ads'?54:32)+'" customHeight="1">'+cells+'</row>';
  }).join('');
  const cols=widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('');
  const content='<worksheet xmlns="'+ns+'" xmlns:r="'+rel+'"><dimension ref="A1:'+last+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+body+'</sheetData><autoFilter ref="A1:'+last+'"/>'+(links?'<hyperlinks>'+links+'</hyperlinks>':'')+'</worksheet>';
  return {content,rels};
}
export function book(samples){
  const rows=[['Advertiser','Platform','Headline','Format','First seen','Last seen','Source','Ad ID','Notes']];
  const overview=[['Advertiser','Platform','Format','In sample','Sample size','All results','Captured (UTC)']];
  for(const {filter,ads,total,captured} of samples){
    const p=filter.platform==='meta'?'Meta':'LinkedIn', name=filter.advertiser;
    const formats=new Map();
    for(const a of ads){
      const fmt=a.format||'Unspecified';
      formats.set(fmt,(formats.get(fmt)||0)+1);
      rows.push([name,p,a.headline||'No headline',fmt,a.start,a.end,{href:adURL(a.id,filter.platform),text:'View ad'},String(a.id),'']);
    }
    for(const [f,n]of formats)overview.push([name,p,f,n,ads.length,total,captured.slice(0,19).replace('T',' ')]);
  }
  if(rows.length===1)throw Error('No ads to export.');
  const ads=sheet('Ads',rows,[21,14,53,20,16,16,13,27,36]), summary=sheet('Formats',overview,[24,16,24,15,16,15,27]);
  const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const files={
   '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+['workbook','styles','worksheets/sheet1','worksheets/sheet2'].map((f,i)=>'<Override PartName="/xl/'+f+'.xml" ContentType="'+mime+['sheet.main','styles','worksheet','worksheet'][i]+'+xml"/>').join('')+'</Types>',
   '_rels/.rels':'<Relationships xmlns="'+pkg+'">'+link(1,'officeDocument','xl/workbook.xml')+'</Relationships>',
   'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Ads" sheetId="1" r:id="rId1"/><sheet name="Formats" sheetId="2" r:id="rId2"/></sheets></workbook>',
   'xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+pkg+'">'+link(1,'worksheet','worksheets/sheet1.xml')+link(2,'worksheet','worksheets/sheet2.xml')+link(3,'styles','styles.xml')+'</Relationships>',
   'xl/styles.xml':styles,
   'xl/worksheets/sheet1.xml':ads.content,
   'xl/worksheets/sheet2.xml':summary.content,
   'xl/worksheets/_rels/sheet1.xml.rels':'<Relationships xmlns="'+pkg+'">'+ads.rels+'</Relationships>'
  };
  return zip(files);
}

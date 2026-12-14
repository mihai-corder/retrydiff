import {createRoot} from 'react-dom/client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {DragEvent,ChangeEvent,ReactNode} from 'react';
import {ArrowDown,ArrowLeftRight,ArrowRight,ArrowUp,Check,ChevronRight,CircleHelp,FileArchive,GitCompareArrows,ImageOff,Layers3,LockKeyhole,PanelLeft,Play,RotateCcw,ScanLine,Upload,Workflow,X} from 'lucide-react';
import {MAX_ZIP} from './trace';
import type {Action,Trace} from './trace';
import {changes,compare} from './compare';
import type {Row,Signal} from './compare';
import {GuidedSummary,Welcome} from './welcome';
import type {Language} from './welcome';
import './style.css';
import './onboarding.css';
import {safeSummary,tally,withFocus} from './brief';
import type {FocusKind} from './brief';

type Pair={passing:Trace;failing:Trace};
type Side=0|1;
const SIZE_LABEL='50 MB / file';
const display:Record<string,string>={goto:'Navigate',fill:'Fill field',click:'Click',press:'Press key',check:'Check',uncheck:'Uncheck'};
const cnDisplay:Record<string,string>={goto:'打开页面',fill:'填写输入框',click:'点击',press:'按键',check:'勾选',uncheck:'取消勾选',screenshot:'截图'};
const titleFor=(action:Action|undefined,zh=false)=>action?(zh?(cnDisplay[action.title]??action.title.replace(/^Expect\s+/, '检查 ')):(display[action.title]??action.title)):(zh?'未配对步骤':'Unpaired action');
function preferredLanguage():Language{
  try{const value=localStorage.getItem('retrydiff.language');if(value==='en'||value==='zh')return value;}catch{}
  return navigator.language.startsWith('zh')?'zh':'en';
}
const isZip=(f:File)=>/\.zip$/i.test(f.name);
function Frame({trace,action,label,empty,missing}:{trace:Trace;action?:Action;label:string;empty?:string;missing?:string}){
  const bytes=action?.frame?trace.images[action.frame]:undefined;
  const [url,setUrl]=useState('');
  useEffect(()=>{
    if(!bytes){setUrl('');return;}
    const copy=new Uint8Array(bytes);
    const blob=new Blob([copy],{type:copy[0]===137?'image/png':'image/jpeg'});
    const next=URL.createObjectURL(blob);setUrl(next);
    return()=>URL.revokeObjectURL(next);
  },[bytes]);
  return bytes&&url?<img draggable={false} src={url} alt={label} />:
    <div className="empty-frame"><ImageOff size={22}/><span>{action?(empty??'No nearby captured frame'):(missing??'No matching action')}</span></div>;
}
function Evidence({item,zh}:{item:Signal;zh:boolean}){
  const t=(en:string,cn:string)=>zh?cn:en;
  const label:Record<string,string>={'Action outcome changed':'步骤结果不同','Action only on passing side':'仅通过版有此步骤','Action only on failing side':'仅失败版有此步骤','Completed':'完成','Expect failed':'检查失败'};
  const el=(value:string)=>zh?(label[value]??value):value;
  return <div className={'signal '+item.kind}>
    <div className="signal-title"><span className="signal-kind">{item.kind==='request'?t('HTTP STATUS','接口状态码'):item.kind==='outcome'?t('OUTCOME','步骤结果'):t('UNPAIRED STEP','缺少对应步骤')}</span><strong>{el(item.label)}</strong></div>
    <div className="signal-sides">
      <div><span>{t('PASSING','通过')}</span><code>{el(item.left??'—')}</code></div>
      <ArrowRight size={14} aria-hidden="true"/>
      <div><span>{t('FAILING','失败')}</span><code>{el(item.right??'—')}</code></div>
    </div>
  </div>;
}
function App(){
  const [lang,setLang]=useState<Language>(preferredLanguage);
  const zh=lang==='zh';
  const t=(en:string,cn:string)=>zh?cn:en;
  const tags=[t('PASSING RUN','通过版记录'),t('FAILING RUN','失败版记录')];
  const source=useRef(false);
  const [isSample,setIsSample]=useState(false);
  const welcomeRef=useRef<HTMLHeadingElement>(null);
  const workRef=useRef<HTMLHeadingElement>(null);
  const importRef=useRef<HTMLHeadingElement>(null);
  const [files,setFiles]=useState<[File|null,File|null]>([null,null]);
  const [pair,setPair]=useState<Pair|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [selected,setSelected]=useState(0),[only,setOnly]=useState(false);
  const [focusKind,setFocusKind]=useState<FocusKind|null>(null);
  const [reportStatus,setReportStatus]=useState('');
  const [mode,setMode]=useState<'split'|'wipe'>('split');
  const [slider,setSlider]=useState(50),[hover,setHover]=useState<number|null>(null);
  const [showHelp,setShowHelp]=useState(false);
  const leftInput=useRef<HTMLInputElement>(null),rightInput=useRef<HTMLInputElement>(null);
  const worker=useRef<Worker|null>(null),seq=useRef(0);
  const dialog=useRef<HTMLDialogElement>(null);
  const dropCount=useRef(0);
  const rows=useMemo(()=>pair?compare(pair.passing,pair.failing):[],[pair]);
  const diffs=useMemo(()=>changes(rows),[rows]);
  const review=useMemo(()=>tally(rows),[rows]);
  const viewRows=useMemo(()=>focusKind?withFocus(rows,focusKind):diffs,[diffs,rows,focusKind]);
  const allowed=useMemo(()=>new Set(viewRows),[viewRows]);
  const reviewKinds:[FocusKind,string][]=[['request',t('HTTP status','状态码')],['outcome',t('Outcomes','步骤结果')],['step',t('Unpaired','缺少对应步骤')],['ambiguous',t('Uncertain','配对不确定')]];
  const current=rows[selected];
  const diffIndex=diffs.indexOf(selected);
  const firstIndex=diffs[0];
  const firstSignal=firstIndex==null?undefined:rows[firstIndex]?.signals[0];
  const firstLabel=firstSignal?.kind==='request'?firstSignal.label:firstSignal?.kind==='step'?t('A step is missing on one side','有一个步骤只出现在一边'):firstSignal?t('A step outcome changed','有一个步骤结果不同'):'';
  const codeDelta=firstSignal?.kind==='request'&&firstSignal.left&&firstSignal.right?firstSignal.left+' → '+firstSignal.right:'';
  const frameProps={empty:t('No nearby captured frame','该步骤附近未记录画面'),missing:t('No matching action','这边没有对应步骤')};
  const focused=useRef<HTMLButtonElement|null>(null);
  useEffect(()=>{document.documentElement.lang=zh?'zh-CN':'en';try{localStorage.setItem('retrydiff.language',lang);}catch{}},[lang,zh]);
  useEffect(()=>{
    const button=focused.current,scroller=button?.parentElement;
    if(!button||!scroller)return;
    const a=button.getBoundingClientRect(),b=scroller.getBoundingClientRect();
    if(a.top<b.top)scroller.scrollTop+=a.top-b.top;
    else if(a.bottom>b.bottom)scroller.scrollTop+=a.bottom-b.bottom;
  },[selected,only]);
  useEffect(()=>{if(pair){window.scrollTo(0,0);workRef.current?.focus({preventScroll:true});}},[pair]);
  useEffect(()=>{
    const w=new Worker(new URL('./trace.worker.ts',import.meta.url),{type:'module'});
    worker.current=w;
    w.onmessage=({data}:{data:Pair&{id:number;error?:string}})=>{
      if(data.id!==seq.current)return;
      setBusy(false);
      if(data.error){setError(data.error);return;}
      const next={passing:data.passing,failing:data.failing};
      const aligned=compare(next.passing,next.failing);
      setIsSample(source.current);setPair(next);setSelected(changes(aligned)[0]??0);setOnly(false);setFocusKind(null);setReportStatus('');setMode('split');
    };
    w.onerror=()=>{setBusy(false);setError('The trace worker failed to start or ran out of memory. Reload and try smaller files.');};
    return()=>{w.terminate();worker.current=null;};
  },[]);
  useEffect(()=>{
    if(showHelp&&!dialog.current?.open)dialog.current?.showModal();
    if(!showHelp&&dialog.current?.open)dialog.current?.close();
  },[showHelp]);
  function go(dir:1|-1){
    setSelected(prev=>{
      if(dir===1)return viewRows.find(i=>i>prev)??viewRows[0]??prev;
      return [...viewRows].reverse().find(i=>i<prev)??viewRows.at(-1)??prev;
    });
  }
  useEffect(()=>{
    const keys=(event:KeyboardEvent)=>{
      if(showHelp || event.altKey || event.metaKey || event.ctrlKey || (event.target as HTMLElement|null)?.closest('input,textarea,select,[contenteditable=true]'))return;
      if(event.key==='j'||event.key==='k'){event.preventDefault();go(event.key==='j'?1:-1);}
    };
    window.addEventListener('keydown',keys);return()=>window.removeEventListener('keydown',keys);
  },[viewRows,showHelp]);
  function clear(){++seq.current;source.current=false;setPair(null);setFiles([null,null]);setBusy(false);setError('');setHover(null);window.scrollTo(0,0);requestAnimationFrame(()=>welcomeRef.current?.focus({preventScroll:true}));}
  async function processPair(names:[string,string],read:()=>Promise<[ArrayBuffer,ArrayBuffer]>){
    const id=++seq.current;
    setBusy(true);setError('');
    try{
      const [left,right]=await read();
      if(id!==seq.current)return;
      if(left.byteLength>MAX_ZIP||right.byteLength>MAX_ZIP)throw Error('Each ZIP must be no larger than '+SIZE_LABEL+'.');
      if(!worker.current)throw Error('The local processing worker is not ready. Try again.');
      worker.current.postMessage({id,left,right,names},[left,right]);
    }catch(e){if(id===seq.current){setBusy(false);setError(e instanceof Error?e.message:'Unable to open the files.');}}
  }
  function demo(){
    source.current=true;
    setFiles([null,null]);
    void processPair(['demo-passing.zip','demo-failing.zip'],async()=>{
      const load=async(file:string)=>{
        const res=await fetch(import.meta.env.BASE_URL+'demo/'+file);
        if(!res.ok)throw Error('Demo trace missing. Generate fixtures or choose your own ZIPs.');
        return res.arrayBuffer();
      };
      return Promise.all([load('passing.zip'),load('failing.zip')]);
    });
  }
  function choose(side:Side,items:File[]){
    if(!items.length)return;
    if(items.length>2){setError('Drop up to two ZIPs: passing first, failing second.');return;}
    if(items.some(f=>!isZip(f)||f.size>MAX_ZIP)){
      setError('Choose native .zip files, up to '+SIZE_LABEL+'.');return;
    }
    setError('');
    const next:[File|null,File|null]=[...files];
    if(items.length===2){next[0]=items[0]!;next[1]=items[1]!;}
    else next[side]=items[0]!;
    setFiles(next);
  }
  function change(side:Side,e:ChangeEvent<HTMLInputElement>){choose(side,[...Array.from(e.currentTarget.files??[])]);e.currentTarget.value='';}
  function drop(side:Side,e:DragEvent){e.preventDefault();e.stopPropagation();dropCount.current=0;setHover(null);choose(side,Array.from(e.dataTransfer.files));}
  function swap(){setFiles([files[1],files[0]]);}
  function importFiles(){source.current=false;const [left,right]=files;if(left&&right)void processPair([left.name,right.name],()=>Promise.all([left.arrayBuffer(),right.arrayBuffer()]));}
  function openImport(){
    const region=document.getElementById('import-traces');
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    region?.scrollIntoView({block:'start',behavior:reduce?'instant':'smooth'});
    importRef.current?.focus({preventScroll:true});
  }
  function slot(side:Side){
    const f=files[side],passing=side===0;
    return <button className={'drop-card '+(passing?'pass':'fail')+(hover===side?' dragging':'')} onClick={()=> (passing?leftInput:rightInput).current?.click()}
      onDragEnter={e=>{e.preventDefault();dropCount.current++;setHover(side);}}
      onDragLeave={e=>{e.preventDefault();if(--dropCount.current<=0){dropCount.current=0;setHover(null);}}}
      onDragOver={e=>e.preventDefault()} onDrop={e=>drop(side,e)}>
      <span className="slot-icon">{f?<FileArchive size={21}/>:<Upload size={21}/>}</span>
      <span className="slot-text"><span className="eyebrow">{tags[side]}</span><strong>{f?.name??t('Choose or drop a trace.zip','选择或拖入 trace.zip')}</strong><span>{f?(f.size/1024).toFixed(1)+' KB · '+t('click to replace','点击替换'):t(passing?'From the run that passed':'From the run that failed',passing?'来自通过的那次测试':'来自失败的那次测试')}</span></span>
      {f?<Check className="slot-check" size={20}/>:<ChevronRight className="slot-check" size={18}/>}
    </button>;
  }
  function navButton(dir:1|-1,icon:ReactNode){return <button className="icon-btn" aria-label={dir===1?t('Next difference','下一处差异'):t('Previous difference','上一处差异')} title={dir===1?t('Next difference (J)','下一处差异（J）'):t('Previous difference (K)','上一处差异（K）')} disabled={!viewRows.length} onClick={()=>go(dir)}>{icon}</button>;}
  function chooseFilter(value:boolean){setFocusKind(null);setOnly(value);if(value&&!diffs.includes(selected)&&diffs.length)setSelected(diffs[0]!);}
  function focusOn(kind:FocusKind){
    if(focusKind===kind){chooseFilter(false);return;}
    const hits=withFocus(rows,kind);
    if(!hits.length)return;
    setFocusKind(kind);setOnly(true);
    if(!hits.includes(selected))setSelected(hits[0]!);
  }
  function localDownload(){
    const u=URL.createObjectURL(new Blob([safeSummary(rows,zh)],{type:'text/markdown;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=u;link.download='retrydiff-brief.md';document.body.append(link);
    link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(u),1000);
    setReportStatus(t('Brief saved. No uploads.','简报已保存，未上传任何内容。'));
  }
  async function copyBrief(){
    try{await navigator.clipboard.writeText(safeSummary(rows,zh));setReportStatus(t('Brief copied. No uploads.','已复制简报，未上传任何内容。'));}
    catch{setReportStatus(t('Clipboard unavailable. Use Download brief instead.','剪贴板不可用，可以改用下载简报。'));}
  }
  return <div className="app" onDragOver={e=>e.preventDefault()} onDrop={e=>{if(e.dataTransfer.files.length)drop(0,e);}}>
    <header className="topbar">
      <a className="brand" href="./" aria-label="RetryDiff home"><span className="brand-icon"><GitCompareArrows size={23}/></span><span>Retry<span className="accent">Diff</span></span></a>
      <span className="top-divider"/><span className="top-context">{t("Compare passing and failing tests","对比测试通过与失败记录")}</span>
      <div className="top-actions"><span className="local"><LockKeyhole size={13}/>{t("LOCAL ONLY","仅本地")}</span><button className="ghost language-toggle" aria-label={t("切换为简体中文","Switch to English")} onClick={()=>setLang(zh?"en":"zh")}>{t("中文","EN")}</button><button className="ghost" aria-label={t("Help","帮助")} onClick={()=>setShowHelp(true)}><CircleHelp size={17}/><span>{t("Help","帮助")}</span></button></div>
    </header>
    <main className="main">
      {!pair ? <Welcome lang={lang} busy={busy} startDemo={demo} openImport={openImport} welcomeRef={welcomeRef} upload={
        <section className="import-panel" aria-label={t('Import traces','导入测试记录')}>
          <div className="import-heading"><div><div className="eyebrow">{t('SELECT TWO FILES','选择两份文件')}</div><h2 tabIndex={-1} ref={importRef}>{t('Start a comparison','开始对比')}</h2></div><Layers3 size={22}/></div>
          <input className="visually-hidden" tabIndex={-1} type="file" accept=".zip,application/zip" ref={leftInput} onChange={e=>change(0,e)} aria-label={t('Passing trace ZIP','通过版 ZIP')}/>
          <input className="visually-hidden" tabIndex={-1} type="file" accept=".zip,application/zip" ref={rightInput} onChange={e=>change(1,e)} aria-label={t('Failing trace ZIP','失败版 ZIP')}/>
          {slot(0)}{slot(1)}
          <div className="import-footer"><span>{t('Native Playwright ZIPs · '+SIZE_LABEL,'仅 Playwright 原生 ZIP · 每份不超过 50 MB')}</span><button className="icon-btn" aria-label={t('Swap files','交换文件')} title={t('Swap files','交换文件')} disabled={busy||(!files[0]&&!files[1])} onClick={swap}><ArrowLeftRight size={17}/></button></div>
          <button className="primary full" disabled={busy||!files[0]||!files[1]} onClick={importFiles}>{t('Compare traces','开始对比这两份记录')} <ArrowRight size={17}/></button>
          {(!files[0]||!files[1])&&<p className="import-hint">{files[0]?t('Add the failing run to continue.','还需要失败版。'):files[1]?t('Add the passing run to continue.','还需要通过版。'):t('Add both runs to compare.','各选一份通过和失败记录即可开始。')}</p>}
        </section>
      }/>:<>
        <div className="work-head">
          <div><div className="eyebrow brand-kicker"><Workflow size={15}/> {t('COMPARE TWO RUNS','对比工作台')}</div><h1 ref={workRef} tabIndex={-1}>{t('Trace comparison','测试结果对比')}</h1><p>{t('Start with the first difference, then inspect the actions and evidence below.','先看第一处差异，再往下核对步骤、画面和证据。')}</p></div>
          <button className="secondary" onClick={clear}><RotateCcw size={16}/> {t('New comparison','开始新对比')}</button>
        </div>
        <div className="metadata">
          <div className="file-chip pass"><span className="dot"/><span className="eyebrow">{t("PASSING","通过")}</span><span title={pair.passing.name}>{pair.passing.name}</span></div>
          <div className="file-chip fail"><span className="dot"/><span className="eyebrow">{t("FAILING","失败")}</span><span title={pair.failing.name}>{pair.failing.name}</span></div>
          <div className="summary"><strong>{rows.length}</strong> {t('aligned steps','个对齐步骤')} <span>·</span> <strong>{diffs.length}</strong> {t('differences','处差异')}</div>
        </div>
        <GuidedSummary lang={lang} first={firstLabel} delta={codeDelta} total={diffs.length} currentIndex={diffIndex} currentIsFirst={firstIndex===selected} isDemo={isSample} goFirst={()=>{if(firstIndex!=null){setFocusKind(null);setOnly(false);setSelected(firstIndex);}}}/>
        <section className="review-strip" aria-label={t('Quick review','快速核对')}>
          <div className="review-label"><strong>{t('Focus the review','按线索筛选')}</strong><small>{t('Counts are steps','数字按步骤计')}</small></div>
          <div className="review-chips" role="group" aria-label={t('Evidence filters','线索类别')}>
            {reviewKinds.map(([kind,label])=><button type="button" className="review-chip" key={kind} disabled={!review[kind]} aria-pressed={focusKind===kind} onClick={()=>focusOn(kind)}>{label} <b>{review[kind]}</b></button>)}
          </div>
          <div className="review-actions">
            <button className="secondary" type="button" onClick={()=>void copyBrief()}>{t('Copy brief','复制简报')}</button>
            <button className="secondary" type="button" onClick={localDownload}>{t('Download brief','下载简报')}</button>
          </div>
          <p className="review-note">{t('Brief excludes trace filenames, request addresses, raw errors and images.','简报不含文件名、请求地址、报错原文或截图。')}</p>
          <p className="review-status" role="status">{reportStatus}</p>
        </section>
        <div className="workspace">
          <section className="panel timeline" aria-label={t("Action timeline","步骤时间线")}>
            <div className="panel-title"><h2>{t("Action timeline","步骤时间线")}</h2><PanelLeft size={17}/></div>
            <div className="segments"><button aria-pressed={!only} onClick={()=>chooseFilter(false)}>{t("All steps","全部步骤")}</button><button aria-pressed={only&&!focusKind} onClick={()=>chooseFilter(true)}>{t("Differences","只看差异")} <b>{diffs.length}</b></button></div>
            <div className="steps">{rows.map((item:Row,i)=>{
              if(only&&!allowed.has(i))return null;
              const action=item.left??item.right;
              return <button key={i} ref={selected===i?focused:undefined} aria-current={selected===i?'step':undefined} className={'step '+(item.signals.length?'changed':'')} onClick={()=>setSelected(i)}>
                <span className="step-index">{String(i+1).padStart(2,'0')}</span><span className="step-label"><strong>{titleFor(action,zh)}</strong><small>{(item.ambiguous?t('Ambiguous repeat','重复步骤无法确认'):action?.target) || (item.signals.length?t('Recorded difference','有差异'):t('Matched action','步骤一致'))}</small></span>
                <span className="step-marker" title={item.signals.length?'Difference':'Matched'}/>
              </button>;
            })}{only&&!viewRows.length&&<p className="no-diffs">{t('No supported differences recorded.','没有检测到已支持的差异。')}</p>}</div>
            <div className="timeline-foot"><span>{viewRows.indexOf(selected)<0?t('Navigate changes','浏览差异'):(viewRows.indexOf(selected)+1)+' / '+viewRows.length}</span><span>{navButton(-1,<ArrowUp size={16}/>)}{navButton(1,<ArrowDown size={16}/>)}</span></div>
          </section>
          <section className="panel gallery" aria-label={t("Captured frames","测试时的画面")}>
            <div className="panel-title"><h2>{t("Captured frames","测试时的画面")}</h2><div className="segments compact"><button aria-pressed={mode==='split'} onClick={()=>setMode('split')}>{t('Side by side','并排看')}</button><button aria-pressed={mode==='wipe'} onClick={()=>setMode('wipe')}>{t('Wipe','滑动对照')}</button></div></div>
            <div className="selected-label"><span className="eyebrow">{t("STEP","步骤")} {String(selected+1).padStart(2,'0')}</span><strong>{titleFor(current?.left??current?.right,zh)}</strong></div>
            {mode==='split'?<div className="frame-grid">
              <figure className="frame-shell"><figcaption className="pass"><span className="dot"/> {t("PASSING","通过")}</figcaption><Frame trace={pair.passing} action={current?.left} label={t("Passing run captured frame","通过版截图")} {...frameProps}/></figure>
              <figure className="frame-shell"><figcaption className="fail"><span className="dot"/> {t("FAILING","失败")}</figcaption><Frame trace={pair.failing} action={current?.right} label={t("Failing run captured frame","失败版截图")} {...frameProps}/></figure>
            </div>:<div className="wipe-shell">
              <div className="wipe-images"><Frame trace={pair.failing} action={current?.right} label={t("Failing run captured frame","失败版截图")} {...frameProps}/>
                <div className="wipe-top" style={{clipPath:'inset(0 '+(100-slider)+'% 0 0)'}}><Frame trace={pair.passing} action={current?.left} label={t("Passing run captured frame","通过版截图")} {...frameProps}/></div>
                <div className="wipe-line" style={{left:slider+'%'}}><ArrowLeftRight size={17}/></div>
                <input className="wipe-input" type="range" min="0" max="100" value={slider} onChange={e=>setSlider(Number(e.target.value))} aria-label={t("Wipe reveal percentage","滑动对照位置")}/>
              </div>
              <div className="wipe-labels"><span className="pass">{t("PASSING","通过")}</span><span className="fail">{t("FAILING","失败")}</span></div>
            </div>}
            <p className="frame-note">{t("These frames were captured around the selected action. They are not pixel-exact comparisons.","画面是在步骤附近记录的，用于辅助核对，不是像素级测试结果。")}</p>
          </section>
          <section className="panel evidence" aria-label={t("Observed evidence","观测到的证据")}>
            <div className="panel-title"><h2>{t("Evidence","证据")}</h2><ScanLine size={17}/></div>
            <div className="evidence-body">{current?.signals.length?current.signals.map((x,i)=><Evidence item={x} zh={zh} key={i}/>):<div className="evidence-empty"><Check size={21}/><strong>{current?.ambiguous?t('Ambiguous repeated action','重复步骤无法确认'):t('No flagged difference','未标出差异')}</strong><p>{current?.ambiguous?t('The same action occurs a different number of times across these runs. RetryDiff avoids drawing evidence from this pairing.','两次运行重复执行这一动作的次数不同，不能可靠配对。'):t('This row has no supported signal. Other differences may still exist.','这一步没有已识别的差异，仍可能有其他不同。')}</p></div>}</div>
            <p className="evidence-note"><CircleHelp size={15}/> {t("A recorded difference is a clue, not a confirmed cause.","这是线索，不是已经证实的根因。")}</p>
          </section>
        </div>
      </>}
      {busy&&<div className="notice busy" role="status"><span className="spinner"/> {t("Reading local test recordings…","正在读取本地测试记录…")} <button className="ghost" onClick={clear}>{t("Cancel","取消")}</button></div>}
      {error&&<div className="notice error" role="alert"><CircleHelp size={18}/><span>{error}</span><button className="icon-btn" aria-label={t("Dismiss error","关闭错误提示")} onClick={()=>setError('')}><X size={16}/></button></div>}
    </main>
    <footer className="footer"><span>RetryDiff <span> / </span> v0.2.0</span><span><LockKeyhole size={12}/> {t("No trace uploads","不上传文件")} <span>·</span> <kbd>J</kbd><kbd>K</kbd> {t("move between differences","切换差异")}</span></footer>
    <dialog ref={dialog} onClose={()=>setShowHelp(false)} aria-labelledby="help-title"><div className="panel-title"><h2 id="help-title">{t("How RetryDiff works","RetryDiff 怎么用")}</h2><button className="icon-btn" aria-label={t("Close help","关闭帮助")} onClick={()=>setShowHelp(false)}><X size={18}/></button></div>
      <div className="help-body"><p>{t('Load two native trace ZIPs for the same test. For a flaky test, use','导入同一条测试的通过版和失败版。可在 Playwright 配置中使用')} <code>retain-on-failure-and-retries</code> {t('to keep the failed run and its retry.','，保留失败和重试的两份记录。')}</p>
      <p><strong>{t('Supported:','支持：')}</strong> {t('Format v10, verified with Playwright 1.66.0 and Chromium. Repeated identical actions can be ambiguous.','v10 格式，已使用 Playwright 1.66.0 和 Chromium 验证。重复的相同动作不一定能可靠配对。')}</p>
      <p>{t('HTTP status clues are matched by timing near a step. Nothing from the selected files is uploaded.','接口状态码只是按步骤附近的时间关联，用于提供线索。选择的文件不会上传。')}</p></div>
    </dialog>
  </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
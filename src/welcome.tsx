import type {ReactNode} from 'react';
import {ArrowDown,ArrowRight,Check,FileArchive,LockKeyhole,Play,Upload,Workflow} from 'lucide-react';

export type Language='en'|'zh';
type WelcomeProps={lang:Language;busy:boolean;startDemo:()=>void;openImport:()=>void;upload:ReactNode;welcomeRef:React.RefObject<HTMLHeadingElement|null>};
export function Welcome({lang,busy,startDemo,openImport,upload,welcomeRef}:WelcomeProps){
  const zh=lang==='zh';
  const t=(en:string,cn:string)=>zh?cn:en;
  const base=import.meta.env.BASE_URL;
  return <>
    <section className="landing first-time" aria-labelledby="welcome-title">
      <div className="landing-intro">
        <div className="eyebrow brand-kicker"><Workflow size={15}/>{t('PLAYWRIGHT TEST DEBUGGER','Playwright 自动化测试排查')}</div>
        <h1 id="welcome-title" ref={welcomeRef} tabIndex={-1}>{zh?<>同一个测试，<br/>这次<span>哪里不一样？</span></>:<>Same test.<br/><span>Different outcome.</span></>}</h1>
        <p>{t('Compare a passing and failing Playwright run. Jump to the first recorded difference instead of searching through two traces.','对比同一个 Playwright 网页测试的通过和失败记录，一键跳到第一个有证据的差异，不用来回翻两份日志。')}</p>
        <div className="welcome-actions">
          <button className="primary" onClick={startDemo} disabled={busy}><Play size={16}/>{t('Try a real example','直接看真实示例')}<ArrowRight size={17}/></button>
          <button className="secondary" onClick={openImport} disabled={busy}><Upload size={16}/>{t('Compare my files','比较我的记录')}<ArrowDown size={16}/></button>
        </div>
        <p className="welcome-meta"><LockKeyhole size={13}/>{t('No sign-in. Your files never leave this browser.','不用登录，文件只在当前浏览器里处理。')}</p>
      </div>
      <figure className="first-clue">
        <figcaption className="clue-head">
          <span className="eyebrow">{t('REAL EXAMPLE · SAVE DRAFT','真实案例 · 保存草稿')}</span>
          <strong>{t('Same click, two responses','同样点击「保存」，结果不同')}</strong>
        </figcaption>
        <div className="clue-shots">
          <div className="clue-side pass">
            <div className="clue-role"><span className="dot"/>{t('Passing run','通过版')}<b>200</b></div>
            <img src={base+'demo/preview-passing.jpg'} alt={t('The page says Draft saved','网页显示草稿保存成功')} width={760} height={500}/>
          </div>
          <div className="clue-side fail">
            <div className="clue-role"><span className="dot"/>{t('Failing run','失败版')}<b>500</b></div>
            <img src={base+'demo/preview-failing.jpg'} alt={t('The page says Could not save draft','网页显示无法保存草稿')} width={760} height={500}/>
          </div>
        </div>
        <div className="clue-foot"><code>POST /api/save</code><span>{t('First recorded difference','第一个有证据的差异')}</span></div>
      </figure>
    </section>
    <section className="entry-flow" aria-label={t('How it works','怎么用')}>
      <div><span className="flow-num">01</span><div><strong>{t('Bring two runs','两份记录')}</strong><small>{t('One pass, one fail for the same test.','同一条测试，一份通过，一份失败。')}</small></div></div>
      <div><span className="flow-num">02</span><div><strong>{t('Align the steps','自动对齐步骤')}</strong><small>{t('Match clicks and checks even when timings differ.','运行速度不同，也能匹配点击和检查。')}</small></div></div>
      <div><span className="flow-num">03</span><div><strong>{t('Jump to the evidence','直接看差异')}</strong><small>{t('Check responses and screenshots side by side.','并排核对接口返回与当时的画面。')}</small></div></div>
    </section>
    <section className="entry-upload" id="import-traces" aria-label={t('How to import your own runs','如何导入自己的记录')}>
      <div className="entry-notes">
        <div className="eyebrow brand-kicker"><FileArchive size={15}/>{t('YOUR OWN TEST','导入自己的测试')}</div>
        <h2>{t('Use your own test recordings','用自己的记录试试')}</h2>
        <p>{t('If you already have both recordings, select them on the right. If not, the real example above is the quickest way to learn the tool.','手头有两份记录就直接导入；没有也没关系，先看上方真实示例。')}</p>
        <details>
          <summary>{t('Where do I get a trace.zip?','去哪里找 trace.zip？')}</summary>
          <p>{t('It is the ZIP Playwright records when running a test. In your test config, use the trace mode below and keep the failed attempt and its passing retry. If CI gives you a wrapper ZIP, extract it first.','这是 Playwright 跑测试时生成的记录。在配置中开启下面的记录模式，保留第一次失败和重试通过的两个文件。如果 CI 先给你一个外层压缩包，请先解开外层。')}</p>
          <code>trace: 'retain-on-failure-and-retries'</code>
          <a href="https://playwright.dev/docs/test-use-options#trace-modes" target="_blank" rel="noreferrer">{t('Playwright trace options','Playwright 官方设置说明')} <ArrowRight size={13}/></a>
        </details>
      </div>
      {upload}
    </section>
  </>;
}
export function GuidedSummary({lang,first,delta,total,currentIndex,currentIsFirst,isDemo,goFirst}:{lang:Language;first:string;delta:string;total:number;currentIndex:number;currentIsFirst:boolean;isDemo:boolean;goFirst:()=>void}){
  const zh=lang==='zh';
  const t=(en:string,cn:string)=>zh?cn:en;
  return <div className={'guided-summary'+(total?' has-diffs':' no-guided-diffs')}>
    <span className="guide-mark" aria-hidden="true">{total?<Workflow size={20}/>:<Check size={20}/>}</span>
    <div className="guide-content">
      <span className="eyebrow">{total?t('FIRST RECORDED DIFFERENCE','第一个有证据的差异'):t('NO FLAGGED DIFFERENCE','未标出差异')}{isDemo&&<span className="sample-tag">{t('EXAMPLE','示例')}</span>}</span>
      <div className="guide-top">
        <strong>{first||t('The supported signals match','可识别的信号没有差异')}</strong>{delta&&<code>{delta}</code>}
      </div>
      <span className="guide-description" aria-live="polite">{total?(currentIndex>=0?t('Viewing difference '+(currentIndex+1)+' of '+total,'正在查看第 '+(currentIndex+1)+' 处差异，共 '+total+' 处'):t(total+' recorded differences; viewing a matched step.','共 '+total+' 处差异；当前是匹配步骤。')):t('Other differences can still exist. Inspect individual steps below.','不能排除其他差异，可以继续核对下方步骤。')}</span>
    </div>
    {total>0&&!currentIsFirst&&<button className="secondary" onClick={goFirst}>{t('Back to first','回到第一处')} <ArrowRight size={15}/></button>}
  </div>;
}

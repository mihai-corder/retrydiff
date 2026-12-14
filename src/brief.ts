import type {Row,Signal} from './compare';

export type FocusKind = Signal['kind']|'ambiguous';
export type Counts = Record<FocusKind,number>;

export function tally(rows:readonly Row[]):Counts {
  const counts:Counts={request:0,outcome:0,step:0,ambiguous:0};
  for(const row of rows){
    if(row.ambiguous)counts.ambiguous++;
    for(const kind of new Set(row.signals.map(s=>s.kind)))counts[kind]++;
  }
  return counts;
}
export function withFocus(rows:readonly Row[],filter:FocusKind):number[]{
  return rows.flatMap((r,i)=>(filter==='ambiguous'?r.ambiguous:r.signals.some(s=>s.kind===filter))?[i]:[]);
}

// Do not serialize or interpolate any trace-provided strings. Only fixed text,
// row numbers, direction and strictly validated numeric HTTP status codes.
export function safeSummary(rows:readonly Row[],zh:boolean):string {
  const c=tally(rows), max=24;
  const first=rows.flatMap((r,i)=>r.signals.length?[i+1]:[])[0];
  const lines=zh?[
    '# RetryDiff 对比摘要',
    '',
    '通过版 → 失败版',
    '',
    `- 共 ${rows.length} 个对齐或配对缺失的步骤`,
    `- 状态码差异 ${c.request} 步；结果差异 ${c.outcome} 步；缺少对应步骤 ${c.step} 步；重复歧义 ${c.ambiguous} 步`,
    first?`- 第一处已识别差异：步骤 ${first}`:'- 未识别支持范围内的差异；不代表两份记录完全相同。',
    '',
  ]:[
    '# RetryDiff comparison brief',
    '',
    'Passing run → failing run',
    '',
    `- ${rows.length} aligned or unpaired steps`,
    `- HTTP status differences: ${c.request}; changed outcomes: ${c.outcome}; unpaired steps: ${c.step}; uncertain repeats: ${c.ambiguous}`,
    first?`- First supported difference: step ${first}`:'- No supported difference was detected; the runs may still differ.',
    '',
  ];
  const details:string[]=[];
  const code=(s:unknown)=>typeof s==='string'&&/^[1-5][0-9]{2}$/.test(s)?s:'—';
  rows.forEach((r,i)=>{
    if(r.ambiguous)details.push(zh?`- 步骤 ${i+1}：重复动作无法确定配对`:`- Step ${i+1}: repeated action could not be paired`);
    for(const s of r.signals){
      const msg=s.kind==='request'?`HTTP ${code(s.left)} → ${code(s.right)}`:s.kind==='outcome'
        ?(zh?'记录的步骤结果不同':'recorded outcome changed')
        : (r.left?(zh?'仅通过版有这一步':'only on passing side'):(zh?'仅失败版有这一步':'only on failing side'));
      details.push(zh?`- 步骤 ${i+1}：${msg}`:`- Step ${i+1}: ${msg}`);
    }
  });
  lines.push(...details.slice(0,max));
  if(details.length>max)lines.push(zh?`- 另有 ${details.length-max} 条未列出。`:`- ${details.length-max} additional entries omitted.`);
  lines.push('',zh?'仅供定位线索，不能确认根因。摘要不包含源文件名、请求地址、选择器、报错原文或图像。':'Evidence is not a confirmed root cause. Source filenames, request addresses, selectors, raw errors and images are not included.');
  return lines.join('\n')+'\n';
}

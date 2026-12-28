'use client'
import {useState,useEffect,useRef} from 'react'
import {ArrowRight,ArrowLeft,ChevronRight,RotateCcw,Clock3,Check,BookOpen,ChartNoAxesColumn,Waypoints,GraduationCap,Pause,Play,ScanLine,Layers,Info,X,LoaderCircle,CornerDownLeft} from 'lucide-react'
import Sea from './Sea'
import SlmPanel from './SlmPanel'
function Mark(){return <svg width="38" height="40" viewBox="0 0 42 42" fill="none" aria-hidden="true">{[0,1,2].map(i=><path key={i} d="M4 24 Q6 10 17 10 C27 10 29 22 39 12" transform={'translate(0 '+(i*7-4)+')'} stroke="currentColor" strokeWidth="3.6" strokeLinecap="round"/>)}</svg>}
const date=x=>new Date(x).toLocaleDateString('en',{day:'numeric',month:'short'})
const titles=['Array indexing','Sorted order','Interval length','Midpoint','Choosing a half','Moving bounds','Termination','Search traces','Duplicate keys','Search complexity']
const tabs=['Overview','Practice','Profile','Class demo']
function Trace(){
 const [step,set]=useState(0),[play,toggle]=useState(true)
 useEffect(()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)toggle(false)},[])
 useEffect(()=>{if(!play)return;const id=setTimeout(()=>set((step+1)%3),step===2?4500:3200);return ()=>clearTimeout(id)},[step,play])
 const a=[3,8,12,17,24,31,46],mid=[3,5,4][step]
 return <article className="glass trace">
 <div className="line"><span className="tag"><i/> Interactive trace</span><button className="round" aria-label={play?'Pause trace':'Play trace'} onClick={()=>toggle(!play)}>{play?<Pause/>:<Play/>}</button></div>
 <h2>Binary search</h2>
 <p>Find <b>24</b> in a sorted array.</p>
 <div className="tracegrid"><div className="marker" style={{left:((mid+.5)/7*100)+'%'}}>mid</div>
 {a.map((x,i)=><div key={x} className={(i===mid?'active ': '')+(step&&i<=3||step===2&&i>=5?'fade':'')}><b>{x}</b><small>{i}</small></div>)}</div>
 <p className="stepnote">{['17 is too small. Keep the right half.','31 is too large. Move the upper bound left.','24 found at index 4 in three comparisons.'][step]}</p>
 <div className="line bottom"><div className="steps">{a.slice(0,3).map((_,i)=><button aria-label={'Step '+(i+1)} key={i} className={i===step?'chosen':''} onClick={()=>{toggle(false);set(i)}}/>)}<small>0{step+1} / 03</small></div><button className="round" aria-label="Advance trace" onClick={()=>{toggle(false);set((step+1)%3)}}>{step===2?<RotateCcw/>:<ArrowRight/>}</button></div>
 </article>
}
function Profile({s}){
 const h=s.history
 const stats=Array.isArray(s.profile)&&s.profile.length===7
  ? s.profile.map(d=>[d.title,d.value,d.detail,d.sufficient])
  : [['Concept understanding','More evidence needed','Awaiting practice',false]]
 return <div className="wide"><div className="eyebrow">YOUR LEARNING HISTORY</div><h1>Learning <em>profile.</em></h1><p>Seven views of your practice. These are observations, not a grade. Values marked * are below the minimum evidence threshold.</p>
 <div className="cards">{stats.map(([title,value,desc,sufficient])=><article className="glass stat" key={title}><b>{title}</b><h2>{value}</h2><small>{desc}</small>{!sufficient&&<span className="min-note">More evidence needed</span>}</article>)}</div>
 <article className="glass panel"><h2>Review schedule</h2>{s.reviews.length?s.reviews.map(r=><p key={r.id}>{date(r.due)} · {titles[r.c]}</p>):<p>Complete a transfer task to schedule your next check.</p>}
 <h2>Recent answers</h2>{h.length?h.slice(-12).reverse().map((r,i)=><div className="line row" key={i}><span>{date(r.at)} · {titles[r.c]} <small>{r.id} · {r.kind}</small></span><b>{r.ok?'Correct':'Review'}</b></div>):<p>Your first assessment will appear here.</p>}</article></div>
}
function ClassDemo(){
 const [i,pick]=useState(0),[demo,setDemo]=useState(null),[err,setErr]=useState('')
 useEffect(()=>{
  fetch('/api/demo',{cache:'no-store'}).then(r=>r.json()).then(d=>{if(d?.learners?.length)setDemo(d.learners);else setErr('Unable to load replay.')}).catch(()=>setErr('Unable to load replay.'))
 },[])
 if(err)return <div className="wide"><p>{err}</p></div>
 if(!demo)return <div className="wide"><p>Replaying two simulated 8/10 sessions through the real engine…</p></div>
 const p=demo[i]
 return <div className="wide"><div className="eyebrow">INSTRUCTOR PREVIEW · SIMULATED REPLAY (REAL ENGINE)</div><h1>Same score. <em>Different paths.</em></h1>
 <p>Two synthetic learners both score 8 / 10. Select a learner to see how the real prerequisite engine branches and updates after a follow-up probe.</p><div className="classgrid">
 <div>{demo.map((d,k)=><button key={d.label} className={'glass person '+(i===k?'picked':'')} onClick={()=>pick(k)}>{d.label}<b>{d.score}</b><ChevronRight/></button>)}</div>
 <article className="glass panel"><small>{p.label} · Simulated · Binary search</small><h2>{p.initialFocus}</h2><p>{p.initialNote}</p>
 <div className="path"><Waypoints/>{p.initialTopic}{p.initialTopic!==p.initialFocus&&<><ChevronRight/>{p.initialFocus}</>}</div>
 {titles.map((t,k)=><div className="line row" key={t}>{t}<b>{p.missedFlags.includes(k)?'Review':'Correct'}</b></div>)}
 <h3>Follow-up probe ({p.probeOutcome})</h3><p>{p.probePrompt}</p><p><b>After probe:</b> {p.afterProbeNote}</p></article></div></div>
}
function Quiz({s,send,busy}){
 const q=s.question,[choice,choose]=useState(null),log=useRef([]),origin=useRef(0)
 function event(kind,n){if(log.current.length<94||kind==='select')log.current.push({kind,n,t:Math.min(86400000,Math.round(performance.now()-origin.current))})}
 useEffect(()=>{
  origin.current=performance.now();let hidden
  const visibility=()=>{if(document.hidden){event('hide');hidden=performance.now()}else{if(hidden)origin.current+=performance.now()-hidden;event('show')}}
  document.addEventListener('visibilitychange',visibility);return ()=>document.removeEventListener('visibilitychange',visibility)
 },[])
 function select(i){if(!busy&&log.current.length<96){event('select',i);choose(i)}}
 function submit(){if(!busy&&choice!=null)send('answer',{answer:choice,id:q.id,events:log.current})}
 useEffect(()=>{function key(e){if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
 if(/^[1-4]$/.test(e.key))select(Number(e.key)-1)
 if(e.key==='Enter'&&e.target.tagName!=='BUTTON')submit()}
 window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)})
 return <article className="glass panel quiz">
 <div className="line"><span className="tag"><i/>{s.round.type}</span> {s.position} / {s.round.total}</div>
 <progress max={s.round.total} value={s.position}/>
 <small>{titles[q.c]} · Use zero-based indices and inclusive bounds</small>
 <h2>{q.prompt}</h2>
 {!!q.arr.length&&<div className="array">{q.arr.map((x,i)=><span key={i}>{x}</span>)}</div>}
 <div className="answers">{q.options.map((o,i)=><button key={i} aria-pressed={choice===i} disabled={busy} className={choice===i?'picked':''} onClick={()=>select(i)}><small>{i+1}</small>{o}</button>)}</div>
 <div className="line"><small>Choose 1–4 or tap an answer</small><button className="primary" disabled={choice===null||busy} onClick={submit}>{busy?'Saving…':'Submit'} <CornerDownLeft/></button></div>
 </article>
}
function Results({s,send,busy}){
 return <article className="glass panel quiz"><span className="tag"><i/>{s.round.type} complete</span><h2>{s.round.correct} of {s.round.total} correct</h2>
 <p>{s.note}</p>
 {s.focus!=null&&<div className="path"><Waypoints/>{titles[s.topic]}{s.topic!==s.focus&&<><ChevronRight/>{titles[s.focus]}</>}</div>}
 <SlmPanel context={s.reasoningContext} fallback={s.reasoning}/>
 {s.lesson&&<p className="lesson">{s.lesson}</p>}
 <button className="primary" disabled={busy} onClick={()=>send(s.next?'continue':'start')}>{({probe:'Check this skill',practice:'Try guided practice',transfer:'Test your understanding'})[s.next]||'New assessment'} <ArrowRight/></button>
 <h3>Answer review</h3>{s.results.map(r=><details key={r.id}><summary>{r.ok?'✓':'○'} &nbsp; {titles[r.c]} ({r.id})</summary><p>{r.prompt}</p><p>Your choice: {r.choice} · Answer: {r.answer}</p><b>{r.why}</b></details>)}
 </article>
}
export default function Home(){
 const [s,update]=useState(null),[tab,setTab]=useState(0),[busy,wait]=useState(false),[error,setError]=useState(''),[info,show]=useState(false)
 const guard=useRef(false)
 const go=n=>{setTab(n);window.scrollTo(0,0)}
 async function send(action,extra={}){
  if(guard.current)return
  guard.current=true;wait(true);setError('')
  try{
   let r=await fetch('/api/learn',action?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:s.version,requestId:crypto.randomUUID(),action,...extra})}:{cache:'no-store'})
   const data=await r.json()
   if(!r.ok)throw Error(data.error)
   update(data);if(action)go(action==='reset'?0:1)
  }catch(e){setError(e.message||'Unable to connect.')}finally{guard.current=false;wait(false)}
 }
 useEffect(()=>{send()},[])
 const active=s?.phase==='quiz',result=s?.phase==='result'
 const start=()=>active||result?go(1):send('start')
 return <><Sea still={tab!==0}/><div className="wash"/><div className="shell">
 <header><button className="brand" onClick={()=>go(0)}><Mark/>CognitiveLearn</button>
 <nav>{tabs.map((t,i)=><button key={t} aria-current={tab===i?'page':undefined} onClick={()=>go(i)}>{t}</button>)}</nav>
 <button aria-label="How it works" className="glass help" onClick={()=>show(true)}><Info/> <span>How it works</span></button></header>
 {error&&<div className="alert" role="alert">{error} <button onClick={()=>location.reload()}>Refresh</button></div>}
 <main key={tab}>
 {tab===0?<><div className="hero"><div className="intro"><div className="eyebrow"><span/> DSA &nbsp; / &nbsp; BINARY SEARCH</div>
 <h1>Learn how<br/><em>you think.</em></h1>
 <p>Explore how you solve problems. Find the concepts worth revisiting, one question at a time.</p>
 <button className="primary" disabled={!s||busy} onClick={start}>{active?'Resume assessment':result?'View results':'Start assessment'}{busy?<LoaderCircle/>:<ArrowRight/>}</button>
 <small className="duration"><Clock3/>10 questions &nbsp; · &nbsp; About 5 min</small></div><Trace/></div>
 <div className="glass strip">{[[BookOpen,'01','Take the quiz','Trace a search by hand'],[Waypoints,'02','Find the gap','Check a prerequisite'],[ChartNoAxesColumn,'03','See your progress','Track seven dimensions']].map(([Icon,k,t,d],i)=><button key={k} onClick={()=>i===0?go(1):i===1?show(true):go(2)}><span className="bubble"><Icon/></span><span><b>{t}</b><small>{d}</small></span><ChevronRight/></button>)}</div></>:tab===3?<ClassDemo/>:!s?<p>Loading your study session…</p>:tab===2?<Profile s={s}/>:active?<Quiz key={s.version} s={s} send={send} busy={busy}/>:result?<Results s={s} send={send} busy={busy}/>:<article className="glass quiz panel"><div className="eyebrow">BEFORE YOU BEGIN</div><h2>Binary search</h2><p>Ten untimed questions, from array indexing to search complexity. Use zero-based indices and inclusive bounds. You can return after any submitted answer.</p><p>We save your choices, answer changes and active response time for your private profile.</p><button className="primary" onClick={start} disabled={busy}>Begin <ArrowRight/></button></article>}
 {s?.reviews.some(r=>r.due<=Date.now())&&!active&&<button className="primary" onClick={()=>send('review')}>Start due review <ArrowRight/></button>}
 </main>
 <footer><span>COGNITIVELEARN &nbsp; / &nbsp; STUDY PREVIEW</span><button onClick={()=>show(true)}>Session & privacy</button></footer></div>
 {info&&<div className="scrim" onClick={()=>show(false)}><article className="glass panel modal" role="dialog" aria-modal="true" aria-label="How it works" onClick={e=>e.stopPropagation()}><button className="round close" autoFocus onClick={()=>show(false)} aria-label="Close"><X/></button><h2>How it works</h2>
 <p>Answer ten questions. A prerequisite map links your mistakes to skills worth checking. A correct follow-up can change the recommendation.</p>
 <p>Try a worked example, then a fresh task. A successful transfer schedules two reviews. The study preview uses rules. The class examples are fictional.</p>
 <h3>Your session</h3><p>Starting saves your choices, changes, visibility events and response times in private storage for 30 days after your last save. A browser cookie reconnects this device. Anyone using this browser profile may see your progress. No account or research enrollment is required.</p>
 <button className="danger" disabled={busy||!s} onClick={()=>{if(confirm('Delete this session and its history?')){show(false);send('reset')}}}>Delete my progress</button></article></div>}
 </>
}


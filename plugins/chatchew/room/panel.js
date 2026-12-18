const channel=new BroadcastChannel('chatchew:'+location.pathname)
channel.onmessage=()=>window.close()
channel.postMessage('replace')
let resize,last,prev
function fit(){if(outerWidth!==344||outerHeight!==452)window.resizeTo(344,452)}
fit()
addEventListener('resize',()=>{clearTimeout(resize);resize=setTimeout(fit,120)})
function renderSnapshot(pet){
  if(!pet){draw(null);window.close();return}
  const key=JSON.stringify(pet)
  if(last===key)return
  last=key
  draw(pet)
  if(prev!==undefined&&pet.lastMeal?.xp>prev&&pet.lastMeal.xp<=pet.xp)celebrate(pet.lastMeal.axis)
  prev=pet.xp
}

// 표시는 기기의 파일에서 즉시 읽는다. 다른 기기와 앱의 변경은 연결된 창에서만 확인한다.
;(()=>{
  let feed,localTimer,remoteTimer,reading=false,fetching=false,again=false
  function load(file,next){
    const script=document.createElement('script')
    const src=new URL(file,location.href)
    src.searchParams.set('v',String(Date.now()))
    script.src=src.href
    script.onload=script.onerror=()=>{script.remove();next()}
    document.head.append(script)
  }
  function local(){
    clearTimeout(localTimer)
    if(reading){again=true;return}
    reading=true
    const done=()=>{
      reading=false
      localTimer=setTimeout(local,again?0:document.hidden?5000:1200)
      again=false
    }
    const snapshot=()=>load('current.js',done)
    if(window.renderLook)load('look.js',snapshot)
    else snapshot()
  }
  function schedule(ms){
    clearTimeout(remoteTimer)
    remoteTimer=setTimeout(refresh,ms)
  }
  window.connectRoom=value=>{
    feed=value
    if(!feed)return
    if(!feed.port){schedule(400);return}
    schedule(0)
  }
  async function refresh(){
    if(fetching)return
    if(!feed?.port){
      load('live.js',()=>{})
      return
    }
    const current=feed
    fetching=true
    try{
      const res=await fetch('http://127.0.0.1:'+current.port+'/refresh',{
        method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
        signal:AbortSignal.timeout(5000),body:current.nonce
      })
      if(res.status===410){feed=null;local();return}
      if(res.ok)local()
    }catch{
      // 다시 연결한 창의 수신기 주소나 일시적인 네트워크 오류를 다음 조회에서 확인한다.
      feed=undefined
    }finally{
      fetching=false
      if(feed!==null)schedule(document.hidden?30000:4500)
    }
  }
  function focus(){
    local()
    if(feed!==null)schedule(0)
  }
  addEventListener('focus',focus)
  addEventListener('pageshow',e=>{if(e.persisted)focus()})
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)focus()})
  local()
  refresh()
})()

// 승인 안내가 나타나도 입력 중인 창의 포커스는 그대로 유지한다.
;(()=>{
  const box=document.getElementById('choice')
  const [later,approve]=box.querySelectorAll('button')
  const title=box.querySelector('strong'),note=box.querySelector('span')
  let current,lastToken,done,waiting
  window.renderChoice=data=>{
    if(!data||data.expires<=Date.now()){
      box.hidden=true
      current=null
      return
    }
    if(data.token===lastToken)return
    lastToken=data.token
    current=data
    title.textContent=data.label+' 모습을 그릴까요?'
    note.textContent='한 장을 그리면 '+data.service+' 사용량이 소모돼요.'
    later.disabled=approve.disabled=false
    box.hidden=false
  }
  async function choose(event){
    const data=current
    if(!event.isTrusted||!data||waiting||done===data.token||Date.now()>=data.expires)return
    waiting=true
    later.disabled=approve.disabled=true
    const decision=event.currentTarget===approve?'approve':'later'
    try{
      const res=await fetch('http://127.0.0.1:'+data.port+'/choice',{
        method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
        signal:AbortSignal.timeout(3500),body:decision+'.'+data.token
      })
      if(!res.ok)throw Error()
      done=data.token
      if(data===current)box.hidden=true
    }catch{
      if(data===current){
        title.textContent='대화에서 다시 요청해 주세요'
        note.textContent='“츄 AI 진화 재시도”를 입력하세요.'
        later.disabled=false
      }
    }finally{waiting=false}
  }
  approve.onclick=later.onclick=choose
  function watch(){
    const script=document.createElement('script')
    script.src=new URL('choice.js?v='+Date.now(),location.href).href
    script.onload=script.onerror=()=>{script.remove();setTimeout(watch,document.hidden?5000:1200)}
    document.head.append(script)
  }
  watch()
})()

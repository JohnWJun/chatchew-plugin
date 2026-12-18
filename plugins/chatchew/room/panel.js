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
  if(prev!==undefined&&pet.xp>prev&&pet.meal&&pet.lastMeal?.xp===pet.xp&&pet.lastMeal.axis===pet.meal)celebrate(pet.meal)
  prev=pet.xp
}
function refresh(){
  const script=document.createElement('script')
  script.src=new URL('current.js',location.href).href
  script.onload=script.onerror=()=>{script.remove();setTimeout(refresh,document.hidden?5000:1200)}
  document.head.append(script)
}
refresh()

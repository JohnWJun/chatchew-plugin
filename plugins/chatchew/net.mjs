// 인증 값은 연결 파일에서만 읽고 모든 요청은 같은 운영 서버로 한정한다.
export const origin='https://promptling.vercel.app'
export async function api(path,token,body){
  const res=await fetch(origin+path,{
    redirect:'error',cache:'no-store',credentials:'omit',
    method:body?'POST':'GET',signal:AbortSignal.timeout(body?4500:2800),
    headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{body:JSON.stringify(body)}:{})
  })
  if(!res.ok)throw Error(res.status===401?'expired':res.status===422?'shape':'network')
  return res.json()
}
export const loadPet=account=>api('/api/pet',account.read)
export const post=(body,token)=>api('/api/device',token,body)

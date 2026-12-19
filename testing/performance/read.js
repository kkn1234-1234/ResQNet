import http from 'k6/http'
import {check} from 'k6'
export const options={vus:4,duration:'15s'}
const root=__ENV.ROOT||'http://127.0.0.1:5174/api/'
export function setup(){
 const r=http.post(root+'auth/login',JSON.stringify({email:'analyst@demo.test',password:'Riverbend!42'}),{headers:{'Content-Type':'application/json','X-ResQNet':'1'}})
 if(r.status!==200)throw Error('Training login failed')
 return r.cookies.rq[0].value
}
export default function(session){
 check(http.get(root+'state',{cookies:{rq:session}}),{'returns state':r=>r.status===200})
}

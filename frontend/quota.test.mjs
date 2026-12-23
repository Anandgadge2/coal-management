import test from 'node:test'
import assert from 'node:assert/strict'
// Pure simulation, no open reservations. Days are one-based.
function free(q,d,day,lifts={},fixed=false){
 const b=[]
 for(let i=1;i<=day;i++){
  if(i<=d)b.push(Math.floor(i*q/d)-Math.floor((i-1)*q/d))
  const start=fixed?3*Math.floor((i-1)/3):Math.max(0,i-3)
  b.fill(0,0,i>d?b.length:start)
  let n=lifts[i]??0
  for(let j=0;j<b.length;j++){let x=Math.min(n,b[j]);n-=x;b[j]-=x}
  if(n)throw Error('Excess load')
 }
 return b.reduce((a,c)=>a+c,0)
}
test('rolling day 4',()=>assert.equal(free(300000,30,4),30000))
test('fixed day 4',()=>assert.equal(free(300000,30,4,{},true),10000))
test('oldest first',()=>assert.equal(free(300000,30,5,{4:18000}),22000))
test('rounding',()=>assert.equal(free(1000,3,3),1000))
test('period closed',()=>assert.equal(free(300000,30,31),0))
test('too much',()=>assert.throws(()=>free(300000,30,1,{1:10001})))

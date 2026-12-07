// C02 (TESTS.md): fit and grade the title-weekend re-rank; input from tools/cfp/pull.js. The 2026 holdout (Dec 1 ranking, the bracket) is typed in below.
const H=require(process.argv[2]);
const seasons=[];
for(const [y,s] of Object.entries(H)){if(!s.pre||!s.fin||!s.fin.ranks.length||!s.games.length)continue;
 seasons.push({y,pre:new Map(s.pre.ranks.map(r=>[r.id,r.rk])),fin:new Map(s.fin.ranks.map(r=>[r.id,r.rk])),games:s.games.map(g=>{const [a,b]=g.teams;return a.w?{w:a.id,l:b.id,m:a.s-b.s}:{w:b.id,l:a.id,m:b.s-a.s}})});}
// 2026: pre = Dec 1 ranking; final = the bracket's seeds 1-11 (12 is Boise, placed as a champion, not ranked)
const pre26='1:61 2:254 3:251 4:87 5:2633 6:2390 7:154 8:252 9:2641 10:2294 11:84 12:30 13:333 14:26 15:201 16:12 17:2483 18:248 19:57 20:194 21:145 22:264 23:2 24:96 25:275'.split(' ').map(x=>x.split(':'));
const fin26='1:61 2:254 3:87 4:154 5:251 6:2633 7:2390 8:252 9:84 10:2641 11:2294'.split(' ').map(x=>x.split(':'));
const S26={y:'2026',pre:new Map(pre26.map(([r,id])=>[id,+r])),fin:new Map(fin26.map(([r,id])=>[id,+r])),games:[{w:'61',l:'251',m:17},{w:'154',l:'2390',m:3},{w:'84',l:'26',m:10},{w:'254',l:'2641',m:1}],top:11};
// re-rank: score = pre rank - a (won) + b (lost), +/- u more when the result is an upset by the pre ranking
function rerank(s,{a,b,u}){
 const sc=new Map();for(const [id,r] of s.pre)sc.set(id,r);
 for(const g of s.games){const pw=s.pre.get(g.w),pl=s.pre.get(g.l);const up=pw!=null&&(pl==null?false:pw>pl);
  if(pw!=null)sc.set(g.w,pw-a-(up?u:0));if(pl!=null)sc.set(g.l,pl+b+(up?u:0));}
 const order=[...sc].sort((x,y)=>x[1]-y[1]||s.pre.get(x[0])-s.pre.get(y[0])).map(x=>x[0]);
 return new Map(order.map((id,i)=>[id,i+1]));
}
function grade(s,p){const top=s.top||12;const fin=[...s.fin].filter(([,r])=>r<=top);
 const pr=(id)=>p.get(id)??26;
 const err=fin.reduce((t,[id,r])=>t+Math.abs(pr(id)-r),0)/fin.length;
 const bye=fin.filter(([id,r])=>r<=4&&pr(id)>4).length;
 const set=fin.filter(([id])=>pr(id)>top).length;
 const exact=fin.filter(([id,r])=>pr(id)===r).length;
 return {err,bye,set,exact,n:fin.length};}
const tot=(list,par)=>list.reduce((t,s)=>{const g=grade(s,rerank(s,par));return {err:t.err+g.err/list.length,bye:t.bye+g.bye,set:t.set+g.set,exact:t.exact+g.exact}},{err:0,bye:0,set:0,exact:0});
const grid=[];for(let a=0;a<=4;a+=0.5)for(let b=0;b<=6;b+=0.5)for(let u=0;u<=4;u+=0.5)grid.push({a,b,u});
const best=(list)=>grid.map(p=>[p,tot(list,p)]).sort((x,y)=>x[1].err-y[1].err||x[1].bye-y[1].bye)[0];
const zero={a:0,b:0,u:0};
const f=(t)=>`err ${t.err.toFixed(3)} byes missed ${t.bye} field missed ${t.set} exact ${t.exact}`;
console.log('fixed (all 2015-25):',f(tot(seasons,zero)));
const B=best(seasons);console.log('best in-sample:',JSON.stringify(B[0]),f(B[1]));
for(const p of [{a:1,b:1,u:0},{a:1,b:2,u:0},{a:1,b:2,u:1},{a:1.5,b:2,u:1},{a:1,b:2,u:2}])console.log(JSON.stringify(p),f(tot(seasons,p)));
// leave one season out
let lo={err:0,bye:0,set:0,exact:0},lz={err:0,bye:0,set:0,exact:0};const picks=[];
for(const s of seasons){const [p]=best(seasons.filter(x=>x!==s));picks.push(`${s.y}:${p.a}/${p.b}/${p.u}`);const g=grade(s,rerank(s,p)),z=grade(s,rerank(s,zero));
 for(const k in lo){lo[k]+=k==='err'?g[k]/seasons.length:g[k];lz[k]+=k==='err'?z[k]/seasons.length:z[k]}
 console.log(s.y,'fit',JSON.stringify(p),'err',g.err.toFixed(2),'vs',z.err.toFixed(2),'byes',g.bye,'vs',z.bye)}
console.log('LOSO re-rank:',f(lo));console.log('LOSO fixed:  ',f(lz));
// bootstrap seasons for the err difference (LOSO)
const d=seasons.map(s=>{const [p]=best(seasons.filter(x=>x!==s));return grade(s,rerank(s,zero)).err-grade(s,rerank(s,p)).err});
let bs=[];for(let i=0;i<2000;i++){let t=0;for(let j=0;j<d.length;j++)t+=d[Math.floor(Math.random()*d.length)];bs.push(t/d.length)}bs.sort((a,b)=>a-b);
console.log('LOSO err gain per season',(d.reduce((a,b)=>a+b)/d.length).toFixed(3),'90%',bs[100].toFixed(3),bs[1900].toFixed(3),'better in',d.filter(x=>x>0).length,'of',d.length,'worse in',d.filter(x=>x<0).length);
// 2026 held out
console.log('2026 fixed:',JSON.stringify(grade(S26,rerank(S26,zero))),'fit:',JSON.stringify(grade(S26,rerank(S26,B[0]))));
const p26=rerank(S26,B[0]);console.log('2026 with fit:',[...p26].slice(0,12).map(([id,r])=>r+':'+id).join(' '));

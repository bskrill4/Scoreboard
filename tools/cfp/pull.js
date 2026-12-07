// C02 (TESTS.md): node tools/cfp/pull.js hist.json (2014-2025 from ESPN), then node tools/cfp/fit.js ./hist.json. Add each new season to the range and the 2026 lists below.
// Pull, for each season, the last committee ranking before title weekend and the final one, plus the title games between.
const fs=require('fs');
const out=process.argv[2];
const J=async(u)=>{for(let i=0;i<4;i++){try{const r=await fetch(u.replace('http://','https://'));if(r.ok)return r.json();if(r.status===404)return null}catch(e){}await new Promise(r=>setTimeout(r,800))}return null};
(async()=>{
 const res={};
 for(let y=2014;y<=2025;y++) // next December: y<=2026{
  const idx=await J(`https://sports.core.api.espn.com/v2/sports/football/leagues/college-football/seasons/${y}/rankings/21`);
  if(!idx){console.log(y,'none');continue}
  const lists=[];
  for(const ref of idx.rankings){const d=await J(ref.$ref);if(d&&d.ranks?.length)lists.push({date:d.date,name:d.headline||d.name,ranks:d.ranks.map(r=>({id:r.team.$ref?r.team.$ref.match(/teams\/(\d+)/)[1]:String(r.team.id),rk:r.current}))})}
  lists.sort((a,b)=>a.date<b.date?-1:1);
  const [pre,fin]=lists.slice(-2);
  // title games: scoreboard between the two dates
  const d0=new Date(pre.date),d1=new Date(fin.date);
  const days=[];for(let t=+d0+864e5;t<=+d1;t+=864e5)days.push(new Date(t).toISOString().slice(0,10).replace(/-/g,''));
  const games=[];
  for(const day of days){const sb=await J(`https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?dates=${day}&groups=80&limit=300`);
   for(const e of sb?.events||[]){const c=e.competitions[0];const notes=(c.notes||[]).map(n=>n.headline).join('|');
    if(!/championship/i.test(notes)||c.status.type.state!=='post')continue;
    const cs=c.competitors.map(x=>({id:String(x.team.id),name:x.team.location,s:+x.score,w:!!x.winner}));
    games.push({note:notes,date:e.date,teams:cs})}}
  res[y]={pre:{date:pre.date,ranks:pre.ranks},fin:{date:fin.date,ranks:fin.ranks},games,names:{}};
  console.log(y,pre.date,fin.date,games.length);
 }
 fs.writeFileSync(out,JSON.stringify(res));
})();

import {titles, prizes, cups, cupUrl, readCup, recordRound, referenceClock, targets, rivals, paints, pursuit, arrival} from "./championship.js?v=2";
import {replayFrameAt, formatTime} from "./simulation.js?v=0.6.0-tour9";
import {replayCheckpointSplits} from "./race-feedback.js?v=0.6.0-tour9";

export function setupCup(params,track,courses,pace){
  const cup=cups.find(c=>String(c.id)===params.get("cup") && c.legs.includes(track.id));
  if(!cup || !pace || track.short) return null;
  const round=cup.legs.indexOf(track.id), prior=readCup(cup);
  if(prior.times.length<round)return null;
  const times=targets(cup,round,track);
  const clock=referenceClock(pace,replayCheckpointSplits(pace));
  const $=id=>document.getElementById(id);
  document.body.classList.add("cup");
  const title=cup.name+"  /  "+(round+1)+" of 3";
  const intro=document.createElement("p");
  intro.className="cup-intro";
  const pole=times.indexOf(Math.min(...times));
  intro.textContent=title+"  ·  Beat "+rivals[pole]+" at "+formatTime(times[pole])+" for 10 pts";
  $("start-title").after(intro);
  $("start-title").textContent=track.name;
  $("start-card").querySelector("span").textContent="RIVAL CUP · ROLLING START";
  const board=document.createElement("section"),hud=document.createElement("output");
  hud.id="race-order";board.id="cup-board";
  $("game").append(hud);
  $("result-pb").after(board);
  let last=-1,place=1;
  return {
    step(race,drivers,position){
      const live=race.state==="racing";
      hud.hidden=!live;
      if(!live && race.state!=="countdown"){
        drivers.receive([null,null,null],paints);
        last=-1;
        return;
      }
      drivers.receive(times.map((time,i)=>{
        if(race.time>=time)return null;
        const [,x,y,z,...q]=replayFrameAt(pace,pursuit(race.time,time,pace.time,i));
        // Fan the three silhouettes out only on the wide, straight grid.
        const offset=(i-1)*3.2*Math.max(0,1-race.time/6);
        return [x,y,z+offset,...q];
      }),paints);
      if(!live){last=-1;return}
      if(race.time>=last && race.time-last<.08)return;
      last=race.time;
      const t=clock(position,race.checkpoint);
      if(t===null)return;
      const gaps=times.map((time,i)=>race.time-arrival(t,time,pace.time,i));
      place=1+gaps.filter(g=>g>0).length;
      const closest=gaps.reduce((a,b)=>Math.abs(a)<Math.abs(b)?a:b);
      hud.textContent="P"+place+" / 4   "+(race.time<1?"":rivals[gaps.indexOf(closest)]+" "+(closest>0?"+":"")+closest.toFixed(2)+"s");
    },
    finish(race){
      board.replaceChildren();
      if(!race.eligible){
        board.textContent="Clean finish required. Retry this leg to score.";
        return;
      }
      const {order,saved,best,newTitle,won}=recordRound(cup,courses,prior,round,race.time);
      prior.best=best;prior.won=won;
      const heading=document.createElement("h3");
      const rank=order.findIndex(r=>!r.id)+1;
      heading.textContent=round===2 ? (rank===1 ? "CUP CHAMPION" : "CUP FINISH · P"+rank)+"  /  "+cup.name : title+"  ·  Standings";
      board.append(heading);
      order.forEach((row,i)=>{
        const line=document.createElement("div");
        line.textContent=(i+1)+"   "+row.name+"  ·  P"+row.place+" this leg";
        const score=document.createElement("b");
        score.textContent=row.points+" pts";
        line.append(score);
        line.style.color=row.id?"#"+paints[row.id-1].toString(16):"#fff";
        board.append(line);
      });
      const note=document.createElement("p");
      note.textContent=!saved?"Cup could not be saved on this device.":round===2?"Best score  "+best+" / 30":"10 · 6 · 4 · 2 pts per leg. Total time breaks ties.";
      board.append(note);
      if(newTitle){
        const count=titles(courses).length;
        const prize=prizes.find(p=>p.wins===count);
        if(prize){
          const reward=document.createElement("a");
          reward.className="driveLink";
          reward.href="garage.html?prize="+prize.id;
          reward.textContent=prize.name+" unlocked · View in Garage ›";
          board.append(reward,document.createElement("br"));
        }
      }
      const next=document.createElement("a");
      next.className="driveLink";
      next.href=round===2||!saved?"?cups=1":cupUrl(cup,round+1);
      next.textContent=round===2||!saved?"All cups":"Next race  ›";
      board.append(next);
    },
  };
}

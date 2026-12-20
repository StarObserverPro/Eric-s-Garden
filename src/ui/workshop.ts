import { labels,checkTask,draftFor,nextTask,STEPS,STAGES,TASKS,type AtlasSave } from "../game/farm-map";
import type { Zone,Job } from "../game/geometry";
import { flowersJob,nurseryJob } from "../game/shape-jobs";
import { plotJob } from "../game/plot-jobs";
import { spaceJob } from "../game/space-jobs";
import { renderSpaceBoard } from "./space-board";
import { fieldBoard } from "./field-board";
import { fillPrompt } from "./prompt";
import { hudArtImage } from "./general-hud-art";
import "./workshop.css";

function getJob(zone:Zone,level:number,step:number): Job {
  switch(zone) {
    case "nursery":return nurseryJob(level,step);
    case "flowers":return flowersJob(level,step);
    case "water":case "barn":return spaceJob(zone,level,step);
    default:return plotJob(zone,level,step);
  }
}

export function mountWorkshop(data:AtlasSave, persist:()=>void, credit:()=>void, exit:()=>void) {
  const panel=document.createElement("section");
  panel.id="workshop"; panel.hidden=true;
  panel.setAttribute("aria-labelledby","geoTitle");
  document.body.append(panel);
  const byId=<T extends HTMLElement=HTMLElement>(id:string)=>panel.querySelector<T>("#"+id)!;
  let zone:Zone;
  function silence(){ window.speechSynthesis?.cancel(); }
  function back(){
    silence();
    panel.hidden=true;
    panel.replaceChildren();
    exit();
  }
  function render(reset=false) {
    silence();
    const topic=data.topics[zone], pos=topic.position, level=Math.floor(pos/STEPS), step=pos%STEPS;
    const job=getJob(zone,level,step);
    const draft=draftFor(topic,job,reset);
    const [name,skill]=labels[zone];
    panel.dataset.zone=zone;
    panel.innerHTML=`
      <div class="work-top">
        <button id="geoBack" class="cream">全景</button>
        <h2 id="geoTitle">${name}<small>${skill}</small></h2>
        <div class="work-earned"><b id="geoTotal"></b> / ${TASKS}</div>
      </div>
      <div class="work-route">
        <div id="geoLevels" role="group" aria-label="选择关卡"></div>
        <div id="geoSteps" role="group" aria-label="选择任务"></div>
      </div>
      <div class="work-page">
        <div class="work-request">
          <h3>${job.title}</h3>
          <p id="geoPrompt"></p>
          <div class="work-action">${job.action}</div>
        </div>
        <div id="geoBoard" aria-label="${name}操作区"></div>
        <div class="work-bottom">
          <div class="work-aux">
            <button id="geoSpeak" class="cream">听题</button>
            <button id="geoHint" class="cream">提示</button>
            <button id="geoReset" class="cream">重做</button>
          </div>
          <div id="geoNotice" role="status"></div>
          <div class="work-submit">
            ${job.numberLabel?`<label>${job.numberLabel}<input id="geoNumber" maxlength="2" inputmode="numeric" placeholder="?" autocomplete="off" /></label>`:""}
            <button id="geoCheck" class="work-go">检查</button>
            <button id="geoNext" class="work-go" hidden></button>
          </div>
        </div>
      </div>`;
    byId("geoBack").prepend(document.querySelector("#toAtlas svg")!.cloneNode(true));
    panel.querySelector(".work-earned")!.prepend(hudArtImage("reward-star"));
    byId("geoSpeak").prepend(hudArtImage("utility-speak"));
    byId("geoHint").prepend(hudArtImage("learning-hint"));
    fillPrompt(byId("geoPrompt"),job.prompt);
    byId("geoBack").onclick=back;
    const board=byId("geoBoard"), notice=byId("geoNotice");
    const number=byId<HTMLInputElement>("geoNumber");
    const check=byId("geoCheck"), next=byId("geoNext");
    let solved=false;
    function go(index:number) {
      topic.position=index; persist(); render();
    }
    function stages() {
      byId("geoTotal").textContent=String(topic.completed.length);
      for (const which of ["level","step"] as const) {
        const group=byId(which==="level"?"geoLevels":"geoSteps");
        const isLevel=which==="level";
        group.replaceChildren();
        for (let i=0;i<(isLevel?STAGES:STEPS);i++) {
          const b=document.createElement("button");
          const active=(isLevel?level:step)===i;
          const done=isLevel? topic.completed.filter(v=>Math.floor(v/STEPS)===i).length===STEPS
            :topic.completed.includes(level*STEPS+i);
          b.className="geo-"+which;
          b.dataset[which]=String(i);
          b.textContent=isLevel ? `${i+1} 关` : String(i+1);
          b.setAttribute("aria-pressed",String(active));
          b.dataset.done=String(done);
          const taskIndex=isLevel ? i*STEPS : level*STEPS+i;
          const title=getJob(zone,Math.floor(taskIndex/STEPS),taskIndex%STEPS).title;
          b.title=title;
          b.setAttribute("aria-label",`第 ${i+1} ${isLevel?"关":"题"}，${title}${done?"，已完成":""}`);
          b.onclick=()=>{
            if (!isLevel) return go(taskIndex);
            const tasks=Array.from({length:STEPS},(_,j)=>taskIndex+j);
            go(tasks.find(n=>topic.drafts[n]&&!topic.completed.includes(n)) ??
              tasks.find(n=>!topic.completed.includes(n)) ?? taskIndex);
          };
          group.append(b);
        }
      }
    }
    stages();
    function say(s:string,mode="") { notice.textContent=s; notice.dataset.status=mode; }
    function changed() {
      if (!solved) { say(""); persist(); }
    }
    if (job.grid) fieldBoard(board,zone,job.grid,draft,changed,say);
    else renderSpaceBoard(board,job,draft,changed);
    if (number) {
      number.value=draft.number;
      number.oninput=()=>{
        number.value=number.value.replace(/\D/g,"").slice(0,2);
        draft.number=number.value;
        changed();
      };
      number.onkeydown=e=>{ if (e.key==="Enter" && !e.repeat) {e.preventDefault(); check.click();} };
    }
    byId("geoHint").onclick=()=>say(job.hint,"hint");
    byId("geoReset").onclick=()=>{ render(true); persist(); };
    byId("geoSpeak").onclick=()=>{
      const fail=()=>say("这台设备暂时读不了题，可以点提示。");
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return fail();
      silence();
      const s=new SpeechSynthesisUtterance(job.prompt);
      s.lang="en-US"; s.rate=.83;
      s.onerror=e=>{ if(!["canceled","interrupted"].includes(e.error)) fail(); };
      speechSynthesis.speak(s);
    };
    function success(earned:boolean) {
      solved=true;
      // A finished build can still be inspected from every angle.
      board.dataset.locked="true";
      board.querySelectorAll<HTMLElement>(".geo-grid,.piece-controls,.sb-controls,.sb-editor,.sb-dial,.sb-model")
        .forEach(item => { item.inert=true; });
      if (number) number.disabled=true;
      check.hidden=true;
      next.hidden=false;
      const i=nextTask(topic);
      next.textContent=i<0 ? "回全景" : Math.floor(i/STEPS)!==level ? `去第 ${Math.floor(i/STEPS)+1} 关` : "下一题";
      next.onclick=()=>i<0 ? back() : go(i);
      const label=i<0?"全部完成！":topic.completed.filter(n=>Math.floor(n/STEPS)===level).length===STEPS?"这一关完成啦！":"做对了！";
      say(earned ? label+"  +1 ★" : "已经完成，可以重做。","pass");
      stages();
    }
    check.onclick=()=>{
      if (solved) return;
      const {error,earned}=checkTask(topic,job,draft);
      if (error) return say(error,"retry");
      persist();
      success(earned);
      next.focus({preventScroll:true});
      if (earned) credit();
    };
    if (!reset && topic.completed.includes(pos) && !job.check(draft)) success(false);
    if (!solved && topic.completed.includes(pos)) say("再做一次，不重复计星。");
    panel.scrollTop=0;
  }
  panel.onkeydown=e=>{ if(e.key==="Escape" && !document.querySelector("dialog[open]")) back(); };
  return {open(id:Zone) { zone=id; panel.hidden=false; render(); persist(); byId("geoBack").focus({preventScroll:true}); }};
}

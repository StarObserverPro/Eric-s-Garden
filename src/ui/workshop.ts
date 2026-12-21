import {
  labels,checkTask,draftFor,nextTask,cardAt,changeCard,restartStage,resetDrawing,untouched,
  GROUP,STEPS,STAGES,TASKS,type AtlasSave
} from "../game/farm-map";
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

export function mountWorkshop(data:AtlasSave, persist:()=>void, credit:()=>void, exit:(visit?:Zone)=>void) {
  const panel=document.createElement("section");
  panel.id="workshop"; panel.hidden=true;
  panel.setAttribute("aria-labelledby","geoTitle");
  document.body.append(panel);
  const byId=<T extends HTMLElement=HTMLElement>(id:string)=>panel.querySelector<T>("#"+id)!;
  let zone:Zone;
  function silence(){ window.speechSynthesis?.cancel(); }
  function back(visit?:Zone){
    silence();
    panel.hidden=true;
    panel.replaceChildren();
    exit(visit);
  }
  function render(reset=false,refresh=false) {
    silence();
    const topic=data.topics[zone], pos=topic.position, level=Math.floor(pos/STEPS), step=pos%STEPS;
    let job=getJob(zone,level,cardAt(topic,pos));
    if (refresh && !topic.cleared.includes(pos) && untouched(topic,job) && changeCard(topic))
      job=getJob(zone,level,cardAt(topic,pos));
    if (reset) resetDrawing(topic,pos);
    const draft=draftFor(topic,job,reset);
    const [name,skill]=labels[zone];
    panel.dataset.zone=zone;
    panel.innerHTML=`
      <div class="work-top">
        <button id="geoBack" class="cream">全景</button>
        <h2 id="geoTitle">${name}<small>${skill}</small></h2>
        <button id="geoChoose" class="cream" aria-haspopup="dialog" aria-label="选关与换题，第 ${level+1} 关第 ${step+1} 题">
          <span>${level+1} 关 · ${step+1}/${STEPS}<span id="geoTrail" aria-hidden="true"></span></span><b>选关</b>
        </button>
      </div>
      <dialog id="geoPicker" aria-labelledby="geoPickTitle">
        <div class="pick-head">
          <h3 id="geoPickTitle">${name} <small>已建 <span id="geoTotal"></span>/${TASKS}</small></h3>
          <button class="cream" id="geoClose" aria-label="关闭选关">返回</button>
        </div>
        <div id="geoLevels" role="group" aria-label="选择关卡"></div>
        <div id="geoTasks">
          <h4 id="geoStageTitle"></h4>
          <div id="geoSteps" role="group" aria-label="选择任务"></div>
        </div>
        <div id="geoActions" class="pick-actions">
          <button id="geoSwap" class="cream">换这一题</button>
          <button id="geoRestart" class="cream">整关换题</button>
          <button id="geoContinue" class="work-go">接着做</button>
        </div>
        <div id="geoConfirm" hidden>
          <p id="geoExplain"></p>
          <div class="pick-actions">
            <button id="geoCancel" class="cream">取消</button>
            <button id="geoApply" class="work-go">换题</button>
          </div>
        </div>
      </dialog>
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
            <button id="geoFresh" class="cream" hidden>换题</button>
            <button id="geoReset" class="cream">重做</button>
            <button id="geoVisit" class="cream" hidden>回去看</button>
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
    byId("geoSpeak").prepend(hudArtImage("utility-speak"));
    byId("geoHint").prepend(hudArtImage("learning-hint"));
    fillPrompt(byId("geoPrompt"),job.prompt);
    byId("geoBack").onclick=()=>back();
    byId("geoVisit").onclick=()=>back(zone);
    const board=byId("geoBoard"), notice=byId("geoNotice");
    const number=byId<HTMLInputElement>("geoNumber");
    const check=byId("geoCheck"), next=byId("geoNext");
    let solved=false;
    const picker=byId<HTMLDialogElement>("geoPicker");
    let selected=level;
    const inLevel=(l:number)=>Array.from({length:STEPS},(_,i)=>l*STEPS+i);
    function go(index:number) {
      picker.close();
      topic.position=index;
      render();
      persist();
      byId("geoChoose").focus({preventScroll:true});
    }
    function confirmMode(show:boolean) {
      byId("geoConfirm").hidden=!show;
      byId("geoActions").hidden=show;
      byId("geoLevels").inert=byId("geoTasks").inert=show;
    }
    function stages() {
      confirmMode(false);
      byId("geoTotal").textContent=String(topic.completed.length);
      const trail=byId("geoTrail");
      trail.replaceChildren();
      for(const slot of inLevel(level)) {
        const dot=document.createElement("i");
        dot.className=topic.cleared.includes(slot)?"passed":slot===pos?"here":"";
        trail.append(dot);
      }
      const levels=byId("geoLevels"), steps=byId("geoSteps");
      levels.replaceChildren();
      steps.replaceChildren();
      for(let i=0;i<STAGES;i++) {
        const n=inLevel(i).filter(v=>topic.completed.includes(v)).length;
        const b=document.createElement("button");
        b.className="geo-level";
        b.dataset.level=String(i);
        b.innerHTML=`${i+1} 关<small>${n}/${STEPS}</small>`;
        b.dataset.done=String(n===STEPS);
        b.setAttribute("aria-pressed",String(selected===i));
        b.setAttribute("aria-label",`第 ${i+1} 关，已建 ${n} 步`);
        b.onclick=()=>{
          selected=i;
          stages();
          levels.children[i]!.scrollIntoView({block:"nearest"});
          (levels.children[i] as HTMLButtonElement).focus({preventScroll:true});
        };
        levels.append(b);
      }
      const tasks=inLevel(selected);
      const first=tasks.find(v=>topic.drafts[v]&&!topic.cleared.includes(v))??
        tasks.find(v=>!topic.cleared.includes(v))??tasks[0]!;
      const nextPos=selected===level && !topic.cleared.includes(pos)?pos:first;
      byId("geoStageTitle").textContent=getJob(zone,selected,0).title+" · 第 "+(selected+1)+" 关";
      for(let i=0;i<STEPS;i++) {
        const slot=tasks[i]!, active=pos===slot;
        if(i%GROUP===0) {
          const label=document.createElement("span");
          label.textContent="第 "+(i/GROUP+1)+" 组";
          steps.append(label);
        }
        const b=document.createElement("button");
        const done=topic.cleared.includes(slot);
        const paid=topic.completed.includes(slot);
        const state=done?"已完成":paid?"已建好，可练习":topic.drafts[slot]?"接着做":"待开工";
        b.className="geo-step";
        b.dataset.step=String(i);
        b.dataset.done=String(done);
        b.dataset.paid=String(paid);
        b.setAttribute("aria-pressed",String(active));
        b.setAttribute("aria-label",`第 ${i+1} 题，${state}`);
        b.textContent=String(i+1);
        if(topic.drafts[slot]&&!done) b.classList.add("started");
        b.onclick=()=>go(slot);
        steps.append(b);
      }
      byId("geoSwap").hidden=selected!==level;
      byId("geoContinue").textContent=selected===level?"接着做":"进这关";
      byId("geoContinue").onclick=()=>go(nextPos);
    }
    function askSwap(whole:boolean) {
      confirmMode(true);
      byId("geoExplain").textContent=(whole?`第 ${selected+1} 关从头做，清除本关草稿。`:"换掉当前题和草稿。")+"星星和建设进度保留。";
      byId("geoApply").onclick=()=>{
        if(whole) restartStage(topic,selected);
        else if(!changeCard(topic)) {
          byId("geoExplain").textContent="这关的备用题都做过了，试试整关换题。";
          return;
        }
        go(topic.position);
      };
      byId("geoApply").focus();
    }
    byId("geoChoose").onclick=()=>{
      silence();
      selected=level;
      stages();
      picker.showModal();
    };
    byId("geoClose").onclick=()=>picker.close();
    byId("geoRestart").onclick=()=>askSwap(true);
    byId("geoSwap").onclick=()=>askSwap(false);
    byId("geoCancel").onclick=()=>{confirmMode(false); byId("geoRestart").focus();};
    stages();
    function say(s:string,mode="") { notice.textContent=s; notice.dataset.status=mode; }
    function editTools() {
      const fresh=!solved && untouched(topic,job);
      byId("geoFresh").hidden=!fresh;
      byId("geoReset").hidden=fresh;
    }
    function changed() {
      if (!solved) { say(""); editTools(); persist(); }
    }
    editTools();
    byId("geoFresh").onclick=()=>{
      if (changeCard(topic)) go(pos);
      else say("试试在选关里整关换题。");
    };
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
      editTools();
      // A finished build can still be inspected from every angle.
      board.dataset.locked="true";
      board.querySelectorAll<HTMLElement>(".geo-grid,.piece-controls,.sb-controls,.sb-editor,.sb-dial,.sb-model")
        .forEach(item => { item.inert=true; });
      if (number) number.parentElement!.hidden=true;
      byId("geoSpeak").hidden=byId("geoHint").hidden=true;
      byId("geoVisit").hidden=false;
      panel.querySelector(".work-page")!.classList.add("finished");
      check.hidden=true;
      next.hidden=false;
      const i=nextTask(topic,topic.cleared);
      next.textContent=i<0 ? "回全景" : Math.floor(i/STEPS)!==level ? `去第 ${Math.floor(i/STEPS)+1} 关` : Math.floor(i/GROUP)!==Math.floor(pos/GROUP)?"下一组":"下一题";
      next.onclick=()=>i<0 ? back(zone) : go(i);
      const result={field:"菜田长大了",fence:"围栏又长了一截",flowers:"花坛更漂亮了",road:"小路往前铺了一步",
        water:"水渠修好了一步",share:"分好一块地",barn:"仓库更满了",nursery:"花苗长大了"}[zone];
      say(earned ? (i<0?"全部建好了！":result+"！")+" +1 ★" : "做对了！这一步已建好。","pass");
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
    if (!reset && topic.cleared.includes(pos) && !job.check(draft)) success(false);
    if (!solved && topic.completed.includes(pos)) say("再做一次，不重复计星。");
    panel.scrollTop=0;
  }
  panel.onkeydown=e=>{ if(e.key==="Escape" && !document.querySelector("dialog[open]")) back(); };
  return {open(id:Zone,refresh=false) { zone=id; panel.hidden=false; render(false,refresh); persist(); byId("geoBack").focus({preventScroll:true}); }};
}

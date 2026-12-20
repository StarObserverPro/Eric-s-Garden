import "./dialogs.css";
import { hudArtUrl } from "./general-hud-art";

export const dialogs = `
<dialog id="statsDialog" class="dialog-card toy-dialog" aria-labelledby="statsTitle">
  <form method="dialog" class="dialog-shell">
    <div class="dialog-head">
      <h2 id="statsTitle"><img src="${hudArtUrl('utility-stats')}" alt="">我的蔬菜统计表</h2>
      <button class="icon-btn" value="close" aria-label="关闭统计表">×</button>
    </div>
    <div id="statsSummary" class="stats-summary"></div>
    <div class="table-wrap">
      <table aria-label="本关收菜进度">
        <thead><tr><th>蔬菜</th><th>已摘</th><th>本关目标</th><th>还差</th></tr></thead>
        <tbody id="statsBody"></tbody>
        <tfoot id="statsFoot"></tfoot>
      </table>
    </div>
    <button id="statsPractice" class="practice-link" type="button">用这张表练口算</button>
    <button id="questionBtn" class="secondary-btn" type="button"><img src="${hudArtUrl('learning-hint')}" alt="">看表格想一想</button>
    <div id="questionBox" class="question-box" hidden></div>
  </form>
</dialog>
<dialog id="levelDialog" class="dialog-card celebration-dialog arithmetic-dialog toy-dialog" aria-labelledby="completeTitle">
  <form method="dialog" class="dialog-shell">
    <div class="sharing-head">
      <div class="celebration-icon"></div>
      <h2 id="completeTitle">分一分</h2>
      <div id="levelReward" class="reward-row"></div>
      <button class="arithmetic-close" type="submit" value="close" aria-label="回到菜园，保留分篮进度">×</button>
    </div>
    <div id="levelQuestion" class="level-question"></div>
    <div class="sharing-foot">
      <p id="completeText"></p>
      <button id="harvestPractice" class="practice-link" type="button">用这篮菜练口算</button>
      <button id="nextLevelBtn" class="primary-btn" type="button" hidden>下一关</button>
    </div>
  </form>
</dialog>
<dialog id="practiceDialog" class="toy-dialog" aria-labelledby="practiceTitle">
  <div class="practice-head">
    <h2 id="practiceTitle"><img src="${hudArtUrl('brand-sprout')}" alt=""><span id="practiceHeading">菜园口算</span></h2>
    <span class="level-meter" title="答题总星数"><span data-icon="reward-star"></span><b></b></span>
    <button type="button" id="choosePractice">选题</button>
    <button type="button" id="closePractice" aria-label="退出答题">×</button>
  </div>
  <div id="practicePage"></div>
</dialog>
<dialog id="flowerDialog" class="toy-dialog" aria-labelledby="flowerTitle" aria-describedby="flowerMessage">
  <form method="dialog">
    <svg viewBox="0 0 180 172" aria-hidden="true">
      <defs>
        <radialGradient id="petal" cx=".32" cy=".19" r=".85">
          <stop stop-color="#ff9c96"/><stop offset=".4" stop-color="#ff5154"/><stop offset="1" stop-color="#d32143"/>
        </radialGradient>
        <radialGradient id="pollen" cx=".37" cy=".3" r=".7">
          <stop stop-color="#fff692"/><stop offset=".65" stop-color="#ffd43b"/><stop offset="1" stop-color="#f69817"/>
        </radialGradient>
      </defs>
      <path fill="#ef3e48" d="M72 93 37 156 60 150 69 170 94 111 114 170 123 150 146 156 108 93Z"/>
      <g fill="url(#petal)">
        ${Array.from({length: 6}, (_, i) => `<ellipse cx="90" cy="37" rx="29" ry="33" transform="rotate(${i*60} 90 73)"/>`).join("")}
      </g>
      <circle cx="90" cy="73" r="34" fill="url(#pollen)"/>
      <path stroke="#65321e" stroke-width="6" stroke-linecap="round" d="M78 67v4m24-4v4"/>
      <path stroke="#65321e" stroke-width="4" stroke-linecap="round" d="M83 81q7 10 14 0" fill="none"/>
      <path fill="#ffb61a" d="M22 10q2 14 12 16-10 1-12 15-1-14-12-15 11-2 12-16M157 91q2 16 15 18-13 1-15 19-2-18-14-19 12-2 14-18"/>
    </svg>
    <h2 id="flowerTitle"></h2>
    <p id="flowerMessage">请找妈妈要一朵小红花吧！</p>
    <button class="practice-primary" autofocus>知道啦</button>
  </form>
</dialog>`;

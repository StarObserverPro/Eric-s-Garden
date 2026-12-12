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
    <button class="arithmetic-close" type="submit" value="close" aria-label="回到菜园，保留分篮进度">×</button>
    <div class="celebration-icon"></div>
    <h2 id="completeTitle">这一篮收好啦！</h2>
    <p id="completeText">你完成了今天的菜园任务。</p>
    <div id="levelReward" class="reward-row"></div>
    <div id="levelQuestion" class="level-question"></div>
    <button id="harvestPractice" class="practice-link" type="button">用这篮菜练口算</button>
    <button id="nextLevelBtn" class="primary-btn" type="button">下一关</button>
  </form>
</dialog>
<dialog id="practiceDialog" class="toy-dialog" aria-labelledby="practiceTitle">
  <div class="practice-head">
    <h2 id="practiceTitle"><img src="${hudArtUrl('brand-sprout')}" alt="">菜园口算</h2>
    <button type="button" id="choosePractice">选题</button>
    <button type="button" id="closePractice" aria-label="关闭口算">×</button>
  </div>
  <div id="practicePage"></div>
</dialog>`;

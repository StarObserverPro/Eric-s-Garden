# Eric 的秘密菜园

A child-facing garden game and a deliberately small vgpu proving ground.

The current slice keeps the original five-level R2 game intact while adding the non-vegetable parts of Phase 1 and Phase 2:

- procedural soil connected to the existing watering state;
- a low-poly grass island, stone path and wooden fence;
- instanced grass with sparse wildflowers and vertex-shader wind;
- simple sky, sunlight, cloud shadow and level-driven weather;
- 500 / 1,500 / 4,000 vegetation tiers and explicit DPR caps;
- a playable Canvas 2D fallback for missing WebGPU, initialization failure, render failure and device loss.

Vegetable geometry is intentionally deferred. In the vgpu view, the original crop emoji are temporarily projected from the same camera and scene snapshot. They own no game state and are the narrow replacement seam for the vegetable thread.

## 菜园口算

点菜园里的小黑板就能开练。默认一组 5 题，混合练习会出现加、减、乘、除。浇水时可以算还差几块，收菜时可以算还差几棵，收满后能用这一篮练平均分。统计表和收获页也有入口。原来的看表题和动手分篮照常保留，练习随时能关。

- 点「选题」可选本关菜园、20 以内、100 以内，单练一种运算，搭配加减或乘除，或练两步题。乘除法用 2 到 9 的乘法表，除法总能分完。两步题可以点「拆开算」看先后顺序。
- 选答案或自己填。电脑支持数字键、退格和回车。读题使用浏览器的中文语音。每题可以重试，算对后点「下一题」再继续。
- 每做完一题开一朵小花。小本本把第一次作答且没看提示就算对的题记为独立答对，两步题按最后一步归类。错题和用过提示的题可以再练，下次独立答对后移出。保留最近 24 道不同算式，每次最多回练 5 道。
- 菜园和练习记录保存在当前浏览器。练习只读取菜园，演练分篮不会移动真正的菜。确认「重新开始」会同时清空两种进度。

## Run locally

Node 22 is required.

```bash
npm install
npm run dev
```

Open the Vite URL, normally `http://localhost:4173`.

## Verify

```bash
npm run check
```

This runs:

1. `vgpu check` for the WGSL modules;
2. Vitest coverage of the R2 game contract and renderer-neutral snapshot;
3. a vgpu mock compile/record test for the procedural soil shader;
4. a Dawn-backed `vgpu/node` frame and readback;
5. strict TypeScript plus the production Vite build.

The hosted Verify workflow also captures the playable Canvas fallback. For evidence scope, browser/WebGPU claim boundaries, visual QA, and performance evidence, see [`docs/VERIFICATION.md`](docs/VERIFICATION.md) and the optional [`render-visual-qa` skill](docs/skills/render-visual-qa/SKILL.md).

To replay the garden and arithmetic journeys against a production preview, install Python Playwright plus Chromium and run the following in separate terminals.

```bash
npx vite preview --host 127.0.0.1 --port 4175 --strictPort
```

```bash
python tests/practice-browser.py
python tests/arithmetic-browser-evidence.py
```

Set `ARITHMETIC_BROWSER` to the Chromium executable if needed. `ARITHMETIC_EVIDENCE` selects the capture directory.

## Static production output

```bash
npm run build
```

The deployable site is `dist/`. Runtime production remains static: no backend, database, CDN model, image service or server function is required.

Merge and production deployment are separate actions. When a release is authorized, use [`docs/RELEASE_WORKFLOW.md`](docs/RELEASE_WORKFLOW.md); a multi-PR “merge and deploy” request is treated as one release train and deploys the final merged `main` state once unless the user asks for separate releases.

## Renderer ownership

```text
DOM / CSS UI
  -> game model
  -> GardenSceneSnapshot
  -> RenderRuntime                  (the only requestAnimationFrame owner)
      -> VgpuRenderer               (preferred when supported)
      -> Canvas2DRenderer           (playable fallback)
```

Only one renderer is visible and updated at a time. The vgpu path owns one `Gpu` context and uses manual `frame(gpu, callback)` submissions inside the shared runtime loop. Raw WebGPU access is restricted to `src/render/vgpu/raw/`.

## Scene layers in the vgpu path

- **Sky pass:** weather gradient, sun glow and moving cloud cover.
- **World pass:**
  - static render bundle: ground, path and fence;
  - procedural soil bundle: twelve bed instances with wetness uniforms;
  - vegetation bundle: one instanced grass/wildflower draw with GPU wind.
- **Blit pass:** offscreen depth target to the canvas surface.

The collapsed **画面** panel in the garden reports the active renderer, FPS, CPU frame time, passes, draws, instances, resources and effective DPR. Rendering preferences are stored separately from the game save.

## Persistence

- Game save: `eric-secret-garden-r2`
- Practice settings, operation totals, flowers and review facts: `eric-garden-practice-v1`
- Rendering preferences: `eric-secret-garden-render-r1`

The first key and its gameplay meaning are preserved from R2.

## Important paths

```text
src/game/                  one serializable game model
src/scene/                 renderer-neutral scene snapshot
src/render/contract.ts     renderer and quality contracts
src/render/runtime.ts      one active renderer / one frame owner
src/render/canvas2d/       playable fallback
src/render/vgpu/           vgpu scene, geometry and WGSL
src/render/vgpu/raw/       narrow raw WebGPU adapters only
src/diagnostics/           render metrics panel binding
tests/                     game, snapshot, mock and Node checks
docs/VERIFICATION.md       proportional evidence and claim boundaries
docs/RELEASE_WORKFLOW.md   merge, release-train and deployment procedure
docs/skills/               opt-in operational skills
docs/work/                 active construction packet
docs/experience/           reusable implementation lessons
```

## Scope boundary

This repository is not becoming a general game engine. The current work does **not** add vegetable meshes or shaders, alter crop balance or growth rules, create a second scene graph, or introduce accounts, multiplayer, physics, an editor or a backend.

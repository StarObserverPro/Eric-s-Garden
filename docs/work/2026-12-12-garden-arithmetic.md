# 菜园口算

Status: review
Base main SHA: 62c185fe5c0325cd78f4227f3056e97df92b8642

## Objective
让 Eric 在播种、浇水、收获和分篮时都能用眼前的数量练加减乘除。

## Acceptance
- A1 — 默认从这一关取数。每组五题，混合涵盖四则，也可单练和在 20、100 以内拓展。减法非负，除法整除。另可选两步题，按运算顺序拆解。
- A2 — 题目、数量和作答区同屏，提供读题、图解、重试、手动翻题、错题回练。电脑和触屏可用。
- A3 — 能从菜园、统计和分篮进入和返回。练习不影响关卡、星星、分篮、存档或跳关。新旧流程均可复验。

## Non-goals
不改种植规则、渲染器、依赖和部署。不计时，不强制答题。

## Scene carrier and affected owners
- Carrier: central beds, orders and baskets
- Paths: src/game/practice*.ts, src/ui/practice*, src/ui/{portrait-mobile,desktop-hud,arithmetic-art}.ts, src/main.ts, index.html, tests/practice*, tests/arithmetic-browser-evidence.py, README.md
- Architecture boundary touched: 只读投影原模型。独立的本机练习偏好和错题本不复制菜园状态，不改变 R2 存档。

## Current state
- Completed: A1–A3 implemented and locally exercised
- Current step: review the proposed branch
- Next action: check hosted Verify on the PR head
- Blocker: none

## Evidence
- A1 — tests/practice.test.ts covers five levels, all ranges and focus choices, arithmetic constraints, two-step order and persisted review.
- A2 — tests/practice-browser.py exercises mouse, keyboard and touch, including 320 × 568. A separate layout sweep covered phone rotation and 1024 × 768.
- A3 — tests/arithmetic-browser-evidence.py checks all five levels including partial basket return. The R2 save key and schema are unchanged.
- Integration — Node 22, npm run check (125 tests, shaders, typecheck and build). The browser stayed on vgpu/WebGPU using SwiftShader before practice and after returning to plant.

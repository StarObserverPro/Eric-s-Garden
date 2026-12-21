"""Smoke-test the built Three.js scene, a real WebGL context loss and a new entry."""
from browser_support import check_frame, check_dialog, check_targets, chromium, problem, ready, saved, session


with chromium("--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader") as browser:
    with session(browser, "three", 1024, 768, strict_console=True) as (page, click):
        page.set_default_timeout(45000)
        click('[data-place="garden"]')
        ready(page, "three")
        assert page.locator("#gardenCanvas").evaluate("c => Boolean(c.getContext('webgl2'))")
        check_frame(page, "three-desktop")
        click("#growBtn")
        check_dialog(page, "#practiceDialog")
        assert page.locator('#practiceDialog[data-mode="sow"]').is_visible()
        assert page.locator(".practice-equation").get_attribute("aria-label") == "3 + 4 = ?"
        click('.practice-choice:text-is("7")')
        assert page.locator(".practice-equation").get_attribute("aria-label") == "3 + 4 = 7"
        click("#closePractice")
        page.locator('#growBtn:not([data-step="sow"])').wait_for()
        assert saved(page)["round"] == saved(page)["stars"] == 1
        click('[data-tool="water"]')
        dry = [p["index"] for p in saved(page)["plots"] if p["crop"] and not p["watered"]]
        check_targets(page, dry)
        first, second = dry[:2]
        click(f'button[data-plot="{first}"]')
        before = saved(page)
        assert before["plots"][first]["watered"]

        # Force the same browser event a real lost context would produce.
        page.locator("#gardenCanvas").evaluate(
            "c => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
        ready(page, "canvas")
        check_frame(page, "three-recovery")
        assert saved(page) == before
        click(f'button[data-plot="{second}"]')
        after = saved(page)
        assert after["plots"][second]["watered"] and after["plots"][first]["watered"]

        page.set_viewport_size({"width": 390, "height": 844})
        page.reload(timeout=45000)
        ready(page, "three")
        assert saved(page) == after
        check_targets(page, dry)
        check_frame(page, "three-mobile")

        # Drag on the grass. Once the view has rotated and zoomed, interact with
        # a reprojected bed rather than its previous position.
        page.mouse.move(125, 195)
        page.mouse.down()
        page.mouse.move(210, 195, steps=4)
        page.mouse.up()
        page.mouse.wheel(0, -85)
        page.wait_for_function("""() => {
            const {angle,zoom}=JSON.parse(localStorage.getItem('eric-secret-garden-r2')).camera;
            return Math.abs(angle)>.5 && zoom>1;
        }""")
        ready(page, "three")
        click(f'button[data-plot="{dry[2]}"]')
        assert saved(page)["plots"][dry[2]]["watered"]
        click("#viewBtn")
        click("#growBtn")
        assert [p["index"] for p in saved(page)["plots"] if p["watered"]] == [0, 1, 2, 3]
        click("#growBtn")
        assert [p["index"] for p in saved(page)["plots"] if p["watered"]] == list(range(8))

    # These isolated render fixtures only check drawing and picking. The
    # separate end-to-end run reaches the orchard by playing every previous day.
    with session(browser, "new-scenery", 390, 844, strict_console=True) as (page, click):
        click('[data-place="garden"]')
        ready(page, "three")
        for index, district, crops in [
            (3, "orchard", ["carrot", "tomato", "corn", "pumpkin", "lettuce"]),
            (6, "apiary", ["pumpkin", "lettuce", "corn", "carrot"]),
            (10, "lake", ["eggplant", "corn", "carrot", "lettuce"]),
            (13, "harbor", ["cucumber", "eggplant", "carrot", "pumpkin", "corn"]),
            (16, "lighthouse", ["tomato", "cucumber", "eggplant", "pumpkin", "carrot"]),
            (20, "valley", ["broccoli", "cucumber", "pumpkin", "pepper"]),
            (23, "falls", ["broccoli", "eggplant", "cucumber", "pumpkin", "pepper", "onion"]),
            (26, "camp", ["onion", "corn", "pumpkin", "pepper", "eggplant"]),
            (30, "festival", ["pepper", "tomato", "eggplant", "cucumber", "radish"]),
            (34, "market", ["strawberry", "cucumber", "radish", "pepper", "onion", "broccoli"]),
            (39, "fireworks", ["carrot", "strawberry", "pepper", "pumpkin", "cucumber", "broccoli"]),
        ]:
            page.evaluate("""data => localStorage.setItem('eric-secret-garden-r2',
                JSON.stringify({journeySize: 40, level: data, levelCorrect: 0, stars: data * 5}))""", index)
            page.reload(timeout=45000)
            ready(page, "three")
            assert page.locator("body").get_attribute("data-district") == district
            click("#growBtn")
            assert page.locator('#practiceDialog[data-mode="sow"]').is_visible()
            click(".practice-hint")
            _, answer = problem(page)
            click(f'.practice-choice:text-is("{answer}")')
            if page.locator("#flowerDialog").is_visible():
                click("#flowerDialog button")
            click(".garden-resume")
            page.locator('#growBtn:not([data-step="sow"])').wait_for()
            state = saved(page)
            assert sorted({p["crop"] for p in state["plots"] if p["crop"]}) == sorted(crops)
            state.update(round=4, tool="harvest")
            for plot in state["plots"]:
                if plot["crop"]:
                    plot.update(stage=4, watered=False, pest=False)
            page.evaluate("""state => localStorage.setItem('eric-secret-garden-r2',
                JSON.stringify(state))""", state)
            page.reload(timeout=45000)
            ready(page, "three")
            check_targets(page, [p["index"] for p in state["plots"] if p["crop"]])
            check_frame(page, f"three-{district}")
            click('button[data-plot="0"]')
            assert saved(page)["harvested"][crops[0]] == 1

    # Work the actual model, rotating before a press to catch stale hit targets.
    with session(browser, "farm-three", 1024, 768, strict_console=True) as (page, click):
        page.set_default_timeout(45000)
        live = '[data-engine="three"] > canvas.diorama-canvas'

        def scene(area):
            canvas = page.locator(area + " " + live)
            canvas.wait_for()
            assert canvas.evaluate("c => !!c.getContext('webgl2') && c.width > 1 && c.height > 1")
            assert page.locator("canvas.diorama-canvas").count() == 1
            return canvas.bounding_box()

        def enter(place):
            scene("#atlas")
            click(f'[data-place="{place}"]')
            return scene("#practiceDialog" if place == "market" else "#geoBoard")

        scene("#atlas")
        assert page.locator(".atlas-pin:visible").count() == 10
        tag = page.locator('[data-place="field"]')
        pos = tag.bounding_box()
        tag.hover()
        page.locator('[data-place="field"].curious').wait_for()
        assert tag.evaluate("el => getComputedStyle(el).translate") == "none"
        assert tag.bounding_box() == pos
        click('[aria-label="向右转动地图"]')
        page.wait_for_function("""p => Math.abs(document.querySelector('[data-place="field"]')
            .getBoundingClientRect().y-p.y)>20""", arg=pos)
        assert page.locator(".atlas-pin").evaluate_all("""buttons => buttons.every(b => {
            const r = b.getBoundingClientRect();
            const tools = document.querySelector('.map-controls').getBoundingClientRect();
            return r.bottom <= tools.top && b.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
        })"""), "a rotated label is hidden by another control"
        click('[aria-label="回到全景"]')
        page.wait_for_function("""p => Math.abs(document.querySelector('[data-place="field"]')
            .getBoundingClientRect().y-p.y)<2""", arg=pos)
        x, y = pos["x"] + pos["width"]/2, pos["y"] + pos["height"]/2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 42, y + 10, steps=4)
        page.mouse.up()
        page.wait_for_function("""p => document.querySelector('[data-place="field"]')
            .getBoundingClientRect().x>p.x+26""", arg=pos)
        assert page.locator("#atlas").is_visible()
        click('[aria-label="回到全景"]')
        tag.wait_for()
        enter("field")
        first = page.locator(".geo-tile").first
        root = page.locator(".geo-grid")
        matrix = root.evaluate("el => getComputedStyle(el).transform")
        click('[aria-label="向右转动视角"]')
        page.wait_for_function("m => getComputedStyle(document.querySelector('.geo-grid')).transform !== m", arg=matrix)
        first.click()
        assert first.get_attribute("aria-pressed") == "true"
        page.locator("#geoNumber").fill("6")
        click("#geoCheck")
        page.locator('#geoNotice[data-status="retry"]').wait_for()
        page.reload(timeout=45000)
        scene("#geoBoard")
        assert first.get_attribute("aria-pressed") == "true"
        assert page.locator("#geoNumber").input_value() == "6"
        click("#geoBack")
        enter("fence")
        click('[aria-label="向左转动视角"]')
        click('[data-edge="h:1:1"]')
        assert page.locator('[data-edge="h:1:1"]').get_attribute("aria-pressed") == "true"
        click("#geoBack")
        b = enter("water")
        page.mouse.click(b["x"] + b["width"]*.76, b["y"] + (b["height"]-42)/2)
        assert page.locator(".sb-controls output").inner_text() == "东"
        click("#geoCheck")
        page.locator("#geoNext").wait_for()
        click('[aria-label="从上往下看"]')
        assert page.locator(".sb-controls output").inner_text() == "东"
        # The visit button starts close to the new work and returns to the
        # complete map automatically. Observe the rendered label, not a timer.
        page.emulate_media(reduced_motion="no-preference")
        page.evaluate("""() => {
          window.sawWaterClose = false;
          function inspect() {
            const tag = document.querySelector('.atlas-window[data-engine="three"] [data-place="water"]');
            const r = tag?.getBoundingClientRect();
            if (r?.width && Math.abs(r.x+r.width/2-innerWidth/2)<8) window.sawWaterClose = true;
            else requestAnimationFrame(inspect);
          }
          requestAnimationFrame(inspect);
        }""")
        click("#geoVisit")
        scene("#atlas")
        assert page.locator('[data-place="water"] i').inner_text() == "1/45"
        page.wait_for_function("""() => {
          const r=document.querySelector('[data-place="water"]').getBoundingClientRect();
          return window.sawWaterClose && r.x+r.width/2 < innerWidth*.39;
        }""")
        page.emulate_media(reduced_motion="reduce")
        click('[aria-label="回到全景"]')
        b = enter("barn")
        click('[aria-label="从上往下看"]')
        page.mouse.click(b["x"] + b["width"]*.5, b["y"] + (b["height"]-42)*.5)
        assert page.locator(".sb-pad button").inner_text() == "1"
        click("#geoBack")
        b = enter("market")
        page.mouse.click(b["x"]+b["width"]*.27,b["y"]+b["height"]*.56)
        page.locator(".market-serve").wait_for()
        assert page.locator(".practice-equation").get_attribute("aria-label") == "3 + 4 = 1"
        click("#closePractice")
        enter("field")
        assert first.get_attribute("aria-pressed") == "true"
        page.locator("#geoBoard .diorama-canvas").evaluate(
            "c => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
        page.locator('.field-fit[data-engine="flat"]').wait_for()
        assert first.get_attribute("aria-pressed") == "true"
        first.click()
        assert first.get_attribute("aria-pressed") == "false"

    with session(browser, "farm-touch", 390, 844, touch=True, strict_console=True) as (page, click):
        page.set_default_timeout(45000)
        page.locator("#atlas " + live).wait_for()
        assert page.locator(".atlas-pin").evaluate_all("""buttons => buttons.every(b => {
            const r=b.getBoundingClientRect();
            return b.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
        })""")
        click('[data-place="nursery"]')
        page.locator("#geoBoard " + live).wait_for()
        click('[aria-label="向右转动视角"]')
        click('[data-cell="6"]')
        assert page.locator('[data-cell="6"]').get_attribute("aria-pressed") == "true"
        click("#geoBack")
        page.locator("#atlas " + live).wait_for()
        click('[data-place="barn"]')
        click("#geoChoose")
        click('.geo-level[data-level="4"]')
        click('.geo-step[data-step="0"]')
        page.locator("#geoBoard " + live).wait_for()
        pad = page.locator(".sb-pad").bounding_box()
        goals = page.locator(".sb-goals").bounding_box()
        assert pad["x"]+pad["width"] <= goals["x"]+1 or pad["y"]+pad["height"] <= goals["y"]+1
        # A three-row plan used to spill out of the dock and over the camera buttons.
        click("#geoChoose")
        click('.geo-level[data-level="2"]')
        click('.geo-step[data-step="1"]')
        page.locator("#geoBoard " + live).wait_for()
        pad = page.locator(".sb-pad").bounding_box()
        dock = page.locator(".sb-editor").bounding_box()
        view = page.locator(".sb-viewport").bounding_box()
        assert pad["y"] >= dock["y"]-1 and pad["y"]+pad["height"] <= dock["y"]+dock["height"]+1
        assert pad["y"] > view["y"]+view["height"]+2

    with session(browser, "small-stall", 568, 320, strict_console=True) as (page, click):
        page.set_default_timeout(45000)
        page.locator("#atlas " + live).wait_for()
        assert page.locator(".atlas-pin").evaluate_all("""buttons => {
            const rows = new Set(buttons.map(b => Math.round(b.getBoundingClientRect().top)));
            return buttons.length===10 && rows.size===2 && buttons.every(b => {
                const r=b.getBoundingClientRect();
                return b.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
            });
        }""")
        click('[data-place="market"]')
        page.locator("#practiceDialog " + live).wait_for()
        click(".practice-toggle")
        click(".practice-hint")
        for width, height in [(568,320),(320,568)]:
            page.set_viewport_size({"width":width, "height":height})
            for target in (".practice-picture",".market-stage"):
                page.locator(target).wait_for()
                check_dialog(page, "#practiceDialog")
                overflow = page.locator("#practiceDialog").evaluate("d=>d.scrollHeight-d.clientHeight")
                assert overflow <= 1, (width, height, target, overflow)
                assert page.locator('.practice-keypad .practice-primary').bounding_box()["y"] < height-40
                click(".market-swap")
        assert page.locator(".practice-equation").get_attribute("aria-label") == "3 + 4 = ?"
        assert page.locator("#practiceDialog .level-meter b").inner_text() == "0"

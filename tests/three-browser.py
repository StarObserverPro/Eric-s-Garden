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

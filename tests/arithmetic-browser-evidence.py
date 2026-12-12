"""Play five levels without WebGL. Only ordinary controls can change a save."""
import operator

from browser_support import BOOK, garden_snapshot, check_frame, check_dialog, check_targets, chromium, ready, saved, session

EXPECTED = ["tomato", "corn", "lettuce", "2", "6"]
EQUATIONS = ["4 > 3", "3 > 2", "1 + 1 + 1 + 1 = 4", "3 − 1 = 2", "3 + 3 = 6"]
TARGETS = [
    dict(carrot=3, tomato=4, corn=1, pumpkin=2),
    dict(carrot=2, tomato=3, corn=3, pumpkin=2),
    dict(carrot=2, tomato=2, corn=2, pumpkin=2, lettuce=4),
    dict(carrot=2, tomato=3, corn=2, pumpkin=1, lettuce=4),
    dict(carrot=1, tomato=2, corn=2, pumpkin=1, lettuce=3, strawberry=3),
]


def dismiss_reward(page, click):
    total = saved(page, BOOK)["flowers"]
    if total % 10 == 0:
        assert str(total) in page.locator("#flowerTitle").inner_text()
        click("#flowerDialog button")
    assert page.locator("#flowerDialog").is_hidden()


def question(page, click, level, source):
    original = garden_snapshot(page)
    stars = (saved(page) or {}).get("stars", 0)
    click("#statsBtn")
    click("#questionBtn")
    check_dialog(page, "#statsDialog")
    box = page.locator("#questionBox")
    assert box.get_attribute("data-source") == source
    assert box.locator('.question-title[lang="en"]').count() == 1
    refs = box.locator(".question-reference").evaluate_all(
        "els => els.map(el => [el.dataset.crop, Number(el.dataset.count)])")
    assert refs and all(TARGETS[level][crop] == count for crop, count in refs)
    assert box.locator(".math-equation").count() == 0
    choices = box.locator(".answer-btn").evaluate_all("els => els.map(el => el.dataset.answer)")
    wrong = next(choice for choice in choices if choice != EXPECTED[level])
    click(f'#questionBox [data-answer="{wrong}"]')
    assert box.locator(".math-equation").count() == 0
    click(f'#questionBox [data-answer="{EXPECTED[level]}"]')
    dismiss_reward(page, click)
    assert box.locator(".math-equation").get_attribute("aria-label") == EQUATIONS[level]
    assert box.locator(".question-reference").count() == len(refs)
    click(".question-return")
    assert box.is_hidden() and page.locator("#statsSummary").is_visible()
    page.keyboard.press("Escape")
    assert garden_snapshot(page) == original, "reading a table modified the garden"
    assert saved(page)["stars"] == stars + 1


def controls(page):
    def bounds(selector):
        return page.locator(selector).bounding_box()

    # Measure the layout box, excluding the temporary scale on a pressed button.
    tray = bounds("#tools")
    action = page.locator("#growBtn").evaluate("""button => {
        const parent = button.offsetParent.getBoundingClientRect();
        return {x: parent.left + button.offsetLeft, y: parent.top + button.offsetTop,
                width: button.offsetWidth, height: button.offsetHeight};
    }""")
    assert abs(tray["y"] - action["y"]) < 1
    assert abs(tray["height"] - action["height"]) < 1
    if page.viewport_size["width"] < 500:
        card = bounds("#practiceBtn")
        assert abs(card["x"] - tray["x"]) < 1
        assert abs(card["x"] + card["width"] - action["x"] - action["width"]) < 1
        assert card["y"] + card["height"] < tray["y"]
    return tray["x"], action["x"], action["width"]


def harvest(page, click, level):
    assert not page.locator("#plots button.ripe").count()
    initial_stars = saved(page)["stars"]
    before = controls(page)
    click("#growBtn")
    after = controls(page)
    assert after == before, (level, before, after)
    for stage in range(1, 4):
        state = saved(page)
        assert state["round"] == stage and state["level"] == level
        living = [p for p in state["plots"] if p["crop"]]
        assert len(living) == sum(TARGETS[level].values())
        check_targets(page, [p["index"] for p in living])
        if level == 0 and stage == 3:
            assert sum(p["watered"] for p in living) == 4, "missing sunshower assistance"
        for tool, indices in [
            ("water", [p["index"] for p in living if not p["watered"]]),
            ("spray", [p["index"] for p in living if p["pest"]]),
        ]:
            if indices:
                click(f'[data-tool="{tool}"]')
            for i in indices:
                click(f'button[data-plot="{i}"]')
                plot = saved(page)["plots"][i]
                assert plot["watered"] if tool == "water" else not plot["pest"], (tool, i)
        assert page.locator("#growBtn").get_attribute("data-step") == "grow"
        click("#growBtn")

    state = saved(page)
    assert state["round"] == 4
    click('[data-tool="harvest"]')
    indices = [p["index"] for p in state["plots"] if p["crop"]]
    assert page.locator("#plots button.ripe").count() == len(indices)
    check_targets(page, indices)
    for count, i in enumerate(indices, 1):
        click(f'button[data-plot="{i}"]')
        state = saved(page)
        assert state["plots"][i]["harvested"] and sum(state["harvested"].values()) == count
        assert page.locator("#plots button.ripe").count() == len(indices) - count
        if level and count == 4:
            sign = page.locator("#practiceBtn.story")
            assert sorted(map(int, sign.locator("mark").all_text_contents())) == [count, len(indices)]
            assert "还差" not in page.locator("#message").inner_text()
            check_targets(page, indices[count:])
            click("#practiceBtn")
            check_dialog(page, "#practiceDialog")
            assert not page.locator(".practice-equation").count()
            assert page.locator(".practice-task").inner_text() == sign.locator("b").text_content()
            click(".practice-hint")
            assert page.locator(".practice-equation").get_attribute("aria-label") == f"{len(indices)} − {count} = ?"
            click(f'.practice-choice:text-is("{len(indices) - count}")')
            dismiss_reward(page, click)
            if level == 1:
                click(".practice-next")
                assert page.locator(".practice-task").is_visible()
                assert page.locator(".practice-task").inner_text() != sign.locator("b").text_content()
                click("#closePractice")
            else:
                click(".advance-actions .practice-option")
            page.locator("#practiceDialog").wait_for(state="hidden")
            assert saved(page)["harvested"] == state["harvested"]
            assert saved(page)["stars"] == state["stars"] + 1
    assert state["harvested"] == TARGETS[level]
    assert state["stars"] == initial_stars + int(level > 0), "harvesting awarded stars"
    page.locator("#levelDialog[open]").wait_for()
    check_dialog(page, "#levelDialog")
    assert page.locator("#nextLevelBtn").is_hidden(), "basket bypassed the five problems"
    assert page.locator("#harvestPractice").is_visible()


def check_tokens(page, total):
    ids = page.locator(".sharing-token").evaluate_all("els => els.map(el => Number(el.dataset.token))")
    assert sorted(ids) == list(range(total)), "harvest tokens duplicated or missing"


def share(page, click, level):
    original = saved(page)
    total = sum(original["harvested"].values())
    click('[data-focus-key="start"]')
    baskets = page.locator(".sharing-basket").count()
    assert baskets == [2, 2, 3, 4, 3][level]
    each = total // baskets
    assert not page.locator(".sharing-equation").count()
    # Deliberately overfill the first basket. Correct the split using real take / put actions.
    for i in range(total):
        click(f'[data-focus-key="put-{0 if i == total - 1 else i % baskets}"]')
    assert page.locator('.sharing-result[data-equal="false"]').is_visible()
    check_tokens(page, total)
    click('[data-focus-key="take-0"]')
    click(f'[data-focus-key="put-{baskets - 1}"]')
    dismiss_reward(page, click)
    check_tokens(page, total)
    check_dialog(page, "#levelDialog")
    assert page.locator('.sharing-result[data-equal="true"]').is_visible()
    math = page.locator(".sharing-equation .math-equation").evaluate_all(
        "els => els.map(el => el.getAttribute('aria-label'))")
    assert math == [f"{total} ÷ {baskets} = {each}", f"{baskets} × {each} = {total}"]
    after = saved(page)
    assert after["stars"] == original["stars"] + 1
    for field in ["harvested", "totalHarvest"]:
        assert after[field] == original[field]
    click(".arithmetic-close")
    click("#growBtn")
    assert saved(page) == after

    # Practising division must never move real tokens or lose a partial split on reload.
    click('[data-focus-key="restart"]')
    click('[data-focus-key="put-0"]')
    partial = saved(page)
    click("#harvestPractice")
    check_dialog(page, "#practiceDialog")
    if level:
        assert not page.locator(".practice-equation").count()
    click(".practice-hint")
    assert page.locator(".practice-equation").get_attribute("aria-label") == f"{total} ÷ {baskets} = ?"
    click(f'.practice-choice:text-is("{each}")')
    dismiss_reward(page, click)
    click("#closePractice")
    page.locator("#levelDialog[open]").wait_for()
    assert saved(page)["sharing"] == partial["sharing"]
    assert saved(page)["stars"] == partial["stars"] + 1
    partial = saved(page)
    check_tokens(page, total)
    page.reload()
    ready(page, "canvas")
    click("#growBtn")
    assert saved(page) == partial
    assert page.locator('[data-focus-key="take-0"]').is_enabled()
    check_tokens(page, total)


def earn_remaining_stars(page, click):
    initial = saved(page)
    if initial["levelCorrect"] < 5:
        assert page.locator("#nextLevelBtn").is_hidden()
        click("#harvestPractice")
        for n in range(initial["levelCorrect"], 5):
            if n > initial["levelCorrect"]:
                click(".practice-next")
            if not page.locator(".practice-equation").count():
                click(".practice-hint")
            left = page.locator(".practice-equation").get_attribute("aria-label").split(" = ")[0]
            a, op, b = left.split()
            result = {"+": operator.add, "−": operator.sub, "×": operator.mul, "÷": operator.floordiv}[op](int(a), int(b))
            click(f'.practice-choice:text-is("{result}")')
            dismiss_reward(page, click)
            assert saved(page)["levelCorrect"] == n + 1
        click("#closePractice")
        page.locator("#levelDialog[open]").wait_for()
    assert page.locator("#nextLevelBtn").is_visible()
    assert saved(page)["stars"] == 5 * (initial["level"] + 1)


with chromium("--disable-webgl") as browser:
    for name, width, height, touch in [("desktop", 1440, 900, False), ("touch", 390, 844, True)]:
        with session(browser, name, width, height, touch) as (page, click):
            ready(page, "canvas")
            check_frame(page, f"canvas-{name}")
            for level in range(5):
                if touch and level == 3:
                    page.set_viewport_size({"width": 320, "height": 568})
                question(page, click, level, "target")
                harvest(page, click, level)
                if level >= 3:
                    click(".arithmetic-close")
                    question(page, click, level, "collected")
                    click("#growBtn")
                if level != 1:  # Also exercise skipping the entire optional sharing activity.
                    share(page, click, level)
                earn_remaining_stars(page, click)
                click("#nextLevelBtn")
                state = saved(page)
                if level < 4:
                    assert state["level"] == level + 1 and state["sharing"] is None
                else:
                    assert state["completed"] and state["stars"] == 25
            click("#settingsBtn")
            page.once("dialog", lambda d: d.accept())
            click("#resetBtn")
            state = saved(page)
            assert state["level"] == state["stars"] == 0
            assert state["sharing"] is None and not state["harvested"]

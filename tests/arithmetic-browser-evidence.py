"""Play from the windmill to the orchard without WebGL. Only ordinary controls can change a save."""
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

# Task kind, pre-filled baskets, solution, and the first explanation equation.
SPLITS = [
    ("share", [0, 0], [5, 5], "10 ÷ 2 = 5"),
    ("split", [0, 0], [4, 6], "10 − 4 = 6"),
    ("top-up", [1, 2, 3], [4, 4, 4], "12 ÷ 3 = 4"),
    ("save", [0, 0, 0, 0], [2, 2, 2, 2], "12 − 4 = 8"),
    ("pack", [0, 0, 0], [4, 4, 4], "12 ÷ 4 = 3"),
]


def check_credit(page, click, before, new=True):
    after = saved(page)
    total = before.get("stars", 0) + int(new)
    assert after["stars"] == saved(page, BOOK)["flowers"] == total
    assert after["levelCorrect"] == min(5, before.get("levelCorrect", 0) + int(new))
    if new and total % 10 == 0:
        assert page.locator("#flowerDialog[open]").is_visible()
        assert str(total) in page.locator("#flowerTitle").inner_text()
        click("#flowerDialog button")
    assert page.locator("#flowerDialog").is_hidden()
    return after


def answer_problem(page, click, mode, expected=None):
    """Answer using only the visible English problem, its hint, and its choices."""
    before = saved(page)
    check_dialog(page, "#practiceDialog")
    dialog = page.locator("#practiceDialog")
    assert dialog.get_attribute("data-mode") == mode
    assert dialog.evaluate("""el => {
      const b = el.getBoundingClientRect();
      return Math.abs(b.width - innerWidth) <= 2 && Math.abs(b.height - innerHeight) <= 2;
    }"""), ("not full-screen", mode, page.viewport_size)
    task = page.locator('.practice-task[lang="en"]')
    assert task.is_visible() and task.locator("mark").count() >= 2
    if before["level"]:
        assert not page.locator(".practice-equation").count()
        click(".practice-hint")
    equation = page.locator(".practice-equation")
    left, blank = equation.get_attribute("aria-label").split(" = ")
    assert blank == "?" and (expected is None or left == expected), (mode, left, expected)
    a, op, b = left.split()
    if op == "÷":
        assert int(a) % int(b) == 0
    result = {"+": operator.add, "−": operator.sub, "×": operator.mul, "÷": operator.floordiv}[op](int(a), int(b))
    assert 0 <= result <= 99
    click(f'.practice-choice:text-is("{result}")')
    after = check_credit(page, click, before)
    assert equation.get_attribute("aria-label") == f"{left} = {result}"
    for field in ["round", "plots", "harvested", "sharing"]:
        assert after[field] == before[field], (mode, field)
    if mode != "practice":
        assert not after["harvestAnswered"] and not page.locator(".math-advance").count()
        click(".garden-resume")
        page.locator("#practiceDialog").wait_for(state="hidden")
        if mode == "grow":
            # The actual growth is committed in the dialog's close event.
            page.locator('#growBtn[data-step="grow"]').wait_for(state="hidden")
            assert saved(page)["round"] == before["round"] + 1


def question(page, click, level, source):
    original = garden_snapshot(page)
    before = saved(page) or {}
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
    assert (saved(page) or {}).get("stars", 0) == before.get("stars", 0)
    click(f'#questionBox [data-answer="{EXPECTED[level]}"]')
    after = check_credit(page, click, before)
    assert after["harvestAnswered"] == (source == "collected")
    assert box.locator(".math-equation").get_attribute("aria-label") == EQUATIONS[level]
    assert box.locator(".question-reference").count() == len(refs)
    click(".question-return")
    assert box.is_hidden() and page.locator("#statsSummary").is_visible()
    page.keyboard.press("Escape")
    assert garden_snapshot(page) == original, "reading a table modified the garden"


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
        assert saved(page)["stars"] == initial_stars + (stage - 1 if level else 0)
        click("#growBtn")
        if level:
            if level == 1 and stage == 1:
                prompt = page.locator(".practice-task").inner_text()
                click("#closePractice")
                assert saved(page)["round"] == stage
                click("#growBtn")
                assert page.locator(".practice-task").inner_text() == prompt
            answer_problem(page, click, "grow")
        else:
            assert page.locator("#practiceDialog").is_hidden()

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
            numbers = page.locator(".practice-task mark").all_text_contents()
            assert sorted(map(int, numbers)) == [count, len(indices)]
            assert "还差" not in page.locator("#message").inner_text()
            answer_problem(page, click, "pick", f"{len(indices)} − {count}")
            check_targets(page, indices[count:])
            assert saved(page)["harvested"] == state["harvested"]
            assert page.locator("#gardenNext").is_hidden()
    assert state["harvested"] == TARGETS[level]
    assert state["stars"] == initial_stars + (4 if level else 0), "farming awarded stars"
    assert state["levelCorrect"] == (5 if level else 1)
    assert not state["harvestAnswered"]
    page.locator("#levelDialog[open]").wait_for()
    check_dialog(page, "#levelDialog")
    assert page.locator("#nextLevelBtn").is_hidden(), "must answer again after harvest"
    assert page.locator("#harvestPractice").is_visible()


def check_baskets(page, total, counts):
    ids = page.locator(".sharing-token").evaluate_all("els => els.map(el => Number(el.dataset.token))")
    assert sorted(ids) == list(range(total)), "harvest tokens duplicated or missing"
    assert list(map(int, page.locator(".sharing-basket-count").all_text_contents())) == counts
    assert page.locator(".sharing-pool-tokens .sharing-token").count() == total - sum(counts)
    placements = saved(page)["sharing"]["placements"]
    assert [placements.count(i) for i in range(len(counts))] == counts


def practise_from_basket(page, click, count):
    before = saved(page)
    baskets = page.locator(".sharing-basket").count()
    division = f'{sum(before["harvested"].values())} ÷ {baskets}'
    click("#harvestPractice")
    for i in range(count):
        if i:
            click(".practice-next")
        answer_problem(page, click, "practice", None if i else division)
    click("#closePractice")
    page.locator("#levelDialog[open]").wait_for()
    assert saved(page)["sharing"] == before["sharing"]
    assert saved(page)["harvestAnswered"]


def share(page, click, level, skip):
    original = saved(page)
    total = sum(original["harvested"].values())
    kind, initial, goal, equation = SPLITS[level]
    assert page.locator(".sharing-game").get_attribute("data-kind") == kind
    assert page.locator('.sharing-title[lang="en"] mark').count() >= 2
    assert not page.locator(".sharing-equation").count()
    check_baskets(page, total, initial)
    if skip:
        # A post-harvest arithmetic question can replace the packing activity.
        practise_from_basket(page, click, 1)
        check_baskets(page, total, initial)
        return

    if level < 2:
        # 6+4 is wrong on day one. Equal shares are wrong on day two.
        wrong = [6, 4] if level == 0 else [5, 5]
        for i, n in enumerate(wrong):
            for _ in range(n):
                click(f'[data-focus-key="put-{i}"]')
        assert page.locator('.sharing-result[data-solved="false"]').is_visible()
        assert saved(page)["stars"] == original["stars"]
        check_baskets(page, total, wrong)
        click('[data-focus-key="take-0"]')
        click('[data-focus-key="put-1"]')
    else:
        for i, n in enumerate(goal):
            for _ in range(n - initial[i]):
                click(f'[data-focus-key="put-{i}"]')

    after = check_credit(page, click, original)
    assert after["harvestAnswered"]
    check_baskets(page, total, goal)
    check_dialog(page, "#levelDialog")
    assert page.locator('.sharing-result[data-solved="true"]').is_visible()
    assert page.locator(".sharing-equation .math-equation").first.get_attribute("aria-label") == equation
    for field in ["harvested", "totalHarvest"]:
        assert after[field] == original[field]
    if level:
        return

    # Reopening a solved activity and solving it again gives no extra credit.
    click(".arithmetic-close")
    click("#growBtn")
    assert saved(page) == after
    click('[data-focus-key="take-0"]')
    click('[data-focus-key="put-0"]')
    check_credit(page, click, after, new=False)
    assert page.locator("#nextLevelBtn").is_hidden()
    click('[data-focus-key="restart"]')
    check_baskets(page, total, initial)
    click('[data-focus-key="put-0"]')
    practise_from_basket(page, click, 1)
    partial = saved(page)
    page.reload()
    ready(page, "canvas")
    click("#growBtn")
    assert saved(page) == partial
    assert page.locator('[data-focus-key="take-0"]').is_enabled()
    check_baskets(page, total, [1, 0])
    assert page.locator("#nextLevelBtn").is_hidden()
    practise_from_basket(page, click, 2)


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
                share(page, click, level, skip=touch and level == 1)
                assert page.locator("#nextLevelBtn").is_visible()
                earned = saved(page)
                assert earned["levelCorrect"] == 5 and earned["harvestAnswered"]
                # After the tutorial, each level has a table, three growth
                # prompts, a picking prompt and a harvest answer. The last
                # two levels also include a second table after the harvest.
                assert earned["stars"] == [5, 11, 17, 24, 31][level]
                click("#nextLevelBtn")
                state = saved(page)
                assert state["level"] == level + 1 and state["sharing"] is None
                assert state["stars"] == earned["stars"] and state["levelCorrect"] == 0
                assert not state["completed"] and not state["harvestAnswered"]
            ready(page, "canvas")
            assert page.locator("body").get_attribute("data-district") == "orchard"
            assert "第 6 关" in page.locator("#levelBadge").inner_text()
            check_frame(page, f"orchard-{name}")
            click("#levelBadge")
            check_dialog(page, "#routeDialog")
            assert page.locator("#routeBody canvas").count() == 12
            assert page.locator("#routeBody canvas").evaluate_all("""cards => cards.every(card => {
                const box = card.closest('.route-stop').getBoundingClientRect();
                const rect = card.getBoundingClientRect();
                return rect.width > 0 && rect.height > 0 &&
                    rect.left >= box.left && rect.right <= box.right &&
                    rect.top >= box.top && rect.bottom <= box.bottom;
            })""")
            assert page.locator(".route-levels span").count() == 40
            assert page.locator(".route-levels span.passed").count() == 5
            assert page.locator('.route-levels [aria-current="step"]').inner_text() == "6"
            click("#routeDialog button")
            assert saved(page) == state
            click("#settingsBtn")
            page.once("dialog", lambda d: d.accept())
            click("#resetBtn")
            state = saved(page)
            assert state["level"] == state["stars"] == 0
            assert state["sharing"] is None and not state["harvested"]

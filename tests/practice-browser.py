"""Run against the built preview like arithmetic-browser-evidence.py.

Use just the rendered problems and real player actions. No fixtures that write
the game save, and no dependence on a particular order of answer buttons.
"""
import ast
import operator

from browser_support import BOOK, garden_snapshot, URL, capture, check_dialog, chromium, ready, saved, session


def calculate(node):
    if isinstance(node, ast.Constant) and isinstance(node.value, int):
        return node.value
    assert isinstance(node, ast.BinOp)
    op = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}
    value = op[type(node.op)](calculate(node.left), calculate(node.right))
    assert int(value) == value and 0 <= value <= 100
    return int(value)


def problem(page):
    assert page.locator('.practice-task[lang="en"]').count() == 1
    assert page.locator(".practice-task mark").count() in (2, 3)
    equation = page.locator(".practice-equation").get_attribute("aria-label")
    left, right = equation.split(" = ")
    assert right == "?", equation
    plain = left.replace("×", "*").replace("÷", "/").replace("−", "-")
    return left, calculate(ast.parse(plain, mode="eval").body)


def check_layout(page):
    check_dialog(page, "#practiceDialog")
    failures = page.evaluate("""() => {
      const dialog = document.querySelector('#practiceDialog');
      const bad = [];
      const full = dialog.getBoundingClientRect();
      if (Math.abs(full.width - innerWidth) > 2 || Math.abs(full.height - innerHeight) > 2)
        bad.push(["not full screen", full.toJSON()]);
      for (const el of dialog.querySelectorAll('button, .practice-task, .math-equation, .practice-picture')) {
        const b = el.getBoundingClientRect(), r = dialog.getBoundingClientRect();
        if (b.left<r.left-1 || b.right>r.right+1 || b.top<r.top-1 || b.bottom>r.bottom+1 ||
            el.scrollWidth>el.clientWidth+1 || (el.matches("button") && (b.width<44 || b.height<44)))
          bad.push([el.className, b.toJSON(), el.scrollWidth, el.clientWidth]);
      }
      return bad;
    }""")
    assert not failures, (page.viewport_size, failures)


with chromium() as browser:
    for width, height, touch in [(1366, 768, False), (390, 844, True), (320, 568, True)]:
        with session(browser, f"practice-{width}", width, height, touch, URL + "?canvas=1") as (page, click):
            ready(page, "canvas")
            before = garden_snapshot(page)
            click("#practiceBtn")
            check_layout(page)
            capture(page, f"practice-{width}")
            assert problem(page) == ("3 + 4", 7)
            if width == 320:
                page.set_viewport_size({"width": 568, "height": 320})
                check_layout(page)
                click(".practice-toggle")
                check_layout(page)
                click(".practice-toggle")
                page.set_viewport_size({"width": width, "height": height})
            click('.practice-choice:not(:text-is("7")) >> nth=0')
            assert page.locator(".practice-choice:disabled").count() == 1
            assert len(saved(page, BOOK)["review"]) == 1
            click(".practice-hint")
            assert problem(page) == ("3 + 4", 7)
            click('.practice-choice:text-is("7")')
            assert page.locator(".practice-equation").get_attribute("aria-label") == "3 + 4 = 7"
            assert saved(page)["stars"] == saved(page)["levelCorrect"] == 1
            assert not page.locator(".math-advance").count()
            assert saved(page, BOOK)["tally"]["+"] == {"solved": 1, "first": 0}
            click("#closePractice")
            page.locator("#practiceDialog").wait_for(state="hidden")
            page.reload()
            ready(page, "canvas")
            click("#practiceBtn")
            click("#choosePractice")
            click(".practice-retry")
            assert problem(page) == ("3 + 4", 7)
            click('.practice-choice:text-is("7")')
            click(".practice-next")
            assert saved(page)["stars"] == 2
            assert not saved(page, BOOK)["review"]
            click(".practice-summary-actions button:last-child")
            seen = set()
            for i in range(5):
                question, n = problem(page)
                assert saved(page)["levelCorrect"] == min(5, 2 + i)
                seen.add(question.split()[1])
                check_layout(page)
                if "÷" in question:
                    click(".practice-hint")
                    assert "每篮 1 棵" in page.locator(".practice-feedback").inner_text()
                click(f'.practice-choice:text-is("{n}")')
                assert page.locator(".practice-equation").get_attribute("aria-label") == f"{question} = {n}"
                assert saved(page)["stars"] == 3 + i
                assert not page.locator(".math-advance").count()
                click(".practice-next")
            assert seen == set("+−×÷")
            assert page.locator(".practice-facts > div").count() == 5
            assert garden_snapshot(page) == before
            click("#choosePractice")
            for option in ("100", "steps", "keypad"):
                click(f'[data-value="{option}"]')
            click(".practice-settings .practice-primary")
            for i in range(5):
                question, n = problem(page)
                check_layout(page)
                assert sum(question.count(op) for op in "+−×÷") == 2
                if not i:
                    click(".practice-hint")
                    check_layout(page)
                if touch:
                    for digit in str(n):
                        click(f'[data-key="{digit}"]')
                    click(".practice-keypad .practice-primary")
                else:
                    page.keyboard.type(str(n))
                    page.keyboard.press("Enter")
                assert saved(page, BOOK)["flowers"] == i + 8
                if i == 2:
                    assert page.locator("#flowerDialog[open]").is_visible()
                    assert "10" in page.locator("#flowerTitle").inner_text()
                    assert "请找妈妈要一朵小红花" in page.locator("#flowerMessage").inner_text()
                    click("#flowerDialog button")
                else:
                    assert page.locator("#flowerDialog").is_hidden()
                assert page.locator(".practice-equation").get_attribute("aria-label") == f"{question} = {n}"
                click(".practice-next")
            page.keyboard.press("Escape")
            page.locator("#practiceDialog").wait_for(state="hidden")
            assert garden_snapshot(page) == before
            click("#statsBtn")
            click("#statsPractice")
            assert problem(page) == ("3 + 4", 7)
            click("#closePractice")
            page.locator("#statsDialog[open]").wait_for()
            check_dialog(page, "#statsDialog")
            assert garden_snapshot(page) == before
            page.keyboard.press("Escape")
            click("#settingsBtn")
            check_dialog(page, "#settingsDialog")
            page.once("dialog", lambda dialog: dialog.accept())
            click("#resetBtn")
            assert saved(page, BOOK)["flowers"] == 0 and not saved(page, BOOK)["review"]
            # Five answers accumulate credit but may no longer bypass a garden or its harvest task.
            click("#practiceBtn")
            for i in range(5):
                _, n = problem(page)
                click(f'.practice-choice:text-is("{n}")')
                assert saved(page)["levelCorrect"] == saved(page)["stars"] == i + 1
                if i < 4:
                    assert not page.locator(".math-advance").count()
                    click(".practice-next")
            assert not saved(page)["planted"] and not saved(page)["harvested"]
            assert not page.locator(".math-advance").count()
            click(".garden-resume")
            assert page.locator("#gardenNext").is_hidden()
            assert saved(page)["level"] == 0 and saved(page)["levelCorrect"] == 5
            assert saved(page)["stars"] == 5
            click("#growBtn")
            assert saved(page)["planted"] and saved(page)["stars"] == 5

"""Run against the built preview like arithmetic-browser-evidence.py.

Use just the rendered problems and real player actions. No fixtures that write
the game save, and no dependence on a particular order of answer buttons.
"""
from browser_support import (
    BOOK, capture, check_dialog, chromium, garden_snapshot, problem, ready, saved, session, URL,
)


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
            before = garden_snapshot(page)
            click('[data-place="market"]')
            page.locator('#practiceDialog[open][data-mode="market"]').wait_for()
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
            assert saved(page)["stars"] == 1 and saved(page)["levelCorrect"] == 0
            assert "已装 1 / 5" in page.locator(".practice-progress").inner_text()
            assert not page.locator(".math-advance").count()
            assert saved(page, BOOK)["tally"]["+"] == {"solved": 1, "first": 0}
            click("#closePractice")
            page.locator("#practiceDialog").wait_for(state="hidden")
            page.reload()
            click('[data-place="market"]')
            page.locator('#practiceDialog[open][data-mode="market"]').wait_for()
            assert "已装 1 / 5" in page.locator(".practice-progress").inner_text()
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
                assert saved(page)["levelCorrect"] == 0 and not saved(page)["harvestAnswered"]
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
            assert saved(page)["levelCorrect"] == 0 and not saved(page)["harvestAnswered"]
            click('[data-place="garden"]')
            ready(page, "canvas")
            assert page.locator("#stars").inner_text() == "12"
            assert page.locator("#farmTally").inner_text() == "0/5"
            click("#statsBtn")
            click("#statsPractice")
            # The market's two-step keypad setting is separate from the garden's.
            assert page.locator(".practice-choice").count() == 4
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
            # Practising on this garden's own tally still counts for the order.
            # Even five answers cannot bypass sowing, tending or the harvest task.
            click("#statsBtn")
            click("#statsPractice")
            for i in range(5):
                _, n = problem(page)
                click(f'.practice-choice:text-is("{n}")')
                assert saved(page)["levelCorrect"] == saved(page)["stars"] == i + 1
                if i < 4:
                    assert not page.locator(".math-advance").count()
                    click(".practice-next")
            assert not saved(page)["planted"] and not saved(page)["harvested"]
            assert not page.locator(".math-advance").count()
            click("#closePractice")
            page.locator("#statsDialog[open]").wait_for()
            page.keyboard.press("Escape")
            assert page.locator("#gardenNext").is_hidden()
            assert saved(page)["level"] == 0 and saved(page)["levelCorrect"] == 5
            assert saved(page)["stars"] == 5
            click("#growBtn")
            assert page.locator('#practiceDialog[data-mode="sow"]').is_visible()
            assert not saved(page)["planted"]
            _, n = problem(page)
            click(f'.practice-choice:text-is("{n}")')
            click(".garden-resume")
            page.locator('#growBtn:not([data-step="sow"])').wait_for()
            assert saved(page)["planted"] and saved(page)["stars"] == 6
            assert saved(page)["levelCorrect"] == 5 and not saved(page)["harvestAnswered"]

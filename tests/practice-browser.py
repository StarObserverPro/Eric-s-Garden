"""Run against the built preview like arithmetic-browser-evidence.py.

Use just the rendered problems and real player actions. No fixtures that write
the game save, and no dependence on a particular order of answer buttons.
"""
import ast
import json
import operator
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

URL = os.environ.get("ARITHMETIC_URL", "http://127.0.0.1:4175")
BROWSER = os.environ.get("ARITHMETIC_BROWSER")
OUT = Path(os.environ.get("ARITHMETIC_EVIDENCE", "browser-evidence/arithmetic"))
OUT.mkdir(parents=True, exist_ok=True)
SAVE = "eric-secret-garden-r2"
BOOK = "eric-garden-practice-v1"


def calculate(node):
    if isinstance(node, ast.Constant) and isinstance(node.value, int):
        return node.value
    assert isinstance(node, ast.BinOp)
    op = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}
    value = op[type(node.op)](calculate(node.left), calculate(node.right))
    assert int(value) == value and 0 <= value <= 100
    return int(value)


def problem(page):
    equation = page.locator(".practice-equation").get_attribute("aria-label")
    left, right = equation.split(" = ")
    assert right == "?", equation
    plain = left.replace("×", "*").replace("÷", "/").replace("−", "-")
    return left, calculate(ast.parse(plain, mode="eval").body)


def check_layout(page):
    failures = page.evaluate("""() => {
      const dialog = document.querySelector('#practiceDialog');
      const bad = [];
      if (document.querySelectorAll("dialog[open]").length !== 1) bad.push("stacked dialogs");
      for (const el of dialog.querySelectorAll('button, .practice-task, .math-equation, .practice-picture')) {
        const b = el.getBoundingClientRect(), r = dialog.getBoundingClientRect();
        if (b.left<r.left-1 || b.right>r.right+1 || b.top<r.top-1 || b.bottom>r.bottom+1 ||
            el.scrollWidth>el.clientWidth+1 || (el.matches("button") && (b.width<44 || b.height<44)))
          bad.push([el.className, b.toJSON(), el.scrollWidth, el.clientWidth]);
      }
      return bad;
    }""")
    assert not failures, (page.viewport_size, failures)


def run(browser, width, height, touch):
    page = browser.new_page(viewport={"width": width, "height": height},
                            has_touch=touch, is_mobile=touch, reduced_motion="reduce")
    page.set_default_timeout(7000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("localStorage.setItem('eric-secret-garden-render-r1', JSON.stringify({preference:'canvas',instances:500,maxDpr:1}))")

    def click(selector):
        target = page.locator(selector)
        target.tap() if touch else target.click()

    def save(key):
        return page.evaluate("key => localStorage.getItem(key)", key)

    def snap(name):
        page.screenshot(path=OUT / f"practice-{width}-{name}.png")

    def choose(value):
        click(f'[data-value="{value}"]')

    try:
        page.goto(URL, wait_until="networkidle")
        before = save(SAVE)
        click("#practiceBtn")
        check_layout(page)
        snap("start")
        assert problem(page) == ("3 + 4", 7)
        click('.practice-choice:not(:text-is("7")) >> nth=0')
        assert page.locator(".practice-choice:disabled").count() == 1
        assert len(json.loads(save(BOOK))["review"]) == 1
        click(".practice-hint")
        assert problem(page) == ("3 + 4", 7)
        click('.practice-choice:text-is("7")')
        assert page.locator(".practice-equation").get_attribute("aria-label") == "3 + 4 = 7"
        assert json.loads(save(BOOK))["tally"]["+"] == {"solved": 1, "first": 0}
        click("#closePractice")
        page.locator("#practiceDialog").wait_for(state="hidden")
        page.reload(wait_until="networkidle")
        click("#practiceBtn")
        click("#choosePractice")
        click(".practice-retry")
        assert problem(page) == ("3 + 4", 7)
        click('.practice-choice:text-is("7")')
        click(".practice-next")
        assert not json.loads(save(BOOK))["review"]
        click(".practice-summary-actions .practice-primary")
        seen = set()
        for i in range(5):
            question, n = problem(page)
            seen.add(question.split()[1])
            check_layout(page)
            if "÷" in question:
                click(".practice-hint")
                assert "每篮 1 棵" in page.locator(".practice-feedback").inner_text()
                snap("division")
            click(f'.practice-choice:text-is("{n}")')
            assert page.locator(".practice-equation").get_attribute("aria-label") == f"{question} = {n}"
            click(".practice-next")
        assert seen == set("+−×÷")
        assert page.locator(".practice-facts > div").count() == 5
        snap("harvest")
        assert save(SAVE) == before
        click("#choosePractice")
        choose("100")
        choose("steps")
        choose("keypad")
        click(".practice-settings .practice-primary")
        for i in range(5):
            question, n = problem(page)
            check_layout(page)
            if not i:
                click(".practice-hint")
                check_layout(page)
                snap("steps")
            if touch:
                for digit in str(n):
                    click(f'[data-key="{digit}"]')
                click(".practice-keypad .practice-primary")
            else:
                page.keyboard.type(str(n))
                page.keyboard.press("Enter")
            assert page.locator(".practice-equation").get_attribute("aria-label") == f"{question} = {n}"
            click(".practice-next")
        page.keyboard.press("Escape")
        page.locator("#practiceDialog").wait_for(state="hidden")
        assert save(SAVE) == before
        click("#statsBtn")
        click(".portrait-notebook-stats:visible,.desktop-notebook-stats:visible")
        click("#statsPractice")
        assert problem(page) == ("3 + 4", 7)
        click("#closePractice")
        page.locator("#statsDialog[open]").wait_for()
        assert page.locator("dialog[open]").count() == 1
        assert save(SAVE) == before
        page.keyboard.press("Escape")
        if touch:
            click("#statsBtn")
        page.once("dialog", lambda dialog: dialog.accept())
        click("#resetBtn")
        assert json.loads(save(BOOK))["flowers"] == 0
        assert not errors, errors
        print("PASS", width, height, "touch" if touch else "mouse + keyboard")
    except Exception:
        snap("failed")
        print(errors)
        raise
    finally:
        page.context.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=BROWSER, args=["--disable-gpu"])
    try:
        for size in [(1366, 768, False), (390, 844, True), (320, 568, True)]:
            run(browser, *size)
    finally:
        browser.close()

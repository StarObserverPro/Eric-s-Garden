"""The production build under Chromium, with no app-side test hooks."""
import ast
import base64
import operator
import os
import shutil
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import sync_playwright

URL = os.environ.get("ARITHMETIC_URL", "http://127.0.0.1:4175")
OUT = Path(os.environ.get("ARITHMETIC_EVIDENCE", "browser-evidence/arithmetic"))
BROWSER = (os.environ.get("ARITHMETIC_BROWSER") or shutil.which("google-chrome")
           or shutil.which("chromium") or shutil.which("chromium-browser"))
SAVE = "eric-secret-garden-r2"
BOOK = "eric-garden-practice-v1"


def saved(page, key=SAVE):
    return page.evaluate("key => JSON.parse(localStorage.getItem(key))", key)


def garden_snapshot(page):
    """Compare real plants, yields and progression separately from math credit."""
    state = saved(page) or {}
    return (state.get("level", 0), state.get("planted", False), state.get("round", 0),
            state.get("plots", []), state.get("harvested", {}), state.get("totalHarvest", {}),
            state.get("sharing"), state.get("completed", False))


def capture(page, name):
    OUT.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=OUT / f"{name}.png", timeout=30000)


@contextmanager
def chromium(*flags):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=BROWSER, args=list(flags))
        try:
            yield browser
        finally:
            browser.close()


@contextmanager
def session(browser, name, width, height, touch=False, url=URL, strict_console=False):
    """Isolate profiles so a completed level cannot leak into the next test."""
    page = browser.new_page(viewport={"width": width, "height": height}, has_touch=touch,
                            is_mobile=touch, device_scale_factor=1, reduced_motion="reduce")
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("response", lambda res: errors.append(f"{res.status} {res.url}") if res.status >= 400 else None)

    if strict_console:
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)

    def press(selector):
        item = page.locator(selector)
        item.tap() if touch else item.click()

    try:
        page.goto(url)
        page.evaluate("document.fonts.ready")
        yield page, press
        assert not errors, errors
        print(f"PASS {name} ({width} × {height})", flush=True)
    except Exception:
        print(name, errors, flush=True)
        capture(page, f"{name}-failed")
        (OUT / f"{name}-failed.html").write_text(page.content(), encoding="utf-8")
        raise
    finally:
        page.context.close()


def calculate(node):
    if isinstance(node, ast.Constant) and isinstance(node.value, int):
        return node.value
    assert isinstance(node, ast.BinOp)
    op = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv}
    value = op[type(node.op)](calculate(node.left), calculate(node.right))
    assert int(value) == value and 0 <= value <= 99
    return int(value)


def problem(page):
    assert page.locator('.practice-task[lang="en"]').count() == 1
    assert page.locator(".practice-task mark").count() in (2, 3)
    equation = page.locator(".practice-equation").get_attribute("aria-label")
    left, right = equation.split(" = ")
    assert right == "?", equation
    plain = left.replace("×", "*").replace("÷", "/").replace("−", "-")
    return left, calculate(ast.parse(plain, mode="eval").body)


def ready(page, kind):
    canvas = "#gardenCanvas" if kind == "three" else "#flatCanvas"
    page.locator(f'body[data-renderer="{kind}"] {canvas}').wait_for(state="visible", timeout=45000)
    page.wait_for_function("id => {const c=document.querySelector(id);return c.width && c.height}", arg=canvas)
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")


def check_frame(page, name):
    """Inspect the composited frame rather than a WebGL back buffer cleared after presentation."""
    OUT.mkdir(parents=True, exist_ok=True)
    pixels = page.screenshot(path=OUT / f"{name}.png", timeout=30000)
    # Exclude the controls at the edges. A dead, uniformly filled board must fail
    # even when its DOM hit targets remain operational.
    colors = page.evaluate("""async url => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const ctx = document.createElement("canvas").getContext("2d");
      const {width:w, height:h} = image;
      ctx.drawImage(image, .3*w, .4*h, .4*w, .2*h, 0, 0, 64, 32);
      const data = ctx.getImageData(0, 0, 64, 32).data;
      const colors = new Set();
      for (let i=0; i<data.length; i+=4)
        colors.add((data[i]>>5)*64 + (data[i+1]>>5)*8 + (data[i+2]>>5));
      return colors.size;
    }""", "data:image/png;base64," + base64.b64encode(pixels).decode("ascii"))
    assert colors >= 8, (name, "nearly blank garden", colors)


def check_targets(page, indices):
    """Use the displayed plot centres, including any rotation or responsive offset."""
    blocked = page.evaluate("""indices => indices.filter(i => {
      const target = document.querySelector('button[data-plot="' + i + '"]');
      if (!target) return true;
      const b = target.getBoundingClientRect();
      return !target.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
    })""", indices)
    assert not blocked, ("covered plots", blocked, page.viewport_size)


def check_dialog(page, selector):
    assert page.locator("dialog[open]").count() == 1
    assert page.locator(selector).evaluate("""el => {
      const r = el.getBoundingClientRect();
      return el.open && r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 &&
        r.bottom <= innerHeight + 1 && el.scrollWidth <= el.clientWidth + 1;
    }"""), (selector, "dialog overflow", page.viewport_size)

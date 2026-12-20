#!/usr/bin/env python3
"""
Automated mobile-first responsive layout & regression test suite for Etymon.

Verifies across narrow Android (360x800), iPhone (390x844), and Desktop (1280x800):
  1. Zero page-level horizontal overflow on every route (Home, Word dossiers including
     long words, Roots, Practice, Sets, IPA).
  2. Zero card/element clipping past viewport bounds (catches overflows even under
     overflow-x: clip).
  3. Touch-friendly chevron & close icon sizes, smooth in-place chevron rotation
     without layout shift, definition-free expanded cousin pills, and click-outside
     dismissal + viewport clamping on the PIE notation popover.
  4. Zero uncaught JS/console errors.

Usage:
  npm run build && npm run test:mobile
  python3 scripts/tests/mobile_layout.py --url http://localhost:4182/
"""

import argparse
import os
import shutil
import subprocess
import sys
import time
import urllib.request
from playwright.sync_api import sync_playwright

MOBILE_VIEWPORTS = [
    ("mobile-360", 360, 800),
    ("mobile-390", 390, 844),
]
DESKTOP_VIEWPORT = ("desktop-1280", 1280, 800)

ROUTES = [
    ("#today", "Home / Today"),
    ("#word/perspicacious", "Word: perspicacious"),
    ("#word/verisimilitude", "Word: verisimilitude"),
    ("#word/facially", "Word: facially"),
    ("#word/satisfying", "Word: satisfying"),
    ("#word/cavalier", "Word: cavalier"),
    ("#word/specious", "Word: specious"),
    ("#word/popular", "Word: popular"),
    ("#word/skeletal", "Word: skeletal"),
    ("#word/laryngeal", "Word: laryngeal"),
    ("#word/particularity", "Word: particularity"),
    ("#word/polymerization", "Word: polymerization"),
    ("#word/canal", "Word: canal"),
    ("#roots", "Roots browser"),
    ("#practice", "Practice"),
    ("#sets", "Sets"),
    ("#games", "Games lobby"),
    ("#games/kinship", "Game: Root Kinship"),
    ("#games/forge", "Game: Word Forge"),
    ("#games/connections", "Game: Root Connections"),
    ("#games/cognates", "Game: Cognate Detective"),
    ("#games/century", "Game: Century Sorter"),
    ("#games/doublets", "Game: Doublet Matchmaker"),
    ("#games/registers", "Game: Register Ladder"),
    ("#games/literal", "Game: Literal Match"),
    ("#games/ipa", "Game: IPA Sound Sprint"),
    ("#word/boast", "Word: boast (US/UK diff)"),
    ("#ipa", "IPA Guide"),
]


def wait_for_server(url: str, timeout_s: float = 20.0) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.5) as resp:
                if resp.status < 500:
                    return
        except Exception:
            time.sleep(0.25)
    raise RuntimeError(f"Preview server at {url} did not respond within {timeout_s}s")


def check_no_overflow(page, label: str, viewport_name: str, failures: list[str]) -> None:
    metrics = page.evaluate(
        """() => {
            const vw = window.innerWidth;
            const docSW = document.documentElement.scrollWidth;
            const bodySW = document.body.scrollWidth;
            const offenders = [];
            const nodes = document.querySelectorAll('.card, .dossier-card, .ipa-studio, .uet-rung, h1, header');
            for (const el of nodes) {
                const r = el.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) continue;
                if (r.right > vw + 1.5 || r.left < -1.5) {
                    offenders.push({
                        tag: el.tagName.toLowerCase(),
                        cls: (el.className || '').toString().slice(0, 40),
                        left: Math.round(r.left),
                        right: Math.round(r.right),
                        vw,
                    });
                }
            }
            return { vw, docSW, bodySW, offenders: offenders.slice(0, 6) };
        }"""
    )
    if metrics["docSW"] > metrics["vw"] + 1:
        failures.append(
            f"[{viewport_name}] {label}: documentElement.scrollWidth={metrics['docSW']} > innerWidth={metrics['vw']}"
        )
    if metrics["bodySW"] > metrics["vw"] + 1:
        failures.append(
            f"[{viewport_name}] {label}: body.scrollWidth={metrics['bodySW']} > innerWidth={metrics['vw']}"
        )
    for off in metrics["offenders"]:
        failures.append(
            f"[{viewport_name}] {label}: element <{off['tag']} class='{off['cls']}'> overflows viewport "
            f"(left={off['left']}, right={off['right']}, vw={off['vw']})"
        )


def run_interactive_mobile_checks(page, base_url: str, failures: list[str]) -> None:
    page.set_viewport_size({"width": 360, "height": 800})
    page.goto(f"{base_url}#word/facially", wait_until="networkidle")
    page.wait_for_selector("h1", timeout=10000)
    page.wait_for_timeout(350)

    # 1. Verify PIE (?) popover clamps inside 360px viewport and closes on click-outside
    pie_btn = page.locator("button[aria-label^='How to read']").first
    pie_btn.click()
    page.wait_for_timeout(150)
    popover = page.locator("div[role='dialog'][aria-label^='Reading notation']").first
    if not popover.is_visible():
        failures.append("[mobile-360] PIE notation popover failed to open")
    else:
        box = popover.bounding_box()
        if not box or box["x"] < 4 or box["x"] + box["width"] > 360 - 4:
            failures.append(f"[mobile-360] PIE popover overflows viewport: {box}")
        close_svg = popover.locator("button[aria-label='Close notation guide'] svg").first
        close_box = close_svg.bounding_box()
        if not close_box or close_box["width"] < 17:
            failures.append(f"[mobile-360] PIE close X icon too small: {close_box}")
        # Click outside (neutral non-interactive top header area) to close
        page.mouse.click(200, 24)
        page.wait_for_timeout(150)
        if popover.is_visible():
            failures.append("[mobile-360] PIE popover did not close when clicking outside")

    # 2. Verify timeline chevron size (>=36px hit target, >=20px icon), zero-shift rotation, and zero-shift in-place pill expansion
    chev_btn = page.locator(".uet-rung button.touch-icon-btn").first
    chev_btn.scroll_into_view_if_needed()
    page.wait_for_timeout(100)
    chev_box = chev_btn.bounding_box()
    if not chev_box or chev_box["width"] < 35 or chev_box["height"] < 35:
        failures.append(f"[mobile-360] Timeline expand chevron hit target too small: {chev_box}")
    svg_before = chev_btn.locator("svg").first.bounding_box()
    first_pill_before = page.locator(".uet-rung .pill-rail button.chip").first.bounding_box()
    chev_btn.click()
    page.wait_for_timeout(250)
    svg_after = chev_btn.locator("svg").first.bounding_box()
    first_pill_after = page.locator(".uet-rung .pill-rail-expanded button.chip").first.bounding_box()
    if svg_before and svg_after:
        cx_before = svg_before["x"] + svg_before["width"] / 2
        cy_before = svg_before["y"] + svg_before["height"] / 2
        cx_after = svg_after["x"] + svg_after["width"] / 2
        cy_after = svg_after["y"] + svg_after["height"] / 2
        if abs(cx_before - cx_after) > 1.5 or abs(cy_before - cy_after) > 1.5:
            failures.append(
                f"[mobile-360] Timeline chevron shifted during toggle: before=({cx_before:.1f},{cy_before:.1f}) after=({cx_after:.1f},{cy_after:.1f})"
            )
    if first_pill_before and first_pill_after:
        if abs(first_pill_before["x"] - first_pill_after["x"]) > 1.5 or abs(first_pill_before["y"] - first_pill_after["y"]) > 1.5:
            failures.append(
                f"[mobile-360] First cousin pill shifted on expand: before={first_pill_before} after={first_pill_after}"
            )
    check_no_overflow(page, "Word: facially (timeline expanded)", "mobile-360", failures)

    # Verify expanded pills contain ONLY word text (no multi-line definition spans)
    expanded_pill_lines = page.evaluate(
        """() => {
            const pills = document.querySelectorAll('.uet-rung .pill-rail-expanded button.chip');
            return Array.from(pills).map(p => ({
                text: (p.textContent || '').trim(),
                height: Math.round(p.getBoundingClientRect().height),
            }));
        }"""
    )
    if not expanded_pill_lines:
        failures.append("[mobile-360] Expected expanded cousin pills after clicking chevron")
    for p in expanded_pill_lines:
        if p["height"] > 44:
            failures.append(f"[mobile-360] Expanded pill looks too tall (may still contain definition): {p}")

    # 3. Verify IPA studio expand chevron is touch-friendly (>=36px hit target, >=21px icon) & no overflow when expanded
    ipa_btn = page.locator("button[aria-label='Expand IPA sound breakdown']").first
    ipa_box = ipa_btn.bounding_box()
    ipa_svg = ipa_btn.locator("svg").first.bounding_box()
    if not ipa_box or ipa_box["width"] < 35 or ipa_box["height"] < 35:
        failures.append(f"[mobile-360] IPA expand chevron hit target too small: {ipa_box}")
    if not ipa_svg or ipa_svg["width"] < 21:
        failures.append(f"[mobile-360] IPA expand chevron icon too small: {ipa_svg}")
    ipa_btn.click()
    page.wait_for_timeout(200)
    check_no_overflow(page, "Word: facially (IPA expanded)", "mobile-360", failures)

    # 4. Verify HeaderBreadcrumb dropdown opens cleanly inside 360px viewport and closes on click outside
    crumb_btn = page.locator("button[aria-label='Navigation path and history']").first
    crumb_btn.click()
    page.wait_for_timeout(150)
    crumb_menu = page.locator("div[role='dialog'][aria-label='Page hierarchy and recent history']").first
    if not crumb_menu.is_visible():
        failures.append("[mobile-360] Header breadcrumb dropdown failed to open")
    else:
        cbox = crumb_menu.bounding_box()
        if not cbox or cbox["x"] < 4 or cbox["x"] + cbox["width"] > 360 - 4:
            failures.append(f"[mobile-360] Header breadcrumb dropdown overflows viewport: {cbox}")
        page.mouse.click(340, 24)
        page.wait_for_timeout(150)
        if crumb_menu.is_visible():
            failures.append("[mobile-360] Header breadcrumb dropdown did not close when clicking outside")

    # 5. Verify enlarged Header Search & Settings icons (>=23px)
    for label in ("Search words, roots, or IPA", "Settings"):
        svg = page.locator(f".app-header button[aria-label='{label}'] svg").first.bounding_box()
        if not svg or svg["width"] < 23:
            failures.append(f"[mobile-360] Header '{label}' icon too small: {svg}")

    # 6. Verify Games top bar has NO back chevron, Reveal + enlarged Refresh icon (>=21px), and pre-placed Century Sorter arrows + sticky Next
    page.goto(f"{base_url}#games/century", wait_until="networkidle")
    page.wait_for_timeout(350)
    if page.locator("button[aria-label='Back to all games']").count() > 0:
        failures.append("[mobile-360] Back button left of game dropdown should be removed")
    refresh_svg = page.locator("button[aria-label='New puzzle'] svg").first.bounding_box()
    if not refresh_svg or refresh_svg["width"] < 21:
        failures.append(f"[mobile-360] Game refresh icon too small: {refresh_svg}")
    if page.locator("button[aria-label='Reveal answer']").count() == 0:
        failures.append("[mobile-360] Century Sorter missing top-right Reveal button outside card")
    ups = page.locator("button[aria-label$='earlier']")
    downs = page.locator("button[aria-label$='later']")
    if ups.count() != 4 or downs.count() != 4:
        failures.append(f"[mobile-360] Century Sorter expected 4 pre-placed up/down pairs, got {ups.count()}/{downs.count()}")
    elif not ups.nth(0).is_disabled() or ups.nth(1).is_disabled() or downs.nth(2).is_disabled() or not downs.nth(3).is_disabled():
        failures.append("[mobile-360] Century Sorter top/bottom reorder chevron disabled states incorrect")
    page.locator("button[aria-label='Reveal answer']").click()
    page.wait_for_timeout(200)
    if page.locator(".game-stage-center .card", has_text="Tap any word to explore").count() == 0:
        failures.append("[mobile-360] Century Sorter missing 'Tap any word to explore' prompt when solved")
    if page.locator(".game-action-bar button", has_text="Next").count() == 0:
        failures.append("[mobile-360] Century Sorter missing sticky footer Next button when solved")

    # 7. Verify Root Tree Visual Explorer renders directly (Tree-only, no List tab) with Origin ancestor & zero overflow
    page.goto(f"{base_url}#root/ine-pro:*dwoh%E2%82%81", wait_until="networkidle")
    page.wait_for_timeout(350)
    if not page.locator(".root-tree-wrap").first.is_visible():
        failures.append("[mobile-360] Root Tree Explorer did not render directly on root detail page")
    if page.locator("button[role='tab']", has_text="List").count() > 0:
        failures.append("[mobile-360] Root detail List tab should be removed")
    check_no_overflow(page, "Root Tree (*dwoh1)", "mobile-360", failures)

    # 8. Verify Search Modal polish: Bookmarked/Learning filters, substring <mark> highlight, and Recent Searches
    page.locator("button[aria-label='Search words, roots, or IPA']").click()
    page.wait_for_selector("[role='dialog'] input", timeout=5000)
    if page.locator("[role='dialog'] button", has_text="Bookmarked").count() == 0:
        failures.append("[mobile-360] Search modal missing Bookmarked filter chip")
    if page.locator("[role='dialog'] button", has_text="Learning").count() == 0:
        failures.append("[mobile-360] Search modal missing Learning filter chip")
    search_input = page.locator("[role='dialog'] input").first
    search_input.fill("spek")
    page.wait_for_timeout(250)
    if page.locator("[role='dialog'] mark.search-mark").count() == 0:
        failures.append("[mobile-360] Search modal did not render <mark class='search-mark'> match highlight")
    # Pick first matching result so "spek" is persisted to Recent Searches
    page.locator("[role='dialog'] [data-search-idx='0']").first.click()
    page.wait_for_timeout(250)
    page.locator("button[aria-label='Search words, roots, or IPA']").click()
    page.wait_for_selector("[role='dialog'] input", timeout=5000)
    if page.locator("[role='dialog']", has_text="Recent Searches").count() == 0:
        failures.append("[mobile-360] Search modal did not persist Recent Searches")
    page.keyboard.press("Escape")
    page.wait_for_timeout(150)

    # 9. Verify Practice custom dropdown + switching category resets revealed state & never stalls on spinner
    page.goto(f"{base_url}#practice", wait_until="networkidle")
    page.wait_for_timeout(350)
    page.locator(".practice-action-bar button.btn-primary").click()
    page.wait_for_timeout(200)
    if page.locator(".practice-action-bar button", has_text="Next").count() == 0:
        failures.append("[mobile-360] Practice reveal did not show Next button")
    # Rate as Again to populate dueIds, then switch categories rapidly and assert zero stuck spinner
    again_btn = page.locator("button[aria-label*='Again']").first
    if again_btn.count() > 0:
        again_btn.click()
        page.wait_for_timeout(150)
    for mode_label in ["Word Meaning", "Root Detective", "IPA Pronunciation", "Smart Mix"]:
        page.locator("button[aria-label='Practice mode']").click()
        page.wait_for_timeout(120)
        page.locator("[role='menu'][aria-label='Practice mode'] button", has_text=mode_label).click()
        page.wait_for_timeout(350)
        if page.locator(".loading-center").count() > 0:
            failures.append(f"[mobile-360] Practice mode '{mode_label}' stuck on loading spinner after dropdown switch")
        if page.locator(".practice-action-bar button", has_text="Next").count() > 0:
            failures.append(f"[mobile-360] Switching practice category to '{mode_label}' did not reset revealed answer state")

    # 9b. Verify Games dropdown switcher never stalls on loading spinner
    page.goto(f"{base_url}#games/forge", wait_until="networkidle")
    page.wait_for_timeout(250)
    for game_label in ["Root Kinship", "Root Connections", "IPA Sound Sprint", "Doublet Matchmaker", "Century Sorter", "Cognate Detective", "Word Forge"]:
        page.locator("button[aria-label='Switch game']").click()
        page.wait_for_timeout(120)
        page.locator("[role='menu'][aria-label='Choose a game'] button", has_text=game_label).click()
        page.wait_for_timeout(300)
        if page.locator(".loading-center").count() > 0:
            failures.append(f"[mobile-360] Game '{game_label}' stuck on loading spinner after dropdown switch")

    # 10. Verify desktop Enter key advances solved game (Word Forge)
    page.set_viewport_size({"width": 1280, "height": 800})
    page.goto(f"{base_url}#games/forge", wait_until="networkidle")
    page.wait_for_timeout(350)
    page.locator("button[aria-label='Reveal answer']").click()
    page.wait_for_timeout(200)
    if page.locator(".game-action-bar button", has_text="Next").count() == 0:
        failures.append("[desktop-1280] Word Forge sticky footer Next button not visible after Reveal")
    else:
        page.evaluate("document.activeElement?.blur()")
        page.keyboard.press("Enter")
        page.wait_for_timeout(250)
        if page.locator("button[aria-label='Reveal answer']").count() == 0:
            failures.append("[desktop-1280] Pressing Enter did not advance solved Word Forge puzzle")


NO_VERTICAL_SCROLL_ROUTES = {
    "#practice",
    "#games/kinship",
    "#games/forge",
    "#games/connections",
    "#games/cognates",
    "#games/century",
    "#games/doublets",
    "#games/ipa",
}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", help="Existing running URL to test instead of booting vite preview")
    args = parser.parse_args()

    proc = None
    base_url = args.url
    if not base_url:
        import socket
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        base_path = "/"
        index_html = os.path.join(os.getcwd(), "dist", "index.html")
        if os.path.exists(index_html):
            with open(index_html, "r", encoding="utf-8") as fh:
                html_text = fh.read()
            if "/etymon/assets/" in html_text:
                base_path = "/etymon/"
        env = os.environ.copy()
        env["VITE_BASE_PATH"] = base_path
        base_url = f"http://localhost:{port}{base_path}"
        proc = subprocess.Popen(
            ["npx", "vite", "preview", "--host", "localhost", "--port", str(port), "--strictPort"],
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        wait_for_server(base_url)

    failures: list[str] = []
    console_errors: list[str] = []

    try:
        with sync_playwright() as p:
            chrome_path = shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
            launch_kwargs = {"headless": True}
            if chrome_path:
                launch_kwargs["executable_path"] = chrome_path
            browser = p.chromium.launch(**launch_kwargs)
            context = browser.new_context()
            page = context.new_page()

            page.on(
                "pageerror",
                lambda err: console_errors.append(f"pageerror: {err}"),
            )
            page.on(
                "console",
                lambda msg: console_errors.append(f"console.{msg.type}: {msg.text}")
                if msg.type == "error"
                else None,
            )

            # Prime app load
            page.set_viewport_size({"width": 360, "height": 800})
            page.goto(base_url, wait_until="networkidle")
            page.wait_for_selector(".app-header", timeout=15000)

            for vp_name, w, h in [*MOBILE_VIEWPORTS, DESKTOP_VIEWPORT]:
                page.set_viewport_size({"width": w, "height": h})
                for route_hash, route_label in ROUTES:
                    page.goto(f"{base_url}{route_hash}", wait_until="networkidle")
                    page.wait_for_timeout(300)
                    check_no_overflow(page, route_label, vp_name, failures)
                    if route_hash in NO_VERTICAL_SCROLL_ROUTES:
                        v = page.evaluate("() => ({ sh: document.documentElement.scrollHeight, ih: window.innerHeight })")
                        if v["sh"] > v["ih"] + 1:
                            failures.append(
                                f"[{vp_name}] {route_label} has unnecessary vertical scroll: scrollHeight={v['sh']} > innerHeight={v['ih']}"
                            )

            run_interactive_mobile_checks(page, base_url, failures)
            browser.close()
    finally:
        if proc is not None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()

    if console_errors:
        failures.extend(console_errors)

    if failures:
        print("MOBILE LAYOUT TESTS FAILED:")
        for f in failures:
            print("  -", f)
        return 1

    print(
        f"ALL MOBILE & DESKTOP LAYOUT TESTS PASSED "
        f"({len(ROUTES)} routes x {len(MOBILE_VIEWPORTS) + 1} viewports + interactive mobile regression checks)."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())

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
    ("#word/captain", "Word: captain"),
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
    ("#games/century", "Game: Century Sorter (paused)"),
    ("#games/doublets", "Game: Doublet Matchmaker"),
    ("#games/registers", "Game: Register Ladder"),
    ("#games/literal", "Game: Literal Match"),
    ("#games/ipa", "Game: IPA Sound Sprint"),
    ("#word/boast", "Word: boast"),
    ("#word/bitter", "Word: bitter (two origins)"),
    ("#word/cajoled", "Word: cajoled (a form of cajole)"),
    ("#word/made", "Word: made (leads to make)"),
    ("#word/made~", "Word: made (its own page)"),
    ("#word/perspicaceous", "Word: perspicaceous (no such page)"),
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
            const nodes = document.querySelectorAll('.card, .dossier-card, .ipa-studio, h1, header, .wp-panel:not([inert]) :is(.wp-group, .wp-tile, .wp-chron > li, .wp-tree > li, .wp-letters [data-c], .wp-time p)');
            for (const el of nodes) {
                if (el.closest('[inert]')) continue; // a tab that is off to the side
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


def open_tab(page, name: str) -> None:
    page.locator(f"#wp-tab-{name}").click()
    page.wait_for_timeout(600)


def run_interactive_mobile_checks(page, base_url: str, failures: list[str]) -> None:
    page.set_viewport_size({"width": 360, "height": 800})
    page.goto(f"{base_url}#word/bitter", wait_until="networkidle")
    page.wait_for_selector("h1", timeout=10000)
    open_tab(page, "Origin")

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
        page.mouse.click(230, 24)
        page.wait_for_timeout(150)
        if popover.is_visible():
            failures.append("[mobile-360] PIE popover did not close when clicking outside")

    # 2. The word page: the origin is said on the first screen, and each tab is named there
    page.goto(f"{base_url}#word/mansion", wait_until="networkidle")
    page.wait_for_timeout(350)
    why = page.locator(".wp-why").first.bounding_box()
    if not why or why["y"] + why["height"] > 800 - 64:
        failures.append(f"[mobile-360] The sentence on the origin is below the first screen: {why}")
    tabs = page.locator(".wp-tabs [role=tab]").all_inner_texts()
    if page.locator(".wp-look button").count() != len(tabs) - 1:
        failures.append(f"[mobile-360] The first tab does not name every other tab: {tabs}")

    # 2b. Tabs open by tapping, fit their row, stay inside the screen and come back with Back
    for word, want in (
        ("knight", ["Word", "Origin", "Letters", "Meanings", "Abroad"]),
        ("second", ["Word", "Origin", "Family", "Abroad"]),
        ("keyboard", []),
    ):
        page.goto(f"{base_url}#word/{word}", wait_until="networkidle")
        page.wait_for_timeout(450)
        got = page.locator(".wp-tabs [role=tab]").all_inner_texts()
        if got != want:
            failures.append(f"[mobile-360] Tabs of {word} are {got}, not {want}")
        for t in got[1:]:
            open_tab(page, t)
            if page.locator(f".wp-panel[data-tab='{t}']").get_attribute("inert") is not None:
                failures.append(f"[mobile-360] {word}: the {t} tab did not open")
            check_no_overflow(page, f"Word: {word}, {t}", "mobile-360", failures)
            word_top = page.locator(".wp-word").bounding_box()
            if not word_top or word_top["y"] > 54:
                failures.append(f"[mobile-360] {word}, {t}: the word did not move into the bar: {word_top}")
    page.goto(f"{base_url}#word/second", wait_until="networkidle")
    page.wait_for_timeout(450)
    open_tab(page, "Family")
    page.locator(".wp-tree button", has_text="secondary").first.click()
    page.wait_for_timeout(500)
    if page.locator(".wp-word").inner_text() != "secondary" or page.locator("#wp-tab-Word").get_attribute("aria-selected") != "true":
        failures.append("[mobile-360] A relative did not open on its first tab")
    page.go_back()
    page.wait_for_timeout(600)
    if page.locator(".wp-word").inner_text() != "second" or page.locator("#wp-tab-Family").get_attribute("aria-selected") != "true":
        failures.append("[mobile-360] Back did not return to the Family tab")

    # 2c. A form of a word leads to that word, and a word without a page offers near ones
    page.goto(f"{base_url}#word/cajoled", wait_until="networkidle")
    page.wait_for_timeout(500)
    if page.locator("h1", has_text="cajole").count() == 0 or page.locator(".wp-notice").count() == 0:
        failures.append("[mobile-360] #word/cajoled did not lead to cajole")
    # "made" is make to nearly everyone; the grub spelled the same stays one tap away, and Back returns
    page.goto(f"{base_url}#word/made", wait_until="networkidle")
    page.wait_for_timeout(500)
    if page.locator(".wp-word").inner_text() != "make":
        failures.append("[mobile-360] #word/made did not lead to make")
    else:
        page.locator(".wp-notice button", has_text="made").click()
        page.wait_for_timeout(600)
        if page.locator(".wp-word").inner_text() != "made" or "grub" not in page.locator(".wp-defs").inner_text():
            failures.append("[mobile-360] The own page of made did not open from make")
        page.go_back()
        page.wait_for_timeout(600)
        if page.locator(".wp-word").inner_text() != "make":
            failures.append("[mobile-360] Back from the own page of made did not return to make")
    page.goto(f"{base_url}#word/perspicaceous", wait_until="networkidle")
    page.wait_for_timeout(700)
    if page.locator(".missing-word button", has_text="perspicacious").count() == 0:
        failures.append("[mobile-360] No near word offered for a misspelled address")
    page.goto(f"{base_url}#word/captain", wait_until="networkidle")
    page.wait_for_timeout(350)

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

    page.goto(f"{base_url}#roots", wait_until="networkidle")
    page.wait_for_timeout(350)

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

    # 6. Verify Games top bar has NO back chevron, Reveal + enlarged Refresh icon (>=21px), and paused games stay out of the way
    page.goto(f"{base_url}#games/doublets", wait_until="networkidle")
    page.wait_for_timeout(350)
    if page.locator("button[aria-label='Back to all games']").count() > 0:
        failures.append("[mobile-360] Back button left of game dropdown should be removed")
    refresh_svg = page.locator("button[aria-label='New puzzle'] svg").first.bounding_box()
    if not refresh_svg or refresh_svg["width"] < 21:
        failures.append(f"[mobile-360] Game refresh icon too small: {refresh_svg}")

    # 6b. Paused games say so at their old address and are not offered anywhere
    for gid, title in (("century", "Century Sorter"),):
        page.goto(f"{base_url}#games/{gid}", wait_until="networkidle")
        page.wait_for_timeout(250)
        if page.locator("h1", has_text=f"{title} is paused").count() == 0:
            failures.append(f"[mobile-360] {title} is not shown as paused")
    page.goto(f"{base_url}#games", wait_until="networkidle")
    page.wait_for_timeout(250)
    if page.locator("main", has_text="Century Sorter").count() > 0:
        failures.append("[mobile-360] Paused game Century Sorter is still offered")
    if page.locator("main", has_text="Root Kinship").count() == 0:
        failures.append("[mobile-360] Root Kinship is not offered")

    # 6c. Root Kinship: Reveal says where all five words come from, and Next brings another puzzle
    page.goto(f"{base_url}#games/kinship", wait_until="networkidle")
    page.wait_for_timeout(400)
    told = []
    for _ in range(2):
        page.locator("button[aria-label='Reveal answer']").click()
        page.wait_for_timeout(250)
        told.append(" ".join(page.locator(".card-subtle p").all_inner_texts()))
        page.locator("button", has_text="Next").first.click()
        page.wait_for_timeout(350)
    if told[0] == told[1] or not all("all go back to" in t and t.count("goes back to") == 2 for t in told):
        failures.append(f"[mobile-360] Root Kinship does not explain its answers: {told}")

    # 7. Verify Root Tree Visual Explorer renders directly (Tree-only, no List tab) with Origin ancestor & zero overflow
    page.goto(f"{base_url}#root/la:caput", wait_until="networkidle")
    page.wait_for_timeout(350)
    if not page.locator(".root-tree-wrap").first.is_visible():
        failures.append("[mobile-360] Root Tree Explorer did not render directly on root detail page")
    if page.locator("button[role='tab']", has_text="List").count() > 0:
        failures.append("[mobile-360] Root detail List tab should be removed")
    check_no_overflow(page, "Root Tree (caput)", "mobile-360", failures)

    # 8. Search: no filter chips, matches marked, other forms and misspellings found, recent searches kept
    def search_for(text: str) -> None:
        page.locator("[role='dialog'] input").first.fill(text)
        page.wait_for_timeout(450)

    page.locator("button[aria-label='Search words, roots, or IPA']:visible").first.click()
    page.wait_for_selector("[role='dialog'] input", timeout=5000)
    for gone in ("All words", "Has Doublet", "Germanic"):
        if page.locator("[role='dialog'] button.chip", has_text=gone).count() > 0:
            failures.append(f"[mobile-360] Search still shows the '{gone}' filter chip")
    search_for("spect")
    if page.locator("[role='dialog'] mark.search-mark").count() == 0:
        failures.append("[mobile-360] Search modal did not render <mark class='search-mark'> match highlight")
    for typed, want in (("cajoled", "cajole"), ("children", "child"), ("feet", "foot"), ("recieve", "receive"), ("perspicaceous", "perspicacious")):
        search_for(typed)
        got = page.locator("[role='dialog'] [data-search-idx] .word-specimen").all_inner_texts()
        if want not in got[:6]:
            failures.append(f"[mobile-360] Searching '{typed}' did not offer '{want}': {got[:6]}")
    page.locator("[role='dialog'] [data-search-idx='0']").first.click()
    page.wait_for_timeout(250)
    page.locator("button[aria-label='Search words, roots, or IPA']:visible").first.click()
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
    for game_label in ["Root Connections", "IPA Sound Sprint", "Doublet Matchmaker", "Cognate Detective", "Word Forge"]:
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
            chrome_path = os.environ.get("CHROME_PATH") or chrome_path
            launch_kwargs = {"headless": True, "args": os.environ.get("CHROME_ARGS", "").split()}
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
            page.wait_for_selector(".app-header", state="attached", timeout=15000)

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

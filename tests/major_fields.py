"""Read-only integration test for the four imported 2026 fields."""
import os
from playwright.sync_api import sync_playwright, expect

base = os.getenv("PREVIEW_URL", "http://127.0.0.1:4174")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
    for width in (320, 1280):
        page = browser.new_page(viewport={"width": width, "height": 800})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("response", lambda r: errors.append(r.status) if r.status >= 400 else None)
        page.goto(base)
        for name, total in [("The Open", 156), ("Masters Tournament", 91),
                            ("PGA Championship", 156), ("U.S. Open", 156)]:
            page.get_by_role("searchbox", name="Search tournaments").fill(name)
            page.get_by_role("link", name=name, exact=True).click(timeout=12000)
            expect(page.get_by_role("status")).to_contain_text(f"{total} of {total} players", timeout=12000)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            if name == "Masters Tournament":
                page.get_by_label("Search players").fill("mcilroy")
                page.get_by_role("button", name="Rory McIlroy", exact=True).click()
                expect(page.get_by_role("dialog", name="Rory McIlroy").get_by_label("Round strokes")).to_contain_text("67")
                page.get_by_role("button", name="Close", exact=True).click()
                expect(page.get_by_role("status")).to_contain_text("1 of 91 players")
                page.goto(page.url.replace("/research/", "/lineup/"))
                expect(page.get_by_role("status")).to_contain_text("read-only")
                expect(page.get_by_role("button", name="Submit")).to_have_count(0)
            page.goto(base)
        assert not errors, errors
        print(width, "passed")
        page.close()
    browser.close()

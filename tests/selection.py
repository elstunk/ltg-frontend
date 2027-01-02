"""Run against the built Vite preview with Python Playwright and Chromium."""
import os
from playwright.sync_api import sync_playwright, expect

BASE = os.getenv("PREVIEW_URL", "http://127.0.0.1:4173")
event = {"id": "a & b", "title": "Invitational" * 4, "start_date": "2026-01-12", "featured": True}
entry = {"entry_id": 12, "user": {"name": "Test entry"}, "rank": 1}
players = [{"name": "Test player", "tier": "A", "player_id": "p1", "country": "USA",
            "rounds": [{"round": 1, "strokes": 67}, {"round": 2, "strokes": 71}]}]


def fits(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), page.url


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
    for width in (320, 390, 1280):
        page = browser.new_page(viewport={"width": width, "height": 800})
        page.set_default_timeout(3500)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        replies = {
            "/api/me": (401, {}),
            "/api/tournaments": (500, {}),
            "/api/golf/news": (200, {"articles": []}),
            "/api/tournament/a%20%26%20b/research": (404, {}),
            "/api/tournaments/a%20%26%20b": (200, event),
            "/api/leaderboard/a%20%26%20b": (200, [entry]),
        }

        def respond(route):
            path = "/api/" + route.request.url.split("/api/")[1]
            if path not in replies or route.request.method != "GET":
                errors.append(path)
                return route.abort()
            status, body = replies[path]
            route.fulfill(status=status, json=body)

        page.route("**/api/**", respond)
        page.goto(BASE)
        expect(page.get_by_role("alert")).to_be_visible()
        for bad in ({"wrong": []}, [{"id": {}}]):
            replies["/api/tournaments"] = (200, bad)
            page.get_by_text("Retry").click()
            expect(page.get_by_role("alert")).to_be_visible()
        replies["/api/tournaments"] = (200, [])
        page.get_by_text("Retry").click()
        expect(page.get_by_text("No tournaments available yet.")).to_be_visible()
        for body in ([None, {"id": 0}, event, event], {"tournaments": [event]}):
            replies["/api/tournaments"] = (200, body)
            page.reload()
            expect(page.get_by_role("region", name="Featured tournament")).to_contain_text(event["title"])
            expect(page.get_by_role("link", name=event["title"])).to_have_count(1)
            fits(page)
        page.clock.install()
        pending = []
        page.route("**/api/tournaments", lambda route: pending.append(route), times=1)
        with page.expect_request("**/api/tournaments"):
            page.reload(wait_until="domcontentloaded")
        expect(page.get_by_role("status")).to_contain_text("Loading")
        page.clock.fast_forward(61000)
        expect(page.get_by_role("alert")).to_contain_text("timed out")
        pending.pop().abort()
        page.get_by_text("Retry").click()
        page.locator(".featured").click()
        expect(page.get_by_role("status")).to_contain_text("unavailable")
        expect(page.get_by_text(event["title"])).to_be_visible()
        fits(page)
        page.go_back()
        replies["/api/tournament/a%20%26%20b/research"] = (200, {"player_form": players})
        page.get_by_role("link", name=event["title"]).press("Enter")
        expect(page.get_by_text("Test player")).to_be_visible()
        expect(page.get_by_label("Field low by round")).to_contain_text("67")
        expect(page.get_by_role("cell", name="69", exact=True)).to_be_visible()
        page.get_by_role("button", name="Test player", exact=True).click()
        card = page.get_by_role("dialog", name="Test player")
        expect(card.get_by_label("Round strokes")).to_contain_text("67")
        card.get_by_role("button", name="Close").click()
        page.get_by_role("searchbox", name="Search players").fill("does not match")
        expect(page.get_by_role("status")).to_contain_text("0 of 1 players")
        page.get_by_role("button", name="Clear filters").click()
        expect(page.get_by_role("searchbox", name="Search players")).to_be_focused()
        expect(page.get_by_role("button", name="Test player", exact=True)).to_be_visible()
        fits(page)
        page.go_back()
        page.get_by_text("Build lineup").click()
        page.get_by_role("button", name="Pick golfers", exact=True).click()
        expect(page.get_by_role("button", name="Details for Test player", exact=True)).to_be_visible()
        fits(page)
        page.go_back()
        page.get_by_text("Leaderboard").click()
        expect(page.get_by_text("Test entry")).to_be_visible()
        page.get_by_role("searchbox", name="Search teams").fill("does not match")
        expect(page.get_by_text("No teams match your search.")).to_be_visible()
        page.get_by_role("button", name="Clear search").click()
        expect(page.get_by_role("searchbox", name="Search teams")).to_be_focused()
        fits(page)
        for body in ({"leaderboard": [entry]}, [{"data": [entry]}], [{"id": 1}]):
            replies["/api/leaderboard/a%20%26%20b"] = (200, body)
            page.reload()
            expected = "Leaderboard unavailable" if body == [{"id": 1}] else "Test entry"
            expect(page.get_by_text(expected)).to_be_visible()
        page.goto(BASE)
        page.get_by_text("Open by tournament ID", exact=True).click()
        page.get_by_label("Tournament ID").fill("  a & b  ")
        page.get_by_role("button", name="Open", exact=True).click()
        expect(page.get_by_text("Test player")).to_be_visible()
        replies["/api/tournaments"] = (200, [dict(event, status="upcoming", espn_id="1")])
        replies["/api/tournament/a%20%26%20b/research"] = (200, {
            "meta": {"name": event["title"], "status": "upcoming"},
            "field_only": True, "player_form": []
        })
        page.goto(BASE)
        page.locator(".featured").click()
        expect(page.get_by_role("status")).to_contain_text("Field pending")
        fits(page)
        replies["/api/tournaments"] = (200, [
            dict(event, id=str(n), title=f"Open {n}") for n in range(1, 15)
        ])
        page.goto(BASE)
        directory = page.get_by_role("list", name="Tournament directory")
        expect(directory.get_by_role("listitem")).to_have_count(12)
        page.get_by_role("button", name="Next", exact=True).click()
        expect(directory.get_by_role("listitem")).to_have_count(2)
        page.get_by_role("searchbox", name="Search tournaments").fill("Open 1")
        expect(directory.get_by_role("listitem")).to_have_count(6)
        fits(page)
        assert not errors, errors
        print(width, "passed")
        page.close()
    browser.close()

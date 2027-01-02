"""Browser regressions using local fixtures only. No mail or live requests."""
import os
from urllib.parse import urlencode
from playwright.sync_api import sync_playwright, expect

base = os.getenv("PREVIEW_URL", "http://127.0.0.1:4173")
players = [{"name": "First", "tier": "A", "player_id": 0},
           {"name": "Second", "tier": "B", "player_id": "two"}]
key = "ltg_lineup_draft_7"
requests = []
sign_in_requests = []
players += [{"name": "Pick " + str(i), "tier": tier, "player_id": str(i)}
            for i, tier in enumerate("ABBBCC", 3)]
field = {"player_form": players, "submission_enabled": True}
errors = []


def respond(route):
    path = route.request.url.split("/api/")[1]
    requests.append(path)
    if path == "auth/request-link":
        sign_in_requests.append(route.request.post_data_json)
    replies = {
        "auth/request-link": {"ok": True},
        "auth/verify-link": {"ok": True, "token": "fixture"},
        "auth/logout": {"ok": True},
        "seasons": [2099],
        "seasons/2099": {"events": [], "boards": [
            [{"rank": 1, "manager": 4, "played": 3, "total": 67.5}],
            [{"rank": 1, "manager": 4, "played": 3, "dropped": 10, "total": 57.5}], [], []]},
        "team/7": {"season": 2099, "segment": 1, "otherStarts": {"3": 3, "two": 2},
                   "thisEvent": ["two"], "roster": [], "starters": [], "version": 0, "revision": 1,
                   "round": 1, "teamId": 9, "locked": [], "rosterLocked": False},
        "me": {"ok": True},
        "leagues": {"leagues": [], "invitations": []},
        "tournaments": [],
        "golf/news": {"articles": []},
        "tournament/7/research": field,
        "leaderboard/7": {"leaderboard": [{"entry_id": 3, "user": {"email": "private@example.invalid"}}]},
        "lineup/submit": {"ok": False},
    }
    if path not in replies:
        errors.append(path)
        return route.abort()
    route.fulfill(json=replies[path])


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
    page = browser.new_page(viewport={"width": 320, "height": 800})
    page.set_default_timeout(5000)
    page.route("**/api/**", respond)
    page.on("pageerror", lambda e: errors.append(str(e)))
    return_to = "/season?source=invite#standings"
    page.goto(base + "/auth/login?" + urlencode({"next":return_to}))
    page.get_by_label("Email", exact=True).fill("test@example.invalid")
    page.get_by_role("button").click()
    expect(page.get_by_role("status")).to_contain_text("sent")
    assert sign_in_requests[-1]["next"] == return_to
    page.goto(base + "/auth/verify#" + urlencode({"token":"fixture","next":return_to}))
    expect(page).to_have_url(base + return_to)
    expect(page.get_by_role("heading", name="Season standings")).to_be_visible()
    page.get_by_role("link", name="The Lumber Yard").click()
    page.get_by_text("Sign out").click()
    expect(page.get_by_text("Sign in", exact=True)).to_be_visible()
    assert requests.count("auth/verify-link") == 1
    assert page.evaluate("localStorage.getItem('ltg_session')") is None
    page.evaluate("""localStorage.setItem('ltg_lineup_draft_7',
        JSON.stringify({A: '0', B: 'stale', C: 'extra'}))""")
    page.goto(base + "/lineup/7")
    first = page.get_by_role("button", name="First", exact=True)
    expect(first).to_have_attribute("aria-pressed", "true")
    page.get_by_role("link", name="Rules", exact=True).click()
    expect(page.get_by_role("heading", name="Rosters and tiers")).to_be_visible()
    page.go_back()
    expect(first).to_have_attribute("aria-pressed", "true")
    page.get_by_role("button", name="Choose Tier A starter", exact=True).click()
    picker = page.get_by_role("dialog", name="Tier A starter")
    picker.get_by_label("Search golfers").fill("First")
    expect(picker.get_by_role("button", name="Select First", exact=True)).to_be_visible()
    expect(picker.get_by_role("columnheader")).to_have_count(13)
    page.set_viewport_size({"width": 1280, "height": 800})
    expect(picker.get_by_role("complementary", name="Current lineup")).to_contain_text("First")
    page.set_viewport_size({"width": 320, "height": 800})
    page.keyboard.press("Escape")
    expect(picker).to_have_count(0)
    submit = page.get_by_text("Submit Lineup")
    expect(submit).to_be_disabled()
    assert page.evaluate("k => JSON.parse(localStorage.getItem(k)).roster", key) == [0]
    page.evaluate("localStorage.setItem('ltg_session','fixture')")
    page.reload()
    for name in ["First", "Second"] + ["Pick " + str(i) for i in range(3, 9)]:
        page.get_by_role("button", name=name, exact=True).click()
    expect(submit).to_be_disabled()
    expect(page.get_by_text("3/3 used or reserved · 0 left · Bench only")).to_be_visible()
    expect(page.get_by_role("button", name="Start Pick 3")).to_be_disabled()
    expect(page.get_by_role("button", name="Start Second")).to_be_enabled()
    for name in ["First", "Second", "Pick 4", "Pick 7"]:
        page.get_by_role("button", name="Start " + name, exact=True).click()
    expect(page.get_by_role("button", name="Start Pick 3")).to_be_disabled()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    expect(submit).to_be_disabled()
    page.get_by_role("radio", name="Captain First").check()
    submit.click()
    expect(page.get_by_role("alert")).to_contain_text("Draft retained")
    key += "_9"
    assert len(page.evaluate("k => JSON.parse(localStorage.getItem(k)).roster", key)) == 8
    page.get_by_text("Clear Draft").click()
    expect(first).to_have_attribute("aria-pressed", "false")
    expect(submit).to_be_disabled()
    page.reload()
    expect(first).to_have_attribute("aria-pressed", "false")
    assert page.evaluate("k => localStorage.getItem(k)", key) is None
    for rows in ([], [{"player_id": 1, "name": "Untiered"}]):
        field["player_form"] = rows
        page.reload()
        expect(page.get_by_role("status")).to_be_visible()
        expect(submit).to_have_count(0)
    page.goto(base + "/leaderboard/7")
    expect(page.get_by_text("Anonymous")).to_be_visible()
    expect(page.locator("body")).not_to_contain_text("@")
    page.route("**/api/leaderboard/7", lambda route: route.fulfill(json={
        "scoring": "ltg", "final": True, "leaderboard": [
            {"entry_id": 7, "rank": 1, "total": 23.75, "captain_points": 23.75, "bonus": 6.25, "daily": [17.5, 0]}]}))
    page.reload()
    expect(page.get_by_text("Captain: 23.75", exact=True)).to_be_visible()
    expect(page.get_by_text("R1 17.5", exact=True)).to_be_visible()
    expect(page.get_by_text("R2 0", exact=True)).to_be_visible()
    for width in (320, 390, 1280):
        page.set_viewport_size({"width": width, "height": 800})
        assert page.locator(".board-entry").evaluate("entry => entry.scrollWidth <= entry.clientWidth")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.goto(base + "/season")
    expect(page.get_by_role("table")).to_contain_text("67.5")
    page.get_by_role("button", name="Segment 1").click()
    expect(page.get_by_role("table")).to_contain_text("57.5")
    expect(page.get_by_label("Segment 1 season statistics")).to_contain_text("57.5")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.get_by_role("button", name="Segment 2").click()
    expect(page.get_by_text("No final scores yet.")).to_be_visible()
    assert not errors, errors
    print("Account, draft and leaderboard checks passed")
    browser.close()

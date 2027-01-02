"""Exercise the league UI with disposable API fixtures."""
import os
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

base = os.getenv("PREVIEW_URL", "http://127.0.0.1:4173")
league_url = "/leagues/7"
team_url = league_url + "/teams/23"
summary = {"id": 7, "name": "The Clubhouse League", "team_id": 23, "team_name": "The Rams"}
league = {
    **summary,
    "announcement": "Practice round opens Friday.",
    "commissioner": True,
    "season": 2099,
    "seasons": [2099],
    "teams": [{"id": 23, "team_name": "The Rams", "commissioner": True},
              {"id": 24, "team_name": "Fairway Crew", "commissioner": False}],
    "boards": [[{"rank": 1, "manager": 23, "total": 72.5, "played": 1},
                {"rank": 2, "manager": 24, "total": 64, "played": 1}],
               [{"rank": 1, "manager": 23, "total": 72.5, "played": 1, "dropped": 0}], [], []],
    "events": [{"id": 14, "name": "Practice Open", "season": 2099, "segment": 1,
                "status": "final", "final": True},
               {"id": 16, "name": "Lumber Yard Invitational", "season": 2099, "segment": 1,
                "status": "upcoming", "startsAt": None, "final": False}],
}
settings = {
    "name": league["name"],
    "announcement": league["announcement"],
    "invitations_open": True,
    "invitations": [],
    "events": [{"id": 15, "name": "Clubhouse Classic", "season": 2099, "segment": 2,
                "editable": True, "selected": False}],
}
team = {"name": "The Rams", "own": True, "entries": [{
    "id": 14, "name": "Practice Open", "season": 2099, "segment": 1, "final": True,
    "points": 72.5, "captain": "Tiger Woods",
    "roster": [{"id": 1, "name": "Tiger Woods", "tier": "A"}],
    "golferResults": [{"id": 1, "started": True, "captain": True, "points": 42.5,
                       "captainExtra": 8.5, "roundPoints": 17.5, "finishBonus": 25}],
}]}
errors = []


def respond(route):
    path = urlparse(route.request.url).path.removeprefix("/api")
    method = route.request.method
    if method == "GET":
        replies = {"/me": {"ok": True}, "/tournaments": [], "/leagues": {
            "leagues": [summary], "invitations": []}, league_url: league,
            league_url + "/settings": settings, team_url: team}
        if path not in replies:
            errors.append(path)
            return route.abort()
        return route.fulfill(json=replies[path])

    body = route.request.post_data_json
    if (method, path) == ("POST", "/leagues"):
        assert body == {"name": summary["name"], "teamName": summary["team_name"]}
    elif (method, path) == ("PATCH", league_url + "/settings"):
        assert body["announcement"] == "Welcome to the league."
        settings.update(body)
        league["announcement"] = body["announcement"]
    elif (method, path) == ("POST", league_url + "/invitations"):
        settings["invitations"].append({"id": 16, "email": body["email"]})
    elif (method, path) == ("PATCH", league_url + "/tournaments/15"):
        settings["events"][0]["selected"] = body["enabled"]
    else:
        errors.append((method, path))
        return route.abort()
    route.fulfill(json={"id": 7, "ok": True})


def fits(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
    page = browser.new_page(viewport={"width": 320, "height": 900})
    page.set_default_timeout(5000)
    page.add_init_script("localStorage.setItem('ltg_session', 'fixture')")
    page.route("**/api/**", respond)
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(base)
    expect(page.get_by_role("heading", name="League standings")).to_be_visible()
    expect(page.get_by_text("Practice round opens Friday.")).to_be_visible()
    fits(page)

    page.goto(base + "/leagues/new")
    page.get_by_label("League name").fill("The Clubhouse League")
    page.get_by_label("Your team name").fill("The Rams")
    page.get_by_role("button", name="Create league").click()
    expect(page.get_by_role("heading", name="The Clubhouse League")).to_be_visible()
    page.get_by_role("button", name="Segment 1").click()
    expect(page.get_by_role("table", name="Segment 1 standings")).to_be_visible()
    played = page.get_by_role("columnheader", name="Played")
    assert played.evaluate("cell => cell.getBoundingClientRect().height < 48")
    fits(page)
    if os.getenv("LEAGUE_SCREENSHOT"):
        page.set_viewport_size({"width": 1280, "height": 950})
        page.get_by_role("button", name="Overall").click()
        fits(page)
        page.screenshot(path=os.environ["LEAGUE_SCREENSHOT"], full_page=True)
        page.set_viewport_size({"width": 320, "height": 900})

    page.get_by_role("link", name="Commissioner settings").click()
    page.get_by_label("Announcement").fill("Welcome to the league.")
    page.get_by_role("button", name="Save settings").click()
    expect(page.get_by_role("status")).to_have_text("Settings saved.")
    page.get_by_label("Manager email").fill("test@example.invalid")
    page.get_by_role("button", name="Add invitation").click()
    expect(page.get_by_text("test@example.invalid")).to_be_visible()
    page.get_by_role("button", name="Add Clubhouse Classic").click()
    expect(page.get_by_role("button", name="Remove Clubhouse Classic")).to_have_attribute("aria-pressed", "true")
    fits(page)

    page.get_by_role("link", name="League home").click()
    expect(page.get_by_text("Welcome to the league.")).to_be_visible()
    page.get_by_role("link", name="My team").click()
    history = page.get_by_role("heading", name="Golfer history").locator("..")
    history.get_by_text("Tiger Woods", exact=True).click()
    expect(history).to_contain_text("42.5 pts")
    for metric, value in {"Rostered": "1", "Started": "1", "Captain": "1", "Captain extra": "8.5"}.items():
        expect(history.locator("dt").get_by_text(metric, exact=True).locator("..").locator("dd")).to_have_text(value)
    fits(page)
    page.get_by_label("Segment", exact=True).select_option("2")
    expect(page.get_by_text("Tiger Woods", exact=True)).to_have_count(0)
    assert not errors, errors
    print("League home, creation, commissioner settings and golfer history passed at 320px")
    browser.close()

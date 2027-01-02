"""Exercise the league UI with disposable API fixtures."""
import os
import base64
import re
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qsl, urlparse

from playwright.sync_api import expect, sync_playwright

base = os.getenv("PREVIEW_URL", "http://127.0.0.1:4173")
league_url = "/leagues/7"
team_url = league_url + "/teams/23"
summary = {"id": 7, "name": "The Clubhouse League", "team_id": 23, "team_name": "The Rams"}
league = {
    **summary,
    "announcement": "Practice round opens Friday.",
    "commissioner": True,
    "has_history": True,
    "buy_in_cents": 25000,
    "archiveTeams": [{"record": 2, "team": "Pending Club", "manager": "Future Manager"}],
    "season": 2099,
    "seasons": [2099],
    "teams": [{"id": 23, "team_name": "The Rams", "commissioner": True},
              {"id": 24, "team_name": "Fairway Crew", "commissioner": False}],
    "boards": [[{"rank": 1, "manager": 23, "total": 72.5, "played": 1},
                {"rank": 2, "manager": 24, "total": 64, "played": 1}],
               [{"rank": 1, "manager": 23, "total": 52.5, "played": 1, "dropped": 20,
                 "events": [{"id": 14, "name": "Practice Open", "points": 20, "dropped": True}]}], [], []],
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
    "teams": league["teams"],
    "oneDrive": {"configured": True, "status": "connected", "syncedAt": None, "error": None},
    "events": [{"id": 15, "name": "Clubhouse Classic", "season": 2099, "segment": 2,
                "editable": True, "selected": False}],
}
career = {"team": "The Rams", "manager": "Sample Manager", "memberId": 23, "active": True,
          "tournaments": 80, "tournamentWins": 12.5, "lastTournamentWin": 0, "winRate": .15625, "turkey": 1, "powerRating": 142.5}
historical = [{"name": "An Archived Open", "winner": "Future Manager", "date": "2026-04-12", "payoutCents": 27500,
               "kind": "event", "segment": 2, "major": True},
              {"name": "Full Season Winner", "winner": "Sample Manager", "date": "2026-08-26", "payoutCents": 25000,
               "kind": "award", "segment": None, "major": False}]
archive = {"snapshotDate": "2026-12-30", "teams": [
    career, {"team": "Pending Club", "manager": "Future Manager", "active": True,
             "tournaments": 80, "tournamentWins": 8, "winRate": .1, "lastTournamentWin": 71},
    {"team": "Alumni Team", "manager": "Alumni Manager", "active": False,
             "tournaments": 60, "tournamentWins": 8, "winRate": .133}],
    "salmonHallOfFame": [{"manager": "Sample Manager", "status": "ACTIVE", "tournaments": 22, "startedOn": "2026-01-20"},
                         {"manager": "Future Manager", "status": "Complete", "tournaments": 18,
                          "startedOn": "2025-04-20", "endedOn": "2025-08-26"}],
    "powerRanking": {"asOf": "2026-08-26", "lookbackMonths": 24}, "results": historical}
career_wins = [{"name": name, "winner": "Sample Manager", "date": date, "season": season,
                "kind": "event", "segment": segment, "major": False, "payoutCents": 1000}
               for name, date, season, segment in [
                   ("Early Open", "2020-06-12", 2020, "Covid"),
                   ("Autumn Open", "2023-10-12", 2024, 1),
                   ("Summer Open", "2024-08-12", 2024, 4),
                   ("Latest Open", "2026-05-12", 2026, 2),
               ]]
finance = {"buyInCents": 25000, "awards": [{"name": "Most Wins", "cents": 5000}], "events": [],
           "draftValues": [{"espnId": "111", "name": "Club Classic", "segment": 1, "valueCents": 10000,
                            "sourceEvent": "Old Club Classic", "sourceCents": 10000},
                           {"espnId": "222", "name": "New Open", "segment": 2, "valueCents": None}]}
team = {"name": "The Rams", "own": True, "hasHistory": True,
        "historicalResults": [historical[1], *career_wins],
        "longestActiveDrought": archive["teams"][1],
        "career": {**career, "snapshotDate": archive["snapshotDate"]}, "entries": [{
    "id": 14, "name": "Practice Open", "season": 2099, "segment": 1, "final": True,
    "points": 72.5, "captain": "Tiger Woods",
    "roster": [{"id": 1, "name": "Tiger Woods", "tier": "A"}],
    "golferResults": [{"id": 1, "started": True, "captain": True, "points": 42.5,
                       "captainExtra": 8.5, "roundPoints": 17.5, "finishBonus": 25}],
}]}
errors = []
messages = []
round_posts = []
call_ballot = {"round": 4, "open": True, "closesAt": "2099-06-02T12:00:00Z",
    "pick": None, "result": "pending", "winner": None, "tally": [],
    "golfers": [{"id": "sample-1", "name": "Shared Golfer"},
                {"id": "sample-2", "name": "Different Golfer"}]}
news = {"articles":[{"headline":"Golf headline for the test","published":"2026-12-29T18:24:15Z",
                     "url":"https://www.espn.com/golf/story/example"}],
        "onion":{"articles":[{"headline":"Satire headline for the test","published":"2026-12-29T18:24:15Z",
                            "url":"https://theonion.com/mock-story/"}]}}
yardage = {"editable":True,"scored":False,"closesAt":"2099-06-02T12:00:00Z",
           "mine":{"body":"","share":False,"version":0},"shared":[]}
yardage_path = league_url + "/tournaments/14/rounds/4/yardage"
logo_bytes = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAIAAABt+uBvAAAAj0lEQVR42u3QMQ0AAAgDsMnAASLw7wsHnFxNqqCpaQ5RIEiQIEGCBAkShCBBggQJEiRIEIIECRIkSJAgQQgSJEiQIEGCBAlCkCBBggQJEiQIQYIECRIkSJAgBAkSJEiQIEGCBCFIkCBBggQJEoQgQYIECRIkSBCCBAkSJEiQIEGCECRIkCBBggQJQpAgQX8WTEQpALdWPM0AAAAASUVORK5CYII=")
shared_golfer = {"id": "sample-1", "name": "Shared Golfer", "tier": "A", "starter": True, "captain": False, "points": 17.5}
comparisons = {league_url + "/tournaments/14/rosters": {
    "name": "Practice Open", "revealed": True, "round": 4, "scoredRounds": 4, "final": True, "ownTeamId": 23,
    "scoresUpdatedAt": "2027-01-02T16:00:00Z",
    "corrections": [{"id": "1", "at": "2027-01-02T16:00:00Z",
                     "changes": [{"id": "sample-1", "name": "Shared Golfer", "round": 1, "before": 65, "after": 64}],
                     "scores": [{"id": 23, "points": 2.5, "oldRank": 2, "newRank": 1, "captainPoints": 2.5}]}],
    "bench": [{"round": 1, "verified": True, "best": {"incoming": "Bench A", "outgoing": "Shared Golfer",
        "gain": 2.5, "brought": 20, "replaced": 17.5, "costsStart": True, "remaining": 0}}],
    "chalk": {"total": 38, "bonus": 0, "captain": "Shared Golfer",
        "rounds": [{"round": 1, "total": 10, "golfers": [{**shared_golfer, "votes": 2}]}]},
    "teams": [{"id": 24, "name": "Fairway Crew", "rank": 2, "total": 28, "daily": [8, 12, 6, 2], "bonus": 0, "roster": [
                  {**shared_golfer, "captain": True, "points": 21.25, "daily":[8,12,6,2]},
                  {"id": "sample-2", "name": "Different Golfer", "tier": "B", "starter": False, "captain": False, "points": 11}]},
              {"id": 23, "name": "The Rams", "rank": 1, "total": 40, "daily": [10, 20, 5, 5], "bonus": 0,
               "roster": [{**shared_golfer, "daily":[10,20,5,5]}]}]},
    league_url + "/tournaments/16/rosters": {
        "name": "Lumber Yard Invitational", "revealed": False, "teams": []}}


def respond(route):
    url = urlparse(route.request.url)
    path = url.path.removeprefix("/api")
    query = dict(parse_qsl(url.query))
    method = route.request.method
    if method == "GET":
        replies = {"/me": {"ok": True}, "/tournaments": [], "/leagues": {
            "leagues": [summary], "invitations": []}, league_url: league,
            league_url + "/settings": settings, team_url: team, league_url + "/history": {"archive": archive},
            league_url + "/finance": finance, "/golf/news": news,
            league_url + "/messages": {"posts": round_posts if "round" in query else messages,"before": None},
            league_url + "/team-logos": {"ownTeamId": 23, "logos": {"23":team["logo"]} if team.get("logo") else {}}}
        replies.update(comparisons)
        replies["/team/14/cut-check"] = {"cutCheck": {"round": 3, "complete": False,
            "names": {"missed": "Friday Golfer", "in": "Weekend Golfer",
                      "cut": "Cut Starter", "bench": "Bench Choice"},
            "cuts": [{"id": "missed", "afterRound": 2, "starter": False, "options": [],
                      "protection": {"round": 3, "outgoing": "missed", "incoming": "in"}},
                     {"id": "cut", "afterRound": 2, "starter": True,
                      "options": [{"id": "bench", "locksAt":
                          (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()}]}]}}
        replies["/tournament/16/research"] = {"field_only":True,"meta":{"name":"Lumber Yard Invitational","status":"upcoming"},"player_form":[]}
        replies[yardage_path] = yardage
        replies[yardage_path.replace("/4/","/2/")] = {**yardage,"editable":False,"scored":True,
            "mine":{"body":"","share":False,"version":0}}
        replies[league_url + "/tournaments/14/rounds/4/call"] = {"call":call_ballot}
        replies[league_url + "/tournaments/14/rounds/2/call"] = {"call":None}
        replies[league_url + "/start-budget"] = {"remaining": 1, "golfers": [
            {"id": "sample-1", "name": "Shared Golfer", "used": 1, "reserved": 1},
            {"id": "sample-2", "name": "Different Golfer", "used": 0, "reserved": 0}]}
        replies[league_url + "/cup"] = {"cup": {"open": True, "entrants": [23, 24],
            "semifinals": [], "championship": None, "complete": False,
            "semifinal": {"name": "Round One"}, "final": {"name": "Round Two"}}}
        replies[league_url + "/teams/24"] = {
            "name": "Fairway Crew", "entries": [{**team["entries"][0], "points": 28}]}
        if path not in replies:
            errors.append(path)
            return route.abort()
        return route.fulfill(json=replies[path])

    body = route.request.post_data_json
    if (method, path) == ("PUT", yardage_path):
        assert body == {"body":"I’m saving a start.", "share":True,"version":0}
        yardage["mine"] = {**body,"version":1}
        return route.fulfill(json={"mine":yardage["mine"]})
    elif (method, path) == ("PATCH", league_url + "/settings"):
        assert body["announcement"] == "Welcome to the league."
        settings.update(body)
        league["announcement"] = body["announcement"]
    elif (method, path) == ("POST", league_url + "/invitations"):
        settings["invitations"].append({"id": 16, "email": body["email"]})
    elif (method, path) == ("POST", league_url + "/onedrive/refresh"):
        settings["oneDrive"]["syncedAt"] = "2026-12-30T12:30:00Z"
        settings["oneDrive"]["checkedAt"] = "2026-12-30T12:35:00Z"
    elif (method, path) == ("PATCH", league_url + "/tournaments/15"):
        settings["events"][0]["selected"] = body["enabled"]
    elif (method, path) == ("PATCH", league_url + "/finance/draft/111"):
        assert body["valueCents"] == 11050
        finance["draftValues"][0]["valueCents"] = body["valueCents"]
    elif (method, path) == ("POST", league_url + "/messages"):
        assert len(body["key"]) == 36
        posts = round_posts if "round" in query else messages
        posts.insert(0, {"id": 1,"body": body["body"],"createdAt":"2026-12-29T18:24:15Z",
                            "teamId": 23,"teamName":"The Rams"})
    elif (method, path) == ("PUT", league_url + "/tournaments/14/rounds/4/call"):
        assert body["pair"] == ["sample-1","sample-2"]
        call_ballot["pick"] = body["player"]
    elif (method, path) == ("PUT", team_url + "/logo"):
        assert base64.b64decode(body["logo"]).startswith(b"\x89PNG\r\n\x1a\n")
        team["logo"] = body["logo"]
        league["teams"][0]["has_logo"] = True
    else:
        errors.append((method, path))
        return route.abort()
    route.fulfill(json={"id": 7, "ok": True})


def fits(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
    page = browser.new_page(viewport={"width": int(os.getenv("VIEWPORT_WIDTH", "320")), "height": 900})
    page.set_default_timeout(5000)
    page.route("**/api/**", respond)
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.add_init_script("localStorage.setItem('ltg_session', 'fixture-session')")
    comparisons[league_url + "/tournaments/14/rosters"]["trials"] = {
        "taper": [{"entry_id": 23, "rank": 1, "total": 41}], "eagle": None}
    page.goto(base)
    expect(page).to_have_url(base + league_url)
    clubhouse = page.locator(".clubhouse-nav summary")
    clubhouse.click()
    expect(page.get_by_role("button", name="Sign out")).to_be_visible()
    expect(page.get_by_role("region", name="Play").get_by_role("link", name="League schedule")).to_be_visible()
    clubhouse.press("Escape")
    expect(page.get_by_role("button", name="Sign out")).not_to_be_visible()
    expect(page.get_by_role("heading", name="League standings")).to_be_visible()
    expect(page.get_by_role("link", name="Golf headline for the test")).to_be_visible()
    expect(page.get_by_role("region", name="Satire from The Onion")).to_contain_text("Satire headline for the test")
    expect(page.get_by_role("link", name="PGA TOUR on X")).to_have_attribute("href","https://x.com/PGATOUR")
    expect(page.get_by_text("Practice round opens Friday.")).to_be_visible()
    fits(page)

    page.goto(base + league_url + "#message-board")
    page.wait_for_function("""() => {
        const target = document.getElementById("message-board");
        return target && scrollY > 0 && target.getBoundingClientRect().top < innerHeight;
    }""")
    page.goto(base + league_url + "#league-schedule")
    schedule = page.locator("#league-schedule")
    schedule.get_by_role("link", name="Lumber Yard Invitational").click()
    expect(page.get_by_role("combobox", name="Event")).to_have_value("16")
    expect(page.get_by_role("link", name="Research", exact=True)).to_have_attribute("href","/research/16")

    page.goto(base + "/leagues/new")
    expect(page).to_have_url(base + league_url)
    expect(page.get_by_text("Create league", exact=True)).to_have_count(0)
    def view(name):
        page.get_by_role("group", name="Tournament views").get_by_role("button", name=name, exact=True).click()

    view("Notebook")
    expect(page.get_by_role("list", name="Tournament standings")).not_to_be_visible()
    page.get_by_text("Scoring trials", exact=True).click()
    expect(page.get_by_role("table", name="Eight-stroke taper standings")).to_contain_text("41")
    expect(page.get_by_text("Waiting for verified hole-by-hole data")).to_be_visible()
    page.reload()
    expect(page.get_by_role("button", name="Notebook", exact=True)).to_have_attribute("aria-pressed", "true")
    view("Scores")
    expect(page.get_by_role("heading", name="The Clubhouse League")).to_be_visible()
    tournament_tab = page.get_by_role("tab", name="Tournament", exact=True)
    expect(tournament_tab).to_have_attribute("aria-selected", "true")
    tournament_board = page.get_by_role("list", name="Tournament standings")
    expect(tournament_board.get_by_role("listitem").first).to_contain_text("The Rams")
    expect(tournament_board.locator(".team-badge")).to_have_text(["TR","FC"])
    expect(tournament_board.get_by_role("listitem").first).to_contain_text("40 pts")
    your_card = page.get_by_role("region", name="Your tournament card")
    expect(your_card).to_contain_text("The Rams")
    expect(your_card).to_contain_text("12 pts ahead of Fairway Crew")
    correction = page.get_by_role("region",name="Score Corrections")
    expect(correction).to_contain_text("65 → 64")
    expect(correction).to_contain_text("Rank 2 → 1")
    expect(correction).to_contain_text("+2.5 pts")
    expect(your_card.get_by_role("link",name="View matchup")).to_have_attribute("href", re.compile(r"opponent=24"))
    enlarged_text = page.add_style_tag(content=":root { font-size: 200%; }")
    assert your_card.evaluate("card => card.scrollWidth <= card.clientWidth")
    enlarged_text.evaluate("style => style.remove()")
    page.get_by_label("Find a team").fill("fairway")
    expect(tournament_board.get_by_role("listitem")).to_have_count(1)
    expect(tournament_board.get_by_label("Rank 2")).to_be_visible()
    page.get_by_label("Find a team").fill("missing club")
    expect(page.get_by_text("No teams match that search.")).to_be_visible()
    page.get_by_role("button", name="Clear search").click()
    expect(page.get_by_label("Find a team")).to_be_focused()
    expect(tournament_board.get_by_role("listitem")).to_have_count(2)
    field_fold = page.locator(".score-field-fold")
    expect(field_fold.locator("summary")).to_contain_text("2 lineups")
    field_fold.locator("summary").focus()
    field_fold.locator("summary").press("Enter")
    expect(page.get_by_label("League tournament statistics")).to_contain_text("League average")
    expect(tournament_board.locator("li").first.locator("dd")).to_have_text(["10","20","5","5","0"])
    tournament_tab.focus()
    tournament_tab.press("ArrowRight")
    segment_board = page.get_by_role("table", name="Segment 1 standings")
    expect(segment_board).to_contain_text("52.5")
    expect(segment_board).to_contain_text("20")
    page.get_by_text("Segment scorecard", exact=False).first.click()
    expect(page.get_by_role("list", name="Scores that count in this segment")).to_contain_text("20 pts · Dropped")
    played = page.get_by_role("columnheader", name="Played")
    assert played.evaluate("cell => cell.getBoundingClientRect().height < 48")
    page.get_by_role("combobox", name="Segment").select_option("2")
    expect(page.get_by_text("No final scores on the board yet.")).to_be_visible()
    page.get_by_role("tab", name="Season", exact=True).click()
    expect(page.get_by_role("table", name="Overall standings")).to_contain_text("72.5")
    expect(page.get_by_role("columnheader", name="Dropped")).to_have_count(0)
    page.get_by_role("link", name="Pending Club").click()
    expect(page.get_by_role("heading", name="Pending Club")).to_be_visible()
    expect(page.get_by_text("An Archived Open", exact=True)).to_be_visible()
    expect(page.get_by_text("Segment 2 · Major", exact=False)).to_be_visible()
    page.get_by_role("link", name="League home").click()
    fits(page)
    if os.getenv("LEAGUE_SCREENSHOT"):
        page.set_viewport_size({"width": 1280, "height": 950})
        page.get_by_role("tab", name="Season", exact=True).click()
        fits(page)
        page.screenshot(path=os.environ["LEAGUE_SCREENSHOT"], full_page=True)
        page.set_viewport_size({"width": 320, "height": 900})

    clubhouse.click()
    page.get_by_role("link", name="Commissioner settings").click()
    drive = page.get_by_role("heading", name="OneDrive career sync").locator("..")
    expect(drive.get_by_role("button", name="Reconnect OneDrive")).to_be_visible()
    drive.get_by_role("button", name="Check for updates").click()
    expect(drive.get_by_text("Last successful import", exact=False)).to_be_visible()
    expect(drive.get_by_text("Last checked", exact=False)).to_be_visible()
    page.get_by_label("Announcement").fill("Welcome to the league.")
    page.get_by_role("button", name="Save settings").click()
    expect(page.get_by_role("status")).to_have_text("Settings saved.")
    page.get_by_label("Manager email").fill("test@example.invalid")
    page.get_by_role("button", name="Add invitation").click()
    expect(page.get_by_text("test@example.invalid")).to_be_visible()
    page.get_by_role("button", name="Add Clubhouse Classic").click()
    expect(page.get_by_role("button", name="Remove Clubhouse Classic")).to_have_attribute("aria-pressed", "true")
    page.get_by_role("heading", name="Edit 2027 draft values").locator("..").get_by_text("Segment 1", exact=True).click()
    page.get_by_label("Club Classic ($)", exact=True).fill("110.50")
    page.get_by_role("button", name="Save Club Classic ($)", exact=True).click()
    expect(page.get_by_text("Saved.", exact=True)).to_be_visible()
    fits(page)

    page.get_by_role("link", name="League home").click()
    expect(page.get_by_text("Welcome to the league.")).to_be_visible()
    expect(page.get_by_role("region", name="Next tournament").get_by_role("link", name="Research tournament")).to_be_visible()
    stats = page.get_by_role("region", name="League stats")
    expect(stats.get_by_role("heading", name="Salmon Hall of Fame")).to_be_visible()
    expect(stats.get_by_text("Active streak")).to_be_visible()
    expect(stats.get_by_text("Jan 20, 2026 to Active", exact=True)).to_be_visible()
    expect(stats.get_by_text("Apr 20, 2025 to Aug 26, 2025", exact=True)).to_be_visible()
    stats.get_by_role("button", name="Current Loser", exact=True).click()
    drought = stats.locator(".salmon-chart")
    expect(drought.get_by_role("listitem").first).to_contain_text("71 tournaments")
    expect(drought.get_by_role("listitem").last).to_contain_text("0 tournaments")
    assert drought.get_by_role("listitem").first.evaluate(
        "row => row.style.getPropertyValue('--drought-end')") == "var(--drought-salmon)"
    assert drought.get_by_role("listitem").last.evaluate(
        "row => row.style.getPropertyValue('--drought-start')") == "var(--drought-green)"
    stats.get_by_role("button", name="Hall of Fame", exact=True).click()
    expect(stats.get_by_text("Active streak")).to_be_visible()
    expect(stats.get_by_role("heading", name="Power rankings")).to_be_visible()
    expect(stats.get_by_text("142.5")).to_be_visible()
    expect(stats.get_by_role("link", name="The Rams")).to_have_attribute("href", team_url)
    fits(page)
    board = page.locator("#message-board")
    board.get_by_label("Message to the league").fill("Good luck <team>!")
    board.get_by_role("button", name="Post message").click()
    expect(board.get_by_text("Good luck <team>!",exact=True)).to_be_visible()
    expect(board.get_by_role("link",name="The Rams")).to_have_attribute("href",team_url)
    page.reload()
    expect(board.get_by_text("Good luck <team>!",exact=True)).to_be_visible()
    page.get_by_role("link", name="My team").click()
    recent = page.get_by_role("heading", name="Tournament history").locator("..")
    recent.get_by_text("Practice Open", exact=True).click()
    expect(recent.get_by_text("42.5 pts", exact=True)).to_be_visible()
    expect(recent.get_by_role("link", name="League scores")).to_have_attribute("href",re.compile(r"event=14.*#league-standings"))
    recent.get_by_text("Practice Open", exact=True).click()
    page.get_by_label("Team logo").set_input_files({"name":"fixture.png","mimeType":"image/png","buffer":logo_bytes})
    expect(page.get_by_role("img",name="Logo preview")).to_be_visible()
    page.get_by_role("button",name="Save team logo").click()
    expect(page.locator("h1 img.team-logo")).to_be_visible()
    page.reload()
    expect(page.locator("h1 img.team-logo")).to_be_visible()
    expect(page.get_by_label("Team tournament statistics")).to_contain_text("72.5")
    history = page.get_by_role("heading", name="Golfer history").locator("..")
    history.get_by_text("Tiger Woods", exact=True).click()
    expect(history).to_contain_text("42.5 pts")
    for metric, value in {"Rostered": "1", "Started": "1", "Captain": "1", "Captain extra": "8.5"}.items():
        expect(history.locator("dt").get_by_text(metric, exact=True).locator("..").locator("dd")).to_have_text(value)
    fits(page)
    page.get_by_label("Segment", exact=True).select_option("2")
    expect(page.get_by_text("Tiger Woods", exact=True)).to_have_count(0)
    expect(page.get_by_role("heading", name="Career record").locator("..")).to_contain_text("12.5")
    expect(page.get_by_role("heading", name="Career record").locator("..")).to_contain_text("142.5")
    expect(page.locator(".salmon-watch")).to_contain_text("Back in the green.")
    expect(page.locator(".salmon-watch")).to_contain_text("Pending Club · 71 events")
    season = page.get_by_label("Archived season")
    wins = page.locator(".archive-win-list li")
    names = wins.locator("div > strong")
    expect(season).to_have_value("")
    expect(names).to_have_text(["Latest Open", "Summer Open", "Autumn Open", "Early Open"])
    expect(wins.locator(".archive-win-tag")).to_have_count(3)
    season.select_option("2024")
    expect(names).to_have_text(["Summer Open", "Autumn Open"])
    page.get_by_label("Archived tournament segment").select_option("4")
    expect(names).to_have_text(["Summer Open"])
    page.get_by_role("link", name="Lumber History").click()
    expect(page.get_by_role("heading", name="Salmon Hall of Fame").locator("..")).to_contain_text("22 tournaments")
    expect(page.get_by_role("heading", name="2026 season results")).to_be_visible()
    page.get_by_label("Archived tournament segment").select_option("1")
    expect(page.get_by_text("An Archived Open", exact=True)).to_have_count(0)
    page.get_by_label("Archived tournament segment").select_option("2")
    expect(page.get_by_text("An Archived Open", exact=True)).to_be_visible()
    page.get_by_label("Filter career teams").select_option("active")
    career_records = page.get_by_role("heading", name="Career records").locator("..")
    expect(career_records.get_by_text("Alumni Team", exact=True)).to_have_count(0)
    career_records.get_by_role("searchbox", name="Find a team").fill("Rams")
    expect(career_records.get_by_text("Pending Club", exact=True)).to_have_count(0)
    career_records.locator("summary").filter(has_text="The Rams").click()
    expect(career_records.get_by_role("link", name="Open team record")).to_be_visible()
    fits(page)
    page.get_by_role("link", name="Finance").click()
    expect(page.get_by_text("$250", exact=False)).to_be_visible()
    expect(page.get_by_text("$110.50", exact=True)).to_have_count(2)
    page.get_by_label("Draft finance segment").select_option("2")
    expect(page.get_by_text("Not set", exact=True)).to_be_visible()
    expect(page.get_by_text("Club Classic", exact=True)).to_have_count(0)
    fits(page)
    page.get_by_role("link", name="Rules", exact=True).click()
    expect(page.get_by_role("heading", name="Rules", exact=True)).to_be_visible()
    rules = page.get_by_role("navigation", name="Rules contents")
    rules.get_by_role("link", name="Scoring and captain").click()
    expect(page).to_have_url(base + league_url + "/rules#scoring")
    expect(page.get_by_role("region", name="Scoring and captain")).to_contain_text("A 63 scores 14")
    expect(page.get_by_role("region", name="League traditions and buy-in")).to_contain_text("$250")
    page.reload()
    expect(page.get_by_role("heading", name="Golfer availability")).to_be_visible()
    page.wait_for_function("""() => {
        const target = document.getElementById("scoring");
        return target && scrollY > 0 && target.getBoundingClientRect().top < innerHeight;
    }""")
    fits(page)
    page.goto(base + "/rules")
    expect(page.get_by_role("heading", name="Schedule and standings")).to_be_visible()
    expect(page.get_by_role("heading", name="League traditions and buy-in")).to_have_count(0)
    fits(page)
    page.goto(base + league_url)
    expect(page.get_by_role("link", name="Compare rosters", exact=True)).to_be_visible()
    expect(page.get_by_role("heading", name="The Lumber Report").locator("..")).to_contain_text("The Rams won with 40 pts")
    expect(page.get_by_role("heading", name="The Lumber Report").locator("..")).to_contain_text("Pick of the Week")
    page.locator("summary").filter(has_text="Start Budget").click()
    budget = page.get_by_role("table", name=None).filter(has=page.get_by_role("columnheader", name="Reserved"))
    expect(budget.get_by_role("row").filter(has_text="Shared Golfer").get_by_role("cell")).to_have_text(["1", "1", "1"])
    page.get_by_role("button", name="Show unused golfers").click()
    expect(budget.get_by_role("row").filter(has_text="Different Golfer")).to_be_visible()
    page.locator("summary").filter(has_text="Commissioner’s Cup").click()
    expect(page.get_by_role("list", name="Cup seeds")).to_contain_text("The Rams")
    expect(page.get_by_role("button", name="Leave Cup")).to_be_enabled()
    view("Notebook")
    expect(page.get_by_text("2 pts ahead of Chalk", exact=True)).to_be_visible()
    page.get_by_text("Bench Receipt", exact=True).click()
    expect(page.get_by_text("Would use the last segment start")).to_be_visible()
    page.locator("summary").filter(has_text="Chalk Watch").click()
    expect(page.get_by_role("heading", name="Most rostered")).to_be_visible()
    view("Scores")
    expect(tournament_board.locator(".team-badge img")).to_have_count(1)
    expect(tournament_board.get_by_role("listitem").last.locator(".team-badge")).to_have_text("FC")
    page.get_by_role("tab", name="Season", exact=True).click()
    expect(page.get_by_role("table", name="Overall standings").locator(".team-badge img")).to_have_count(1)
    page.get_by_role("tab", name="Segment", exact=True).click()
    expect(page.get_by_role("table", name="Segment 1 standings").locator(".team-badge img")).to_have_count(1)
    page.get_by_role("tab", name="Tournament", exact=True).click()
    page.get_by_role("combobox", name="Event").select_option("16")
    expect(page.get_by_text("Standings and roster comparisons open after first tee.")).to_be_visible()
    expect(page.get_by_role("link", name="Compare rosters", exact=True)).to_have_count(0)
    expect(tournament_board).to_have_count(0)
    page.get_by_role("combobox", name="Event").select_option("14")
    opponent_link = page.get_by_role("link", name="Compare with Fairway Crew")
    assert opponent_link.evaluate("""link => {
        const text = document.createRange();
        text.selectNodeContents(link);
        return text.getClientRects().length === 1 && link.scrollWidth <= link.clientWidth;
    }""")
    opponent_link.click()
    assert dict(parse_qsl(urlparse(page.url).query)) == {"season":"2099","event":"14","opponent":"24"}
    expect(page.get_by_role("combobox", name="Second team")).to_have_value("24")
    page.get_by_text("Rivalry Card", exact=True).click()
    expect(page.get_by_role("list", name="Last five meetings")).to_contain_text("72.5 – 28")
    matchup = page.locator(".compare-table")
    expect(matchup.get_by_role("columnheader", name="The Rams", exact=False)).to_be_visible()
    expect(matchup.get_by_role("columnheader", name="The Rams", exact=False).locator(".team-badge img")).to_have_count(1)
    expect(matchup.get_by_role("columnheader", name="Fairway Crew", exact=False).locator(".team-badge")).to_have_text("FC")
    expect(matchup.get_by_role("columnheader", name="Fairway Crew", exact=False)).to_contain_text("12 pts back")
    page.get_by_role("button", name="Compare Round 3", exact=True).click()
    expect(matchup.get_by_role("columnheader", name="The Rams", exact=False)).to_contain_text("1 pt back")
    expect(matchup.get_by_role("columnheader", name="Fairway Crew", exact=False)).to_contain_text("1 pt ahead")
    expect(matchup.locator(".compare-team-rounds [data-focus=true]")).to_have_count(2)
    page.reload()
    expect(page.get_by_role("button", name="Compare Round 3", exact=True)).to_have_attribute("aria-pressed","true")
    expect(matchup.get_by_text("total pts", exact=False)).to_have_count(2)
    page.get_by_role("group", name="Score comparison period").get_by_role("button", name="Total").click()
    names = matchup.locator('.compare-golfer > div:first-child > strong')
    expect(names.filter(has_text="Shared Golfer")).to_have_count(2)
    expect(matchup.locator('tr[data-role="Starter"]').first).to_contain_text("Shared Golfer")
    expect(matchup.locator('tr[data-role="Bench"]').filter(has_text="Different Golfer")).to_have_count(1)
    page.get_by_label("Show", exact=True).select_option("shared")
    expect(names.filter(has_text="Different Golfer")).to_have_count(0)
    expect(matchup.locator('tr[data-role]')).to_have_count(8)
    fits(page)
    page.get_by_label("Tournament", exact=True).select_option("16")
    expect(page.get_by_text("Rosters for Lumber Yard Invitational are revealed after first tee.", exact=False)).to_be_visible()
    expect(matchup).to_have_count(0)
    page.get_by_role("link", name="League home", exact=True).click()
    expect(page.get_by_role("combobox", name="Event")).to_have_value("16")
    expect(page.get_by_role("region", name="Beat the Drop")).to_contain_text("Beat 20 pts")
    page.get_by_role("region", name="Next tournament").get_by_role("link", name="Research tournament").click()
    expect(page.get_by_role("heading", name="Tournament research")).to_be_visible()
    page.get_by_role("link", name="League scores", exact=True).click()
    expect(page.get_by_role("combobox", name="Event")).to_have_value("16")
    expect(page.get_by_role("button",name="Scores",exact=True)).to_have_attribute("aria-pressed","true")
    comparisons[league_url + "/tournaments/14/rosters"].update({"final": False, "scoredRounds": 3})
    page.get_by_role("combobox", name="Event").select_option("14")
    view("Notebook")
    page.get_by_text("Sunday scenarios", exact=True).click()
    page.get_by_role("combobox", name="First", exact=True).select_option("sample-1")
    projection = page.get_by_role("list", name="Hypothetical standings")
    expect(projection.get_by_role("listitem").first).to_contain_text("60 pts")
    expect(projection.get_by_role("listitem").last).to_contain_text("53 pts")
    view("Scores")
    chase = page.get_by_role("region", name="Sunday Chase")
    expect(chase).to_contain_text("12 pts ahead of Fairway Crew")
    expect(chase).to_contain_text("1/1 shared Round 4 starters")
    expect(chase.locator(".chase-round-swing")).to_contain_text("1 pt lost")
    turning_point = page.get_by_role("region",name="The Yard’s Turning Point")
    expect(turning_point).to_contain_text("Fairway Crew gained 1 pt on leader The Rams in Round 3")
    turning_point.get_by_text("Golfers behind the swing").click()
    expect(turning_point).to_contain_text("Shared Golfer (+1 pt)")
    expect(turning_point.get_by_role("link",name="Compare the Round 3 rosters")).to_have_attribute("href",
        re.compile(r"opponent=23&first=24&round=3"))
    page.locator(".tournament-checkin summary").first.click()
    page.get_by_label("Rival to follow").select_option("24")
    expect(page.get_by_role("region", name="Tournament check-in")).to_contain_text("12 pts ahead")
    match = comparisons[league_url + "/tournaments/14/rosters"]
    match["scoresUpdatedAt"] = "2027-01-02T17:00:00Z"
    match["teams"][1].update({"total": 44,"daily": [6,30,5,3]})
    page.reload()
    expect(page.locator(".tournament-checkin > summary")).to_contain_text("+4 pts")
    page.locator(".tournament-checkin > summary").click()
    pulse = page.get_by_role("region", name="Tournament check-in")
    expect(pulse).to_contain_text("+4 pts")
    expect(pulse).to_contain_text("16 pts ahead")
    expect(pulse).to_contain_text("4 pts gained")
    pulse.get_by_role("button", name="Mark caught up").click()
    expect(pulse).to_contain_text("Your rank and points are unchanged.")
    view("Round Room")
    page.get_by_label("Your pre-round note").fill("I’m saving a start.")
    page.get_by_label("Share after round scores post").check()
    view("Scores")
    view("Round Room")
    expect(page.get_by_label("Your pre-round note")).to_have_value("I’m saving a start.")
    page.get_by_role("button", name="Save note").click()
    expect(page.get_by_text("Note saved.")).to_be_visible()
    game = page.get_by_role("heading", name="Make the Call").locator("..")
    game.get_by_role("button", name="Shared Golfer", exact=True).click()
    expect(game.get_by_role("button", name="Shared Golfer", exact=True)).to_have_attribute("aria-pressed","true")
    page.get_by_label("Round to follow").select_option("2")
    thread = page.get_by_role("heading", name="Round 2 Thread").locator("..")
    expect(thread).to_contain_text("The Rams took the round-points lead after Round 2.")
    expect(page.get_by_text("No note saved for this round.")).to_be_visible()
    thread.get_by_label("Message to the league").fill("Nice move after the cut.")
    thread.get_by_role("button", name="Post message").click()
    expect(thread).to_contain_text("Nice move after the cut.")
    expect(page.locator("#message-board")).not_to_contain_text("Nice move after the cut.")
    fits(page)
    league["events"][0].update({"status":"live","final":False,"startsAt":"2026-12-29T16:00:00Z"})
    page.goto(base + league_url)
    live = page.get_by_role("region", name="Tournament in progress")
    cut = page.get_by_role("region", name="Friday Cut Check")
    expect(cut).to_contain_text("Cut protection brought in Weekend Golfer for Round 3")
    expect(cut.locator("[data-lock-soon=true]")).to_contain_text("10 min left")
    expect(cut.get_by_role("link", name="Open your lineup")).to_have_attribute("href", "/lineup/14#friday-cut-check")
    expect(live.get_by_role("link", name="Manage lineup")).to_have_attribute("href", "/lineup/14")
    live.get_by_role("link", name="Check scores").click()
    expect(page.get_by_role("group", name="Tournament views").get_by_role("button", name="Scores")).to_have_attribute("aria-pressed", "true")
    expect(page.get_by_role("combobox", name="Event")).to_have_value("14")
    fits(page)
    league.update({"events":[],"has_practice":True})
    page.goto(base + league_url)
    expect(page.get_by_role("region", name="Practice replay").get_by_role("link", name="Play practice replay")).to_have_attribute("href", league_url + "/practice")
    fits(page)
    assert not errors, errors
    print("League workflow, career archive, finance and rules passed at", page.viewport_size["width"])
    browser.close()

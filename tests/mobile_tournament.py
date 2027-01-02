"""Run against the companion backend fixture and local-only Vite build."""
import os
import re
import subprocess
from playwright.sync_api import sync_playwright, expect

base = 'http://127.0.0.1:4218'
api = 'http://127.0.0.1:3318'
server = subprocess.Popen(['node', 'tests/mobile-fixture.mjs'], cwd=os.environ['LTG_BACKEND'],
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)


def command(action):
    print(action, file=server.stdin, flush=True)
    assert server.stdout.readline().strip() == 'ok'


try:
    assert server.stdout.readline().strip() == 'ready'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'))
        page = browser.new_page(viewport={'width': 320, 'height': 800})
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith((api+'/', base+'/')) else r.abort())
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_default_timeout(4500)
        page.clock.install()

        def button(name):
            return page.get_by_role('button', name=name, exact=True)

        def row(name):
            return page.locator('.lineup-sheet-tier li').filter(
                has=page.get_by_text(name, exact=True)).filter(has=page.locator('.lineup-slot-player'))

        def pick(name):
            page.get_by_role('dialog').get_by_role('button', name='Select '+name, exact=True).click()

        def open_picker():
            page.get_by_role('button', name=re.compile('^(Pick golfers|Edit roster)$')).click()

        def join(n, from_sign_in=False):
            if not from_sign_in:
                page.goto(base+'/lineup/'+str(n))
                open_picker()
                pick('fixture0')
                button('Close').click()
            button('Join tournament').click()
            expect(page.locator('.lineup-desk').get_by_role('status')).to_contain_text('Round 1')
            expect(row('fixture0')).to_be_visible()
            page.reload()
            expect(row('fixture0')).to_be_visible()

        def save():
            button('Submit Lineup').click()
            expect(page.get_by_role('status').filter(has_text='Lineup saved.')).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

        page.goto(base)
        page.evaluate("localStorage.setItem('ltg_session', 'expired-fixture')")
        event_card = page.locator('.tourney-card').filter(has_text='Local Open 1').filter(
            has=button('Build lineup'))
        event_card.get_by_role('button', name='Build lineup').click()
        expect(page).to_have_url(base+'/lineup/1')
        open_picker()
        pick('fixture0')
        button('Close').click()
        page.get_by_role('link', name='Sign in', exact=True).click()
        expect(page).to_have_url(base+'/auth/login?event=1')
        page.get_by_label('Email', exact=True).fill('mobile@example.invalid')
        page.get_by_role('button').click()
        expect(page.get_by_role('status')).to_contain_text('sent')
        command('login')
        page.goto(api+'/fixture-link')
        expect(page).to_have_url(base+'/lineup/1')
        expect(row('fixture0')).to_be_visible()
        for event in range(1, 4):
            join(event, from_sign_in=event == 1)
            open_picker()
            for i in [1,3,4,5,6,7,8]:
                pick('fixture'+str(i))
            expect(page.get_by_role('dialog').get_by_role('heading',name='Review lineup')).to_be_visible()
            button('Close').click()
            if event == 1:
                page.set_viewport_size({"width": 1280, "height": 900})
                row('fixture1').get_by_text('fixture1', exact=True).drag_to(row('fixture0'))
                expect(row('fixture1')).to_have_attribute('data-role','Starter')
                button('Start fixture0').click()
                expect(row('fixture0')).to_have_attribute('data-role','Starter')
                page.set_viewport_size({"width": 320, "height": 800})
            page.get_by_role('radio', name='Captain fixture0').check()
            if event == 2:
                page.get_by_role('checkbox', name='Auto-swap cut starters').check()
                page.get_by_label('First Tier B alternate').select_option('fixture6')
            save()
            if event == 2:
                page.reload()
                expect(page.get_by_role('checkbox', name='Auto-swap cut starters')).to_be_checked()
                expect(page.get_by_label('First Tier B alternate')).to_have_value('fixture6')
            if event == 1:
                captain_card = row('fixture0')
                expect(captain_card).to_have_attribute('data-role','Starter')
                expect(captain_card).to_contain_text('Captain')
                expect(captain_card.get_by_text('1/3 used or reserved · 2 left · This event included')).to_be_visible()
                captain_card.locator('summary').click()
                expect(captain_card.get_by_text('No finalized tournaments', exact=False)).to_be_visible()
                command('withdraw')
                page.clock.fast_forward(31000)
                expect(page.get_by_role('alert').filter(has_text='Refresh before saving.')).to_be_visible()
                expect(page.get_by_text('fixture1 · Withdrawn', exact=True).first).to_be_visible()
                expect(button('Submit Lineup')).to_be_disabled()
                button('Refresh lineup').click()
                expect(page.get_by_role('heading', name='Cut Desk')).to_be_visible()
                expect(page.get_by_text('Replace this golfer on your roster before the tournament starts.')).to_be_visible()
                button('Remove fixture1').click()
                open_picker()
                pick('fixture2')
                button('Close').click()
                save()
                command('lock')
                page.reload()
                expect(captain_card).to_contain_text('Tee locked')
                expect(button('Start fixture6')).to_be_enabled()
                expect(page.get_by_role('radio',name='Captain fixture0')).to_have_count(0)
                command('advance')
                page.reload()
                expect(page.get_by_role('status')).to_contain_text('Round 2')
                expect(row('fixture0')).to_have_attribute('data-role','Starter')
                row('fixture0').get_by_role('button', name=re.compile("Show score breakdown")).click()
                breakdown = page.get_by_role('dialog', name='fixture0')
                first_round = breakdown.get_by_role('table', name='Round scores for fixture0').get_by_role('row').nth(1)
                expect(first_round.get_by_role('cell')).to_have_text(['Starter','63','17.5'])
                breakdown.get_by_role('button', name='Close', exact=True).click()
                expect(page.get_by_text('fixture3 · Missed cut', exact=True).first).to_be_visible()
                expect(button('Swap in fixture5')).to_have_count(0)
                expect(row('fixture6')).to_have_attribute('data-role','Bench')
                button('Swap in fixture6').click()
                expect(row('fixture6')).to_have_attribute('data-role','Starter')
                expect(row('fixture3')).to_have_attribute('data-role','Bench')
                save()
                command('withdraw-live')
                page.reload()
                expect(page.get_by_text('fixture7 · Withdrawn', exact=True).first).to_be_visible()
                button('Swap in fixture8').click()
                save()
                page.reload()
                expect(row('fixture8')).to_have_attribute('data-role','Starter')
                command('finish')
                page.goto(base+'/leaderboard/1')
                page.locator('.board-entry summary').first.click()
                expect(page.get_by_text('Captain: 67.5')).to_be_visible()
                expect(page.get_by_role('heading',name='Leaderboard')).to_be_visible()
                expect(page.get_by_label('Golf field round lows')).to_contain_text('R1 low')
                expect(page.get_by_label('Tournament standings statistics')).to_contain_text('Top captain')
        command('finish-second')
        join(4)
        expect(button('Start fixture0')).to_be_disabled()
        captain_card.locator('summary').click()
        history = captain_card.locator('.golfer-events')
        expect(history.get_by_role('link', name='Local Open 2')).to_be_visible()
        expect(history.get_by_role('link', name='Local Open 1')).to_be_visible()
        expect(history.get_by_role('link')).to_have_count(2)
        expect(history.get_by_text('67.5 pts', exact=True)).to_be_visible()
        expect(history.get_by_text('13.5 captain extra included', exact=False)).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.get_by_role('link', name='2099 · Segment 1').click()
        expect(page.locator('tbody strong')).to_have_text('92.5')
        button('Segment 1').click()
        expect(page.locator('tbody strong')).to_have_text('67.5')

        command('practice')
        page.goto(base+'/leagues/100')
        page.get_by_role('link',name='Play the practice tournament').click()
        expect(page.get_by_text('against 11 sample lineups',exact=False)).to_be_visible()
        expect(button('Play round 1')).to_be_disabled()
        expect(page.locator('.practice-board')).to_have_count(0)
        button('Draft lineup').click()
        dialog = page.get_by_role('dialog',name='Pick Tier A',exact=False)
        expect(dialog.get_by_role('columnheader')).to_have_count(13)
        tab = dialog.get_by_role('tab',name='Tier A',exact=True)
        tab.focus()
        tab.press('ArrowRight')
        page.get_by_role('tab',name='Tier B',exact=True).press('Home')
        expect(tab).to_have_attribute('aria-selected','true')
        names = page.get_by_role('dialog').locator('.lineup-picker-table tbody th button')
        last_name = names.last.inner_text()
        dialog.get_by_label('Sort golfers').select_option('reverse')
        expect(names.first).to_have_text(last_name)
        dialog.get_by_label('Sort golfers').select_option('name')
        dialog.get_by_label('Filter golfers').select_option('roster')
        expect(dialog.get_by_text('No eligible golfers match.',exact=True)).to_be_visible()
        dialog.get_by_label('Filter golfers').select_option('all')

        selected = {}
        dialog = page.get_by_role('dialog')
        for tier, count in [('A',2),('B',4),('C',2)]:
            expect(dialog.get_by_role('tab',name='Tier '+tier,exact=True)).to_have_attribute('aria-selected','true')
            selected[tier] = [names.nth(i).inner_text() for i in range(count)]
            for i, name in enumerate(selected[tier]):
                dialog.get_by_label('Search golfers').fill(name)
                if tier == 'A' and i == 0:
                    dialog.get_by_role('button',name='Details for '+name,exact=True).click()
                    expect(dialog.get_by_role('heading',name=name,exact=True)).to_be_visible()
                    dialog.get_by_role('button',name='Back to golfers',exact=True).click()
                    expect(dialog.get_by_label('Search golfers')).to_have_value(name)
                    dialog.get_by_role('button',name='Details for '+name,exact=True).click()
                    dialog.get_by_role('button',name='Choose '+name,exact=True).click()
                    expect(dialog.get_by_role('button',name='Remove '+name,exact=True)).to_be_visible()
                else:
                    dialog.get_by_role('button',name='Select '+name,exact=True).click()
            if tier != 'C':
                expect(dialog.get_by_label('Search golfers')).to_have_value('')

        expect(dialog.get_by_role('heading',name='Review lineup')).to_be_focused()
        expect(button('Save lineup')).to_be_disabled()
        for tier, picks in selected.items():
            group = dialog.get_by_role('heading',name='Tier '+tier+' ·',exact=False).locator('..')
            expect(group.locator('li[data-role=Starter] .practice-roster-golfer')).to_have_text(picks[:len(picks)//2])
            expect(group.locator('li[data-role=Bench] .practice-roster-golfer')).to_have_text(picks[len(picks)//2:])
        first_tier = dialog.get_by_role('heading',name='Tier A · 1/1 starting').locator('..')
        first_tier.locator('[draggable=true]').drag_to(first_tier.locator('li[data-role=Starter]'))
        expect(first_tier.locator('li[data-role=Starter]')).to_contain_text(selected['A'][1])
        button('Start '+selected['A'][0]).click()
        expect(first_tier.locator('li[data-role=Starter]')).to_contain_text(selected['A'][0])
        page.get_by_role('radio',name='Captain '+selected['A'][0],exact=True).check()
        expect(button('Save lineup')).to_be_enabled()
        button('Save lineup').click()
        expect(dialog).to_have_count(0)
        expect(page.locator('.practice-board')).to_have_count(0)
        page.reload()
        scorecard = page.get_by_role('region',name='Team scorecard')
        expect(scorecard).to_contain_text('Round 1 lineup saved')
        expect(scorecard.get_by_text('Captain',exact=True)).to_have_count(1)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        if os.getenv('PRACTICE_SCREENSHOT'):
            scorecard.screenshot(path=os.environ['PRACTICE_SCREENSHOT'])
        button('Play round 1').click()
        expect(page.get_by_role('heading',name='Standings after round 1')).to_be_visible()
        expect(page.locator('.practice-board > li')).to_have_count(12)
        expect(page.locator('.practice-board > li[data-own=true]')).to_contain_text('My Practice Team')
        own_row = page.locator('.practice-board > li[data-own=true]')
        values = own_row.locator('summary .practice-score-value')
        expect(values).to_have_count(6)
        expect(values.nth(3)).to_contain_text('—')
        expect(values.nth(4)).to_contain_text('—')
        values.last.hover()
        expect(own_row.locator('.practice-score-flyout')).to_be_visible()
        expect(own_row.locator('.practice-score-flyout')).to_contain_text('Round 4')
        expect(own_row.get_by_role('list',name='My Practice Team starters').get_by_role('listitem')).to_have_count(4)
        own_row.locator('summary').click()
        roster_scores = own_row.get_by_role('table')
        expect(roster_scores).to_be_visible()
        expect(roster_scores.get_by_role('columnheader')).to_have_text(['Golfer','R1','R2','R3','R4','Bonus','Total'])
        expect(roster_scores.locator('tbody tr')).to_have_count(8)
        expect(roster_scores.locator('tbody tr[data-role=Starter]')).to_have_count(4)
        team_total = float(values.last.locator(':scope > span').nth(1).inner_text())
        assert sum(float(cell.inner_text()) for cell in roster_scores.locator('tbody tr td:last-child').all()) == team_total
        expect(page.locator('.practice-round-totals dd').last).to_have_text(f'{team_total:g}')
        compare = page.get_by_role('button',name='Compare with ',exact=False).first
        compare.click()
        expect(page.locator('#practice-compare h2')).to_be_focused()
        expect(page.get_by_label('First team').locator('option:checked')).to_have_text('My Practice Team (your team)')
        comparison = page.locator('.compare-table')
        expect(comparison.get_by_role('rowgroup').filter(has_text='Tier A')).to_be_visible()
        assert comparison.locator('tr[data-role]').evaluate_all("(rows) => rows.map(row => row.dataset.role)") == [
            'Starter','Bench','Starter','Starter','Bench','Bench','Starter','Bench'
        ]
        expect(comparison.get_by_text('Captain',exact=False).first).to_be_visible()
        expect(comparison.get_by_text('total pts',exact=False)).to_have_count(2)
        expect(comparison.locator('.compare-team-rounds').first.locator('b')).to_have_text([
            values.first.locator(':scope > span').nth(1).inner_text(),'—','—','—'
        ])
        slot = comparison.locator('tr[data-role=Starter] td').first
        trigger = slot.get_by_role('button',name='Show score breakdown',exact=False)
        trigger.hover()
        flyout = slot.locator('.compare-points-hover')
        expect(flyout).to_be_visible()
        expect(flyout).to_contain_text('Strokes')
        expect(flyout).to_contain_text('Starter')
        trigger.click()
        popup = slot.get_by_role('dialog')
        expect(popup.get_by_role('columnheader')).to_have_text(['Round','Lineup','Strokes','Pts'])
        expect(popup.get_by_role('row').nth(2).get_by_role('cell')).to_have_text(['—','—','—'])
        popup.get_by_role('button',name='Round 2').click()
        expect(popup.locator('.golfer-scorecard-figures dd')).to_have_text(['—','—','—'])
        bounds = popup.bounding_box()
        assert bounds['x'] >= 0 and bounds['x'] + bounds['width'] <= 320
        page.keyboard.press('Escape')
        expect(popup).to_be_hidden()
        expect(trigger).to_be_focused()
        page.get_by_label('Show',exact=True).select_option('different')
        expect(comparison.get_by_text('Shared pick',exact=False)).to_have_count(0)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.reload()
        expect(page.get_by_role('heading',name='Standings after round 1')).to_be_visible()
        for round in [2,3,4]:
            expect(page.get_by_text('Round '+str(round)+' lineup.',exact=False)).to_be_visible()
            expect(page.get_by_role('radio')).to_have_count(0)
            expect(scorecard).to_have_count(0)
            if round == 2:
                golfer = page.locator('.practice-tier-roster li').filter(has=page.get_by_text(selected['A'][0],exact=True))
                scores = golfer.locator('.practice-score-value')
                expect(scores).to_have_count(6)
                expect(scores.nth(0)).not_to_contain_text('—')
                expect(scores.nth(1)).to_contain_text('—')
                expect(scores.nth(4)).to_contain_text('—')
                button('Start '+selected['A'][1]).click()
                tier_a = page.get_by_role('heading',name='Tier A · 1/1 starting').locator('..')
                expect(tier_a.locator('li').first).to_contain_text(selected['A'][1])
                expect(tier_a.locator('li[data-role=Bench]')).to_contain_text(selected['A'][0])
                expect(tier_a.locator('li[data-role=Bench]')).to_contain_text('Captain')
                tier_b = page.get_by_role('heading',name='Tier B · 2/2 starting').locator('..')
                def tier_b_row(role, golfer):
                    return tier_b.locator(f'li[data-role={role}]').filter(
                        has=page.get_by_text(golfer, exact=True))
                b_bench = tier_b_row('Bench', selected['B'][2])
                b_bench.locator('[draggable=true]').drag_to(tier_a.locator('li[data-role=Starter]'))
                expect(b_bench).to_have_count(1)
                expect(tier_a.locator('li[data-role=Starter]')).to_contain_text(selected['A'][1])
                b_target = tier_b_row('Starter', selected['B'][0])
                b_bench.locator('[draggable=true]').drag_to(b_target)
                expect(tier_b_row('Starter', selected['B'][2])).to_have_count(1)
                expect(tier_b_row('Bench', selected['B'][0])).to_have_count(1)
                expect(tier_b_row('Starter', selected['B'][1])).to_have_count(1)
                page.get_by_label('Start '+selected['B'][0]+' in place of',exact=True).select_option(label=selected['B'][2])
                expect(tier_b_row('Starter', selected['B'][0])).to_have_count(1)
            button('Play round '+str(round)).click()
            expect(page.get_by_role('heading',name='Final standings' if round==4
                                    else 'Standings after round '+str(round))).to_be_visible()
            expect(page.locator('.practice-board > li')).to_have_count(12)
            if round == 2:
                tier_a = comparison.get_by_role('rowgroup').filter(has_text='Tier A')
                promoted = tier_a.locator('tr[data-role=Starter] td').first
                expect(promoted).to_contain_text(selected['A'][1])
                expect(tier_a.locator('tr[data-role=Bench] td').first).to_contain_text(selected['A'][0])
                promoted.get_by_role('button',name='Show score breakdown',exact=False).click()
                popup = promoted.get_by_role('dialog')
                round_rows = popup.get_by_role('row')
                assert round_rows.nth(1).get_by_role('cell').all_text_contents()[0::2] == ['Bench','0']
                assert int(round_rows.nth(1).get_by_role('cell').nth(1).inner_text()) > 0
                expect(round_rows.nth(2).get_by_role('cell').first).to_have_text('Starter')
                popup.get_by_role('button',name='Round 1').click()
                expect(popup.locator('.golfer-scorecard-figures dd').last).to_have_text('Bench')
                popup.get_by_role('button',name='Close',exact=True).click()
        expect(page.get_by_role('link',name='View the historical tournament result')).to_be_visible()
        expect(values.nth(3)).not_to_contain_text('—')
        expect(values.nth(4)).not_to_contain_text('—')
        final_golfers = page.get_by_role('heading',name='Your golfer scores').locator('..')
        expect(final_golfers.locator('.practice-roster-golfer')).to_have_count(8)
        expect(final_golfers.locator('.practice-score-value').nth(4)).not_to_contain_text('—')
        expect(scorecard).to_have_count(0)
        expect(final_golfers.get_by_role('button',name='Start ',exact=False)).to_have_count(0)
        golfer_row = final_golfers.locator('li').filter(has=page.get_by_text(selected['A'][0],exact=True))
        trigger = golfer_row.get_by_role('button',name='Show score breakdown',exact=False)
        trigger.hover()
        expect(golfer_row.locator('.compare-points-hover')).to_be_visible()
        trigger.click()
        popup = golfer_row.get_by_role('dialog')
        expect(popup.get_by_role('row').nth(2)).to_contain_text('Bench')
        popup.get_by_role('button',name='Close',exact=True).click()
        expect(page.locator('.practice-board > li[data-own=true]')).to_contain_text('My Practice Team')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        button('Replay from round 1').click()
        expect(page.locator('.practice-board')).to_have_count(0)
        expect(button('Play round 1')).to_be_disabled()
        assert not errors, errors
        browser.close()
        print('Mobile tournament and four-round 12-team replay passed')
finally:
    if server.poll() is None:
        print('stop', file=server.stdin, flush=True)
        server.stdin.close()
    assert server.wait(timeout=10) == 0

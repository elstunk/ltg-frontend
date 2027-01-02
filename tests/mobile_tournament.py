"""Run against the companion backend fixture and local-only Vite build."""
import os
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

        def join(n, from_sign_in=False):
            if not from_sign_in:
                page.goto(base+'/lineup/'+str(n))
                button('fixture0').click()
            button('Join tournament').click()
            expect(page.get_by_role('status')).to_contain_text('Round 1')
            expect(button('fixture0')).to_have_attribute('aria-pressed', 'true')
            page.reload()
            expect(button("fixture0")).to_have_attribute("aria-pressed", "true")

        def save():
            button('Submit Lineup').click()
            expect(page.get_by_role('alert')).to_have_text('Lineup saved.')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')

        page.goto(base)
        page.evaluate("localStorage.setItem('ltg_session', 'expired-fixture')")
        event_card = page.locator('.tourney-card').filter(has_text='Local Open 1').filter(
            has=button('Build lineup'))
        event_card.get_by_role('button', name='Build lineup').click()
        expect(page).to_have_url(base+'/lineup/1')
        button('fixture0').click()
        page.get_by_role('link', name='Sign in', exact=True).click()
        expect(page).to_have_url(base+'/auth/login?event=1')
        page.get_by_label('Email', exact=True).fill('mobile@example.invalid')
        page.get_by_role('button').click()
        expect(page.get_by_role('status')).to_contain_text('sent')
        command('login')
        page.goto(api+'/fixture-link')
        expect(page).to_have_url(base+'/lineup/1')
        expect(button('fixture0')).to_have_attribute('aria-pressed', 'true')
        for event in range(1, 4):
            join(event, from_sign_in=event == 1)
            for i in [1,3,4,5,6,7,8]:
                button('fixture'+str(i)).click()
            for i in [0,3,4,7]:
                button('Start fixture'+str(i)).click()
            page.get_by_role('radio', name='Captain fixture0').check()
            save()
            if event == 1:
                captain_card = page.locator('.lineup-player').filter(has=button('fixture0'))
                expect(captain_card.locator('.lineup-badges')).to_contain_text('Starter')
                expect(captain_card.locator('.lineup-badges')).to_contain_text('Captain')
                expect(captain_card.get_by_text('1/3 used or reserved · 2 left · This event included')).to_be_visible()
                captain_card.locator('summary').click()
                expect(captain_card.get_by_text('No finalized tournaments', exact=False)).to_be_visible()
                command('withdraw')
                page.clock.fast_forward(31000)
                expect(page.get_by_role('alert').filter(has_text='Refresh before saving.')).to_be_visible()
                expect(page.get_by_text('fixture1 · Withdrawn', exact=True).first).to_be_visible()
                expect(button('Submit Lineup')).to_be_disabled()
                button('Refresh lineup').click()
                expect(page.get_by_role('heading', name='Golfer alerts')).to_be_visible()
                expect(page.get_by_text('Replace this golfer on your roster before the tournament starts.')).to_be_visible()
                button('fixture1 · Withdrawn').click()
                button('fixture2').click()
                save()
                command('lock')
                page.reload()
                expect(button('Start fixture0')).to_be_disabled()
                expect(captain_card.locator('.lineup-badges')).to_contain_text('Tee locked')
                expect(button('Start fixture3')).to_be_enabled()
                expect(page.get_by_role('radio',name='Captain fixture0')).to_be_disabled()
                command('advance')
                page.reload()
                expect(page.get_by_role('status')).to_contain_text('Round 2')
                expect(button('Start fixture0')).to_have_attribute('aria-pressed','true')
                expect(page.get_by_text('fixture3 · Missed cut', exact=True).first).to_be_visible()
                expect(button('Swap in fixture5')).to_have_count(0)
                bench_card = page.locator('.lineup-player').filter(has=button('fixture6'))
                expect(bench_card.locator('.lineup-badges')).to_contain_text('Bench')
                expect(bench_card.locator('.lineup-badges')).to_contain_text('Eligible swap')
                button('Swap in fixture6').click()
                expect(button('Start fixture6')).to_have_attribute('aria-pressed','true')
                expect(button('Start fixture3')).to_have_attribute('aria-pressed','false')
                save()
                command('withdraw-live')
                page.reload()
                expect(page.get_by_text('fixture7 · Withdrawn', exact=True).first).to_be_visible()
                button('Swap in fixture8').click()
                save()
                page.reload()
                expect(button('Start fixture8')).to_have_attribute('aria-pressed','true')
                command('finish')
                page.goto(base+'/leaderboard/1')
                expect(page.get_by_text('Captain: 67.5')).to_be_visible()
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
        assert not errors, errors
        browser.close()
        print('Mobile tournament passed')
finally:
    if server.poll() is None:
        print('stop', file=server.stdin, flush=True)
        server.stdin.close()
    assert server.wait(timeout=10) == 0

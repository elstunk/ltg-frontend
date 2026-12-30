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

        def button(name):
            return page.get_by_role('button', name=name, exact=True)

        def join(n):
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

        page.goto(base+'/auth/login')
        page.get_by_label('Email', exact=True).fill('mobile@example.invalid')
        page.get_by_role('button').click()
        expect(page.get_by_role('status')).to_contain_text('sent')
        command('login')
        page.goto(api+'/fixture-link')
        expect(button('Sign out')).to_be_visible()
        for event in range(1, 4):
            join(event)
            for i in [1,3,4,5,6,7,8]:
                button('fixture'+str(i)).click()
            for i in [0,3,4,7]:
                button('Start fixture'+str(i)).click()
            page.get_by_role('radio', name='Captain fixture0').check()
            save()
            if event == 1:
                command('withdraw')
                page.reload()
                button('fixture1 · Withdrawn').click()
                button('fixture2').click()
                save()
                command('lock')
                page.reload()
                expect(button('Start fixture0')).to_be_disabled()
                expect(button('Start fixture3')).to_be_enabled()
                expect(page.get_by_role('radio',name='Captain fixture0')).to_be_disabled()
                command('advance')
                page.reload()
                expect(page.get_by_role('status')).to_contain_text('Round 2')
                expect(button('Start fixture0')).to_have_attribute('aria-pressed','true')
                command('finish')
                page.goto(base+'/leaderboard/1')
                expect(page.get_by_text('Captain: 67.5')).to_be_visible()
        join(4)
        expect(button('Start fixture0')).to_be_disabled()
        page.goto(base+'/season')
        expect(page.get_by_text('67.5', exact=True)).to_be_visible()
        button('Segment 1').click()
        expect(page.locator('tbody strong')).to_have_text('0')
        assert not errors, errors
        browser.close()
        print('Mobile tournament passed')
finally:
    if server.poll() is None:
        print('stop', file=server.stdin, flush=True)
        server.stdin.close()
    assert server.wait(timeout=10) == 0

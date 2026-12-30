"""Run against a newly started local Start-Trial session only."""
import os
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:4100"


def check(page):
    page.set_default_timeout(6500)
    errors = []
    requests = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda r: requests.append(r.url) if "/api/" in r.url else None)

    def click(text):
        page.get_by_text(text, exact=True).last.click()

    def see(text):
        page.get_by_text(text).first.wait_for()

    def show(message):
        print(message)

    def close():
        page.keyboard.press("Escape")

    def post(path, body=None):
        return page.evaluate("""async ([path,body])=>{
          const r=await fetch('/api/'+path,{method:'POST',
            headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
          return [r.status,(await r.json()).error]
        }""", [path, body or {}])

    def feed():
        return page.evaluate("async()=> (await (await fetch('/api/dashboard')).json()).data")

    page.goto(URL, wait_until="networkidle")
    see("Featured giveaways")
    assert feed()["session"] == {"role": None, "trial": True}
    show("VELOOP   /   Batches 1–6     •     Integrated local trial")
    click("Log in")
    see("Try admin draw")
    show("The temporary trial offers separate member and admin roles.")
    click("Try demo account")
    see("850 VEs")
    assert any(c["httpOnly"] for c in page.context.cookies() if c["name"] == "veloopSession")
    requests.clear()
    page.reload(wait_until="networkidle")
    see("850 VEs")
    assert requests == [URL + "/api/dashboard"], requests
    show("One dashboard request loads events, entries and wallet data.")
    page.locator('a[href="#/giveaway/iphone"]').click()
    click("Join for 250 VEs")
    show("Check the 250 VE fee before joining.")
    click("Cancel")
    assert feed()["wallet"]["VEs"] == 850
    join = "giveaways/iphone/join"
    assert post(join, {"expectedFee": {"amount": 200, "currency": "VEs"}}) == [409, "FEE_CHANGED"]
    assert feed()["ledger"] == []
    show("A test request with an outdated fee was rejected. No debit.")
    click("Join for 250 VEs")
    with page.expect_request("**/api/" + join) as pending:
        click("Confirm & join")
    assert pending.value.post_data_json["expectedFee"] == {"amount": 250, "currency": "VEs"}
    see("Entry confirmed")
    show("The confirmed entry deducts 250 VEs.")
    click("View giveaway")
    page.reload(wait_until="networkidle")
    see("Participating · View entry")
    page.locator("header").get_by_text("600 VEs").click()
    see("Entry history")
    assert post(join) == [409, "ALREADY_PARTICIPATING"]
    state = feed()
    assert state["wallet"]["VEs"] == 600 and len(state["ledger"]) == 1
    show("Reload and duplicate check passed. One debit leaves 600 VEs.")
    close()
    click("Giveaway home")
    click("View all 7")
    page.locator('a[href="#/giveaway/next-iphone"]').click()
    click("Notify me")
    see("Reminder set")
    show("The upcoming round supports a reminder while this page stays open.")
    click("Giveaway home")
    page.locator('a[href="#/giveaway/amazon-20"]').click()
    click("Join for 2,000 Tokens")
    see("Insufficient balance")
    assert feed()["wallet"]["Tokens"] == 1500
    show("The voucher costs 2,000 Tokens. The 1,500 Token balance is unchanged.")
    close()
    page.get_by_role("navigation").get_by_text("Winners").click()
    see("Claim prize")
    draw = "admin/giveaways/trial-iphone/draw"
    assert post(draw)[0] == 403
    show("The server blocks members from drawing winners.")
    for width in (320, 390, 768, 1440):
        page.set_viewport_size({"width": width, "height": 850})
        assert page.evaluate("document.documentElement.scrollWidth") == width
    page.set_viewport_size({"width": 1280, "height": 900})
    for _ in range(2):
        page.get_by_text("Claim prize", exact=True).first.click()
        fields = page.locator("dialog input").all()
        values = ["demo@example.com"] if len(fields) == 1 else [
            "Demo Member", "9000000000", "Test address", "Bhilai", "Chhattisgarh", "490001"
        ]
        assert len(fields) == len(values)
        for field, value in zip(fields, values):
            field.fill(value)
        show("Digital voucher claim with a sample email." if len(fields) == 1 else
             "Physical prize claim with fictional delivery details.")
        click("Submit claim")
        see("Your claim for")
        close()
    page.reload(wait_until="networkidle")
    assert page.get_by_text("Claim submitted", exact=True).count() == 2
    show("Both claim statuses survive a refresh.")
    page.get_by_label("Account menu").click()
    click("Log out")
    see("Signed out.")
    assert not page.get_by_text("Claim submitted", exact=True).count()
    click("Log in")
    click("Try admin draw")
    see("Admin")
    assert not page.get_by_text("Claim prize", exact=True).count()
    assert feed()["wallet"] is None
    click("Draw winners")
    see("Finalize draw")
    show("The admin can finalize a separate closed sample round.")
    click("Finalize draw")
    see("trial-iphone ·")
    assert post(draw) == [409, "DRAW_FINALIZED"]
    show("The winner appears in history. A repeat draw is rejected.")
    page.route("**/api/dashboard", lambda route: route.abort())
    page.reload()
    see("Unable to load giveaways")
    show("Simulated connection failure. The page offers a retry.")
    page.unroute("**/api/dashboard")
    click("Retry")
    see("See previous winners")
    click("Giveaway home")
    see("Featured giveaways")
    show("Connection restored. The giveaway list loads again.")
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            check(browser.new_page(viewport={"width": 1280, "height": 900}))
        finally:
            browser.close()

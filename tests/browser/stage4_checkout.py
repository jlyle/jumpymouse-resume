import json, base64, time
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
B="http://localhost:8088/jumpymouse-resume"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
UID="aaaaaaaa-0000-0000-0000-000000000001"; NEW="c0000000-0000-0000-0000-00000000000c"
exp=int(time.time())+3600; jwt=b64({"alg":"HS256"})+"."+b64({"sub":UID,"exp":exp,"role":"authenticated"})+".s"
user={"id":UID,"email":"alex@example.com","aud":"authenticated","role":"authenticated","app_metadata":{},"user_metadata":{},"created_at":"x"}
profile={"id":UID,"email":"alex@example.com","full_name":"Alex Rivera","phone":None,"is_admin":False,"is_veteran":False,"veteran_attested_at":None,"created_at":"x","updated_at":"x"}
PKGS=[{"tier":"resume","price_cents":9900},{"tier":"linkedin","price_cents":5000},{"tier":"bundle","price_cents":12500}]
ORDERS=[]; CALLS=[]; POLLS={"n":0}; MODE={"fn":"ok","capture":"ok"}; CAPTURES=[]
def handle(route):
    req=route.request; u=urlparse(req.url); p=u.path
    if p.startswith("/auth/v1/token"): return route.fulfill(json={"access_token":jwt,"token_type":"bearer","expires_in":3600,"expires_at":exp,"refresh_token":"r","user":user})
    if p=="/auth/v1/user": return route.fulfill(json=user)
    if p=="/functions/v1/create-checkout":
        if req.method=="OPTIONS": return route.fulfill(status=200, body="ok")
        body=json.loads(req.post_data); CALLS.append({"body":body,"auth":req.headers.get("authorization","")[:12]})
        if MODE["fn"]=="limit": return route.fulfill(status=429, json={"error":"Too many unfinished checkouts. Please wait a bit and try again."})
        ORDERS.append({"id":NEW,"user_id":UID,"tier":body["tier"],"status":"pending_payment","amount_cents":11250,"veteran_discount_applied":body["veteran"],"created_at":"2026-12-09T18:00:00Z","linkedin_url":None,"paid_at":None})
        return route.fulfill(json={"url":"https://www.sandbox.paypal.com/checkoutnow?token=PP1","orderId":NEW})
    if p=="/functions/v1/capture-payment":
        if req.method=="OPTIONS": return route.fulfill(status=200, body="ok")
        CAPTURES.append(json.loads(req.post_data))
        if MODE["capture"]=="declined": return route.fulfill(json={"status":"declined","error":"PayPal declined that payment method. Please try again with another."})
        ORDERS[0].update(status="awaiting_upload", paid_at="2026-12-09T18:01:00Z")
        return route.fulfill(json={"status":"paid"})
    if p.startswith("/rest/v1/packages"): return route.fulfill(json=PKGS)
    if p.startswith("/rest/v1/profiles"): return route.fulfill(json=profile)
    if p.startswith("/rest/v1/orders"):
        qs=parse_qs(u.query)
        if "id" in qs:  # success page polling
            POLLS["n"]+=1
            o=ORDERS[0]
            return route.fulfill(json={"status":o["status"],"tier":o["tier"]})
        return route.fulfill(json=ORDERS)
    if p.startswith("/rest/v1/"): return route.fulfill(json=[] if "vnd.pgrst.object" not in (req.headers.get("accept") or "") else None, status=200 if "vnd.pgrst.object" not in (req.headers.get("accept") or "") else 406)
    print("UNHANDLED", req.method, req.url); route.fulfill(status=404, body="")

with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":844}); errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
    pg.route("http://127.0.0.1:54321/**", handle)
    pg.route("https://www.sandbox.paypal.com/**", lambda r: r.fulfill(body="<h1>PayPal sandbox</h1>", headers={"content-type":"text/html"}))
    pg.goto(B+"/login/"); pg.wait_for_timeout(500); pg.fill("#email","alex@example.com"); pg.fill("#password","pw-1234567890"); pg.click("button[type=submit]"); pg.wait_for_timeout(1500)
    print("1 empty dashboard CTA:", pg.locator("text=Choose a package").count())
    pg.click("text=Choose a package"); pg.wait_for_timeout(1200)
    print("2 checkout h1:", pg.locator("h1").inner_text(), "| best value badge:", pg.locator("text=Best Value – Save $24").count())
    btn=pg.locator("main form button")
    print("3 pay disabled before ack:", btn.is_disabled(), "|", btn.inner_text())
    pg.click("text=I am a US veteran"); pg.wait_for_timeout(200)
    print("4 bundle price after veteran:", pg.locator("label", has_text="Resume + LinkedIn Bundle").inner_text().replace("\n"," | "))
    pg.screenshot(path="/tmp/jm_s4_checkout.png", full_page=True)
    pg.click("text=I understand all sales are final"); pg.wait_for_timeout(200)
    print("5 pay enabled:", not btn.is_disabled(), "|", btn.inner_text())
    MODE["fn"]="limit"; btn.click(); pg.wait_for_timeout(1200)
    print("6 server error shown:", pg.locator("main [role=alert]").inner_text())
    MODE["fn"]="ok"; btn.click(); pg.wait_for_timeout(1500)
    print("7 sent:", CALLS[-1]["body"], "| auth header:", CALLS[-1]["auth"], "| now at:", pg.url)
    # PayPal declines → clear message and Try again
    MODE["capture"]="declined"
    pg.goto(B+f"/checkout/success/?order={NEW}&token=PP1&PayerID=X"); pg.wait_for_timeout(2500)
    print("8 declined:", pg.locator("h1").inner_text(), "|", pg.locator("main [role=alert]").inner_text()[:40], "| try again:", pg.locator("main a", has_text="Try again").get_attribute("href"))
    # PayPal approves and sends them back → server captures → confirmed
    MODE["capture"]="ok"
    pg.goto(B+f"/checkout/success/?order={NEW}&token=PP1&PayerID=X"); pg.wait_for_timeout(3000)
    print("9 confirmed:", pg.locator("h1").inner_text(), "| capture asked for:", CAPTURES[-1], "| link:", pg.locator("text=Upload my resume").get_attribute("href"))
    pg.screenshot(path="/tmp/jm_s4_success.png", full_page=True)
    # cancel path + pending order on dashboard
    ORDERS[0].update(status="pending_payment", paid_at=None)
    pg.goto(B+"/checkout/?tier=resume&canceled=1"); pg.wait_for_timeout(1200)
    print("10 cancel notice:", pg.locator("text=you weren't charged").count(), "| resume preselected:", pg.locator("input[value=resume]").is_checked())
    pg.goto(B+"/dashboard/"); pg.wait_for_timeout(1500)
    print("11 pending on dashboard:", pg.locator("text=Payment not completed").count(), "| link:", pg.locator(f"a:has-text('Payment not completed')").get_attribute("href"))
    ORDERS[0].update(status="cancelled")
    pg.reload(); pg.wait_for_timeout(1500); print("12 abandoned hidden:", pg.locator("text=You haven't purchased a package yet").count())
    print("page errors:", errs); b.close()

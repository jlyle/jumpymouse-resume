import json, base64, time
from playwright.sync_api import sync_playwright
B="http://localhost:8088/jumpymouse-resume"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
def run(is_admin):
    uid="aaaaaaaa-0000-0000-0000-000000000001"
    exp=int(time.time())+3600
    jwt=b64({"alg":"HS256","typ":"JWT"})+"."+b64({"sub":uid,"role":"authenticated","exp":exp,"aud":"authenticated"})+".sig"
    user={"id":uid,"email":"alex@example.com","aud":"authenticated","role":"authenticated","app_metadata":{},"user_metadata":{},"created_at":"2026-12-01T00:00:00Z"}
    profile={"id":uid,"email":"alex@example.com","full_name":"Alex Rivera","phone":None,"is_admin":is_admin,"is_veteran":True,"veteran_attested_at":None,"created_at":"x","updated_at":"x"}
    orders=[{"id":"o1","user_id":uid,"tier":"bundle","status":"awaiting_upload","amount_cents":11250,"veteran_discount_applied":True,"created_at":"2026-12-05T00:00:00Z"}]
    def handle(route):
        u=route.request.url
        if "/auth/v1/token" in u:
            body=json.loads(route.request.post_data or "{}")
            if body.get("password")!="correct-horse-1":
                return route.fulfill(status=400, json={"code":"invalid_credentials","error_code":"invalid_credentials","msg":"Invalid login credentials"})
            return route.fulfill(json={"access_token":jwt,"token_type":"bearer","expires_in":3600,"expires_at":exp,"refresh_token":"r","user":user})
        if "/auth/v1/user" in u: return route.fulfill(json=user)
        if "/auth/v1/logout" in u: return route.fulfill(status=204, body="")
        if "/rest/v1/profiles" in u:
            if "is_admin=eq.false" in u: return route.fulfill(json=[profile|{"id":"b","full_name":"Blake Chen","is_veteran":False}])
            return route.fulfill(json=profile)
        if "/rest/v1/orders" in u: return route.fulfill(json=orders)
        return route.fulfill(status=404, body="")
    with sync_playwright() as p:
        b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":844})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("http://127.0.0.1:54321/**", handle)
        pg.goto(B+"/login/?next=/admin/"); pg.wait_for_timeout(800)
        pg.fill("#email","alex@example.com"); pg.fill("#password","wrong-pass-123"); pg.click("button[type=submit]"); pg.wait_for_timeout(1000)
        print("bad pw msg:", pg.locator("[role=alert]").first.inner_text())
        print("email kept:", repr(pg.input_value("#email"))); pg.fill("#password","correct-horse-1"); pg.click("button[type=submit]"); pg.wait_for_timeout(2500)
        print(f"admin={is_admin}: after login ->", pg.url)
        pg.screenshot(path=f"/tmp/jm_m_{is_admin}.png", full_page=True)
        print("header has Admin link:", pg.locator("header >> text=Admin").count())
        pg.reload(); pg.wait_for_timeout(2000); print("after reload ->", pg.url, "| h1:", pg.locator("h1").inner_text())
        pg.goto(B+"/login/"); pg.wait_for_timeout(2000); print("visit login while signed in ->", pg.url)
        pg.click("summary[aria-label=Menu]"); pg.wait_for_timeout(200); pg.click("details >> text=Sign out"); pg.wait_for_timeout(1500); print("after sign out ->", pg.url, "| header login link:", pg.locator("header >> text=Log in").count())
        print("page errors:", errs[:3]); b.close()
run(False); run(True)

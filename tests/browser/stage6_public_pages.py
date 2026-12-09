import json, base64, time
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
B="http://localhost:8088/jumpymouse-resume"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
UID="aaaaaaaa-0000-0000-0000-000000000001"; exp=int(time.time())+3600
jwt=b64({"alg":"HS256"})+"."+b64({"sub":UID,"exp":exp,"role":"authenticated"})+".s"
user={"id":UID,"email":"alex@example.com","aud":"authenticated","role":"authenticated","app_metadata":{},"user_metadata":{},"created_at":"x"}
profile={"id":UID,"email":"alex@example.com","full_name":"Alex Rivera","phone":None,"is_admin":False,"is_veteran":False,"veteran_attested_at":None,"created_at":"x","updated_at":"x"}
SENT=[]; MODE={"delete":"blocked","signed_out":False}
def handle(route):
    req=route.request; p=urlparse(req.url).path
    if p.startswith("/auth/v1/token"): return route.fulfill(json={"access_token":jwt,"token_type":"bearer","expires_in":3600,"expires_at":exp,"refresh_token":"r","user":user})
    if p=="/auth/v1/user": return route.fulfill(json=user)
    if p=="/auth/v1/logout": MODE["signed_out"]=True; return route.fulfill(status=204, body="")
    if p=="/functions/v1/contact":
        if req.method=="OPTIONS": return route.fulfill(body="ok")
        SENT.append(json.loads(req.post_data)); return route.fulfill(json={"ok":True})
    if p=="/functions/v1/delete-account":
        if req.method=="OPTIONS": return route.fulfill(body="ok")
        SENT.append({"delete":json.loads(req.post_data)})
        if MODE["delete"]=="blocked": return route.fulfill(status=409, json={"error":"You have an order in progress. Please message James to finish or cancel it first, then you can delete your account."})
        return route.fulfill(json={"ok":True,"filesRemoved":3})
    if p.startswith("/rest/v1/profiles"): return route.fulfill(json=profile)
    if p.startswith("/rest/v1/"):
        single="vnd.pgrst.object" in (req.headers.get("accept") or "")
        return route.fulfill(status=406, json={"code":"PGRST116"}) if single else route.fulfill(json=[])
    route.fulfill(status=404, body="")
PAGES={"/":"Translate your service","/pricing/":"Simple, upfront pricing","/about/":"James Lyle","/faq/":"Frequently asked questions",
       "/resources/":"Transition resources","/contact/":"Get in touch","/privacy/":"Privacy Policy","/terms/":"Terms of Service"}
with sync_playwright() as pw:
    b=pw.chromium.launch(); errs=[]
    ctx=b.new_context(viewport={"width":390,"height":844}); pg=ctx.new_page(); pg.on("pageerror",lambda e: errs.append(str(e)))
    ctx.route("http://127.0.0.1:54321/**", handle)
    for path,h in PAGES.items():
        pg.goto(B+path); pg.wait_for_timeout(400)
        ok = h.lower() in pg.locator("h1").first.inner_text().lower()
        print(f"1 {path:12} h1 ok={ok}  title={pg.title()!r}")
    pg.goto(B+"/"); pg.wait_for_timeout(400)
    print("2 home sections:", [pg.locator(f"#{i}").count() for i in ("how-h","pricing-h","stories-h","faq-h")], "| pricing cards:", pg.locator("text=Includes a 30-minute phone/video consultation").count())
    print("  vet prices:", pg.locator("text=/Veterans & transitioning service members: \\$/").all_inner_texts())
    pg.click("summary[aria-label=Menu]"); pg.wait_for_timeout(200)
    pg.locator("details a", has_text="About").first.click(); pg.wait_for_timeout(600)
    print("3 phone menu → About:", pg.url.endswith("/about/"), "| menu closed:", not pg.locator("details[open]").count())
    pg.goto(B+"/resources/"); pg.wait_for_timeout(300)
    hrefs=pg.locator("main a[target=_blank]").evaluate_all("els => els.map(e => e.href)")
    print("4 resource links:", len(hrefs), all(h.startswith("https://") for h in hrefs), "| rel safe:", pg.locator("main a[target=_blank]:not([rel*=noopener])").count()==0)
    pg.goto(B+"/pricing/"); pg.wait_for_timeout(300); pg.click("text=Choose the bundle"); pg.wait_for_timeout(1200)
    print("5 signed-out choose bundle →", pg.url.split("resume")[-1])
    print("  sign-up link keeps it:", pg.locator("main a", has_text="Create an account").get_attribute("href"))
    # contact
    pg.goto(B+"/contact/"); pg.wait_for_timeout(500)
    pg.fill("#your-name","Pat Smith"); pg.fill("#your-email","pat@example.com"); pg.fill("#message","hi"); pg.click("main form button"); pg.wait_for_timeout(300)
    print("6 short message refused:", pg.locator("main [role=alert]").inner_text()[:40])
    pg.wait_for_timeout(3000)
    pg.fill("#message","Do you work with Coast Guard ratings?"); pg.click("main form button"); pg.wait_for_timeout(1000)
    print("7 sent:", {k:v for k,v in SENT[-1].items() if k!="elapsedMs"}, "| elapsed>3s:", SENT[-1]["elapsedMs"]>3000, "|", pg.locator("main [role=status]").inner_text()[:30])
    pg.screenshot(path="/tmp/jm_s6_contact.png", full_page=True)
    # sign in, delete account
    pg.goto(B+"/login/"); pg.wait_for_timeout(400); pg.fill("#email","alex@example.com"); pg.fill("#password","pw-1234567890"); pg.click("main form button"); pg.wait_for_timeout(1500)
    pg.goto(B+"/contact/"); pg.wait_for_timeout(1000)
    print("8 contact prefilled:", pg.input_value("#your-name"), pg.input_value("#your-email"), "| client tip:", pg.locator("text=Already a client?").count())
    pg.goto(B+"/profile/"); pg.wait_for_timeout(1200)
    pg.click("text=Delete my account"); btn=pg.locator("text=Permanently delete my account")
    print("9 delete disabled until DELETE typed:", btn.is_disabled())
    pg.fill("#type-delete-to-confirm","DELETE"); btn.click(); pg.wait_for_timeout(1000)
    print("10 blocked msg:", pg.locator("details [role=alert]").inner_text()[:45])
    MODE["delete"]="ok"; btn.click(); pg.wait_for_timeout(2500)
    print("11 after delete:", pg.url.split("resume")[-1], "| signed out:", MODE["signed_out"], "| notice:", pg.locator("text=Your account and files have been deleted").count())
    print("page errors:", errs); b.close()

import json, base64, time
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright
B="http://localhost:8088/jumpymouse-resume"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
UID="aaaaaaaa-0000-0000-0000-000000000001"; J="99999999-0000-0000-0000-000000000009"; OID="a0000000-0000-0000-0000-00000000000a"
exp=int(time.time())+3600
def tok(u): return b64({"alg":"HS256"})+"."+b64({"sub":u,"exp":exp,"role":"authenticated"})+".s"
WHO={"alex@example.com":UID,"james@example.com":J}
PROFILES={UID:{"id":UID,"email":"alex@example.com","full_name":"Alex Rivera","phone":None,"is_admin":False,"is_veteran":True,"veteran_attested_at":None,"created_at":"x","updated_at":"x"},
          J:{"id":J,"email":"james@example.com","full_name":"James Lyle","phone":None,"is_admin":True,"is_veteran":True,"veteran_attested_at":None,"created_at":"x","updated_at":"x"}}
ORDER={"id":OID,"user_id":UID,"tier":"bundle","status":"awaiting_upload","list_price_cents":12500,"discount_cents":1250,"amount_cents":11250,"veteran_discount_applied":True,"no_refund_ack_at":"x","paid_at":"2026-12-05T12:00:00Z","linkedin_url":"https://www.linkedin.com/in/alex/","linkedin_target_roles":None,"linkedin_industries":None,"linkedin_accomplishments":None,"created_at":"2026-12-05T12:00:00Z","updated_at":"x","consultation_at":None,"consultation_type":None,"consultation_booking_id":None,"payment_provider":"paypal","payment_order_id":None,"payment_capture_id":None}
def uid_of(req):
    try: return json.loads(base64.urlsafe_b64decode(req.headers.get("authorization","").split(".")[1]+"=="))["sub"]
    except Exception: return None
def handle(route):
    req=route.request; u=urlparse(req.url); p=u.path; qs=parse_qs(u.query); me=uid_of(req)
    single="vnd.pgrst.object" in (req.headers.get("accept") or "")
    if p.startswith("/auth/v1/token"):
        e=json.loads(req.post_data)["email"]; i=WHO[e]
        return route.fulfill(json={"access_token":tok(i),"token_type":"bearer","expires_in":3600,"expires_at":exp,"refresh_token":"r","user":{"id":i,"email":e,"aud":"authenticated","role":"authenticated","app_metadata":{},"user_metadata":{},"created_at":"x"}})
    if p=="/auth/v1/user": return route.fulfill(json={"id":me,"email":PROFILES[me]["email"],"aud":"authenticated","role":"authenticated","app_metadata":{},"user_metadata":{},"created_at":"x"})
    if p.startswith("/rest/v1/profiles"):
        pid=(qs.get("id",["eq."+me])[0])[3:]; pr=PROFILES.get(pid)
        return route.fulfill(json=pr) if single else route.fulfill(json=[pr] if pr else [])
    if p.startswith("/rest/v1/orders"):
        if me==UID or "user_id" not in qs or qs["user_id"][0]=="eq."+UID:
            return route.fulfill(json=ORDER) if single else route.fulfill(json=[ORDER])
        return route.fulfill(json=[])
    if p.startswith("/rest/v1/"): return route.fulfill(json=None, status=406) if single else route.fulfill(json=[])
    route.fulfill(status=404, body="")
CAL_STUB="""
window.__calCalls = (window.Cal && window.Cal.q || []).map(a => Array.from(a));
window.Cal = function(){ window.__calCalls.push(Array.from(arguments)); };
window.__fireBooked = function(){ for (const c of window.__calCalls) if (c[0]==='on' && c[1].action==='bookingSuccessful') c[1].callback({}); };
"""
def login(pg,email):
    pg.goto(B+"/login/"); pg.wait_for_timeout(500); pg.fill("#email",email); pg.fill("#password","pw-1234567890"); pg.click("main form button"); pg.wait_for_timeout(1500)
with sync_playwright() as pw:
    b=pw.chromium.launch(); errs=[]
    ctx=b.new_context(viewport={"width":390,"height":844}); pg=ctx.new_page(); pg.on("pageerror",lambda e: errs.append(str(e)))
    ctx.route("http://127.0.0.1:54321/**", handle)
    ctx.route("https://app.cal.com/embed/embed.js", lambda r: r.fulfill(body=CAL_STUB, headers={"content-type":"application/javascript"}))
    login(pg,"alex@example.com")
    pg.goto(B+f"/order/?id={OID}"); pg.wait_for_timeout(2000)
    btn=pg.locator("text=Schedule your consultation")
    print("1 schedule button:", btn.count(), "| cal link:", btn.get_attribute("data-cal-link"))
    cfg=json.loads(btn.get_attribute("data-cal-config")); print("2 prefill:", cfg)
    href=pg.locator("text=Open the scheduling page in a new tab").get_attribute("href"); print("3 fallback:", href)
    calls=pg.evaluate("window.__calCalls"); print("4 cal init + listener:", [c[0] for c in calls], "| origin:", calls[0][1])
    # booking happens → webhook saves it → page refreshes
    ORDER.update(consultation_at="2026-12-15T19:30:00Z", consultation_type="phone", status="consultation_scheduled")
    pg.evaluate("window.__fireBooked()"); pg.wait_for_timeout(5000)
    print("5 after booking:", pg.locator("#consult-h").locator("xpath=..").inner_text().replace("\n"," | "))
    pg.screenshot(path="/tmp/jm_s5_client.png", full_page=False)
    pg.goto(B+"/dashboard/"); pg.wait_for_timeout(1500); print("6 dashboard:", pg.locator("text=Consultation: ").inner_text())
    # James's view
    jc=b.new_context(viewport={"width":390,"height":844}); jp=jc.new_page(); jp.on("pageerror",lambda e: errs.append(str(e)))
    jc.route("http://127.0.0.1:54321/**", handle)
    login(jp,"james@example.com"); jp.goto(B+f"/order/?id={OID}"); jp.wait_for_timeout(2000)
    print("7 admin sees:", jp.locator("#consult-h").locator("xpath=..").inner_text().replace("\n"," | "), "| no schedule button:", jp.locator("text=Schedule your consultation").count()==0)
    print("page errors:", errs); b.close()

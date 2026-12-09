import json, base64, time, uuid, re, sys
from urllib.parse import urlparse, parse_qs, unquote
from playwright.sync_api import sync_playwright
B="http://localhost:8088/jumpymouse-resume"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
UID="aaaaaaaa-0000-0000-0000-000000000001"; OID="a0000000-0000-0000-0000-00000000000a"
STATUS=sys.argv[1] if len(sys.argv)>1 else "awaiting_upload"
exp=int(time.time())+3600
jwt=b64({"alg":"HS256"})+"."+b64({"sub":UID,"exp":exp,"role":"authenticated"})+".s"
user={"id":UID,"email":"alex@example.com","aud":"authenticated","role":"authenticated","app_metadata":{},"user_metadata":{},"created_at":"x"}
DB={
 "profiles":[{"id":UID,"email":"alex@example.com","full_name":"Alex Rivera","phone":None,"is_admin":False,"is_veteran":True,"veteran_attested_at":None,"created_at":"x","updated_at":"x"}],
 "orders":[{"id":OID,"user_id":UID,"tier":"bundle","status":STATUS,"list_price_cents":12500,"discount_cents":1250,"amount_cents":11250,"veteran_discount_applied":True,"no_refund_ack_at":"2026-12-05T00:00:00Z","paid_at":"2026-12-05T00:00:00Z","linkedin_url":None,"linkedin_target_roles":None,"linkedin_industries":None,"linkedin_accomplishments":None,"created_at":"2026-12-05T12:00:00Z","updated_at":"x","consultation_at":None,"consultation_type":None,"consultation_booking_id":None,"payment_provider":"paypal","payment_order_id":None,"payment_capture_id":None}],
 "order_files":[], "service_backgrounds":[], "messages":[], "order_status_history":[],
}
STORAGE={}; LOG=[]
def filt(rows, qs):
    out=rows
    for k,v in qs.items():
        if k in ("select","order","limit","on_conflict","columns"): continue
        v=v[0]
        if v.startswith("eq."): out=[r for r in out if str(r.get(k))==v[3:]]
        elif v.startswith("neq."): out=[r for r in out if str(r.get(k))!=v[4:]]
        elif v=="is.null": out=[r for r in out if r.get(k) is None]
        elif v.startswith("in.("): vals=v[4:-1].split(","); out=[r for r in out if str(r.get(k)) in vals]
    return out
def handle(route):
    req=route.request; u=urlparse(req.url); path=u.path; qs=parse_qs(u.query); m=req.method
    if path.startswith("/auth/v1/token"): return route.fulfill(json={"access_token":jwt,"token_type":"bearer","expires_in":3600,"expires_at":exp,"refresh_token":"r","user":user})
    if path=="/auth/v1/user": return route.fulfill(json=user)
    if path.startswith("/rest/v1/"):
        t=path.split("/")[-1]; rows=DB[t]; single="vnd.pgrst.object" in (req.headers.get("accept") or "")
        if m=="GET":
            r=filt(rows,qs)
            if single: return route.fulfill(json=r[0]) if r else route.fulfill(status=406,json={"code":"PGRST116","message":"0 rows"})
            return route.fulfill(json=r)
        body=json.loads(req.post_data or "null")
        if m=="POST":
            items=body if isinstance(body,list) else [body]; out=[]
            for it in items:
                LOG.append((t,"insert",it))
                if t=="order_files":
                    if it["kind"] not in ("resume","supporting") or STATUS not in ("awaiting_upload","consultation_scheduled","in_progress"):
                        return route.fulfill(status=403,json={"code":"42501","message":"new row violates row-level security policy"})
                    v=1+sum(1 for r in rows if r["order_id"]==it["order_id"] and r["kind"]==it["kind"])
                    it={**it,"id":str(uuid.uuid4()),"version":v,"created_at":"2026-12-09T15:00:00Z"}
                if t=="service_backgrounds":
                    DB[t]=[r for r in rows if r["user_id"]!=it["user_id"]]; rows=DB[t]
                rows.append(it); out.append(it)
            return route.fulfill(status=201,json=out)
        if m=="PATCH":
            r=filt(rows,qs)
            for x in r: x.update(body); LOG.append((t,"update",body))
            return route.fulfill(json=r if "return=representation" in (req.headers.get("prefer") or "") else [], status=200)
        if m=="DELETE":
            r=filt(rows,qs)
            if t=="order_files" and STATUS!="awaiting_upload": r=[]
            DB[t]=[x for x in rows if x not in r]; LOG.append((t,"delete",len(r)))
            return route.fulfill(json=r)
    if path.startswith("/storage/v1/object/sign/"):
        LOG.append(("storage","sign",path)); return route.fulfill(json={"signedURL":"/object/sign/client-files/x?token=t"})
    if path.startswith("/storage/v1/object/client-files/") and m=="POST":
        key=unquote(path.split("/client-files/",1)[1]); buf=req.post_data_buffer or b""; mt=re.search(rb'name=""[^\r\n]*\r\nContent-Type: ([^\r\n]+)', buf); STORAGE[key]=mt.group(1).decode() if mt else "NONE"; LOG.append(("storage","upload",key))
        return route.fulfill(json={"Key":"client-files/"+key,"Id":"x"})
    if path=="/storage/v1/object/client-files" and m=="DELETE":
        b=json.loads(req.post_data); [STORAGE.pop(k,None) for k in b["prefixes"]]; LOG.append(("storage","remove",b["prefixes"]))
        return route.fulfill(json=[])
    print("UNHANDLED", m, req.url); route.fulfill(status=404, body="")

with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":844})
    errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
    dialogs=[]; pg.on("dialog", lambda d: (dialogs.append(d.message), d.accept()))
    pg.route("http://127.0.0.1:54321/**", handle)
    pg.route("**/object/sign/**", lambda r: r.fulfill(body="PDFDATA", headers={"content-type":"application/pdf"}))
    pg.goto(B+"/login/"); pg.wait_for_timeout(600)
    pg.fill("#email","alex@example.com"); pg.fill("#password","pw-1234567890"); pg.click("button[type=submit]"); pg.wait_for_timeout(1800)
    print("1 dashboard:", pg.url.split("resume")[-1], "|", pg.locator("text=Needed from you").inner_text() if pg.locator("text=Needed from you").count() else "no missing line")
    pg.click(f"a[href*='{OID}']"); pg.wait_for_timeout(1500)
    print("2 order page h1:", pg.locator("h1").inner_text())
    pg.screenshot(path="/tmp/jm_s2_order_empty.png", full_page=True)
    # bad file
    pg.locator("#resume-h").locator("xpath=..").locator("input[type=file]").set_input_files({"name":"notes.txt","mimeType":"text/plain","buffer":b"hi"})
    pg.wait_for_timeout(800); print("3 bad file alert:", dialogs[-1] if dialogs else None)
    # big file
    pg.locator("#resume-h").locator("xpath=..").locator("input[type=file]").set_input_files({"name":"big.pdf","mimeType":"application/pdf","buffer":b"x"*(10*1024*1024+1)})
    pg.wait_for_timeout(800); print("4 big file alert:", dialogs[-1])
    # good resume, docx with empty mime (phone)
    pg.locator("#resume-h").locator("xpath=..").locator("input[type=file]").set_input_files({"name":"Alex Rivera – Résumé (2026).docx","mimeType":"","buffer":b"PK\x03\x04docx"})
    pg.wait_for_timeout(1200)
    up=[l for l in LOG if l[1]=="upload"][-1][2]; print("5 uploaded path:", up, "| content-type:", STORAGE[up])
    print("  file row:", [ (r["original_filename"], r["mime_type"], r["version"]) for r in DB["order_files"] ])
    # supporting x2
    pg.locator("#supporting-h").locator("xpath=..").locator("input[type=file]").set_input_files([
        {"name":"eval.pdf","mimeType":"application/pdf","buffer":b"%PDF-1"},{"name":"posting.pdf","mimeType":"application/pdf","buffer":b"%PDF-1"}])
    pg.wait_for_timeout(1500); print("6 supporting count:", len([r for r in DB["order_files"] if r["kind"]=="supporting"]))
    # linkedin bad then good
    pg.fill("#linkedin-profile-url","facebook.com/alex"); pg.click("text=Save LinkedIn details"); pg.wait_for_timeout(500)
    print("7 bad linkedin:", pg.locator("#linkedin-h").locator("xpath=..").locator("[role=alert]").inner_text())
    pg.fill("#linkedin-profile-url","linkedin.com/in/alex-rivera?utm_source=share"); pg.fill("#roles-you-re-targeting","Systems Administrator"); pg.click("text=Save LinkedIn details"); pg.wait_for_timeout(1200)
    print("8 saved linkedin:", DB["orders"][0]["linkedin_url"], "| field now:", pg.input_value("#linkedin-profile-url"))
    print("9 complete msg:", pg.locator("text=You're all set").count())
    # remove one supporting
    pg.locator("#supporting-h").locator("xpath=..").locator("text=Remove").first.click(); pg.wait_for_timeout(1200)
    print("10 after remove supporting:", len([r for r in DB["order_files"] if r["kind"]=="supporting"]), "| storage removed:", [l for l in LOG if l[1]=="remove"][-1][2][0].split("/")[-1])
    # download
    with pg.expect_request("**/object/sign/**") as rq:
        pg.locator("#resume-h").locator("xpath=..").locator("text=Download").first.click()
    print("11 download requested signed URL")
    pg.goto(B+f"/order/?id={OID}"); pg.wait_for_timeout(1500)
    pg.screenshot(path="/tmp/jm_s2_order_full.png", full_page=True)
    # profile
    pg.goto(B+"/profile/"); pg.wait_for_timeout(1500)
    pg.fill("#phone-for-your-consultation-call-","813-555-0100") if pg.locator("#phone-for-your-consultation-call-").count() else None
    pg.select_option("#branch","navy"); pg.fill("#rating-mos-afsc","IT1"); pg.fill("#years-of-service","12"); pg.select_option("#security-clearance","Secret"); pg.select_option("#willing-to-relocate-","yes")
    pg.click("text=Save service background"); pg.wait_for_timeout(1000)
    print("12 background saved:", {k:v for k,v in DB["service_backgrounds"][0].items() if v not in (None,)} if DB["service_backgrounds"] else None)
    pg.fill("#years-of-service","99"); pg.click("text=Save service background"); pg.wait_for_timeout(500)
    print("13 bad years:", pg.locator("form p[role=alert]").inner_text())
    pg.screenshot(path="/tmp/jm_s2_profile.png", full_page=True)
    pg.goto(B+"/dashboard/"); pg.wait_for_timeout(1500)
    print("14 dashboard missing line:", pg.locator("text=Needed from you").count(), "| bg card:", pg.locator("text=your service background is on file").count())
    pg.goto(B+"/order/?id=not-a-real-id"); pg.wait_for_timeout(1000); print("15 bad id:", pg.locator("h1").inner_text())
    pg.goto(B+"/order/?id=b0000000-0000-0000-0000-00000000000b"); pg.wait_for_timeout(1500); print("16 someone else's id:", pg.locator("h1").inner_text())
    print("page errors:", errs)
    b.close()

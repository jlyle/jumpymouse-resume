import json, base64, time, uuid, re
from urllib.parse import urlparse, parse_qs, unquote
from playwright.sync_api import sync_playwright
B="http://localhost:8088/jumpymouse-resume"
def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
A="aaaaaaaa-0000-0000-0000-000000000001"; J="99999999-0000-0000-0000-000000000009"; BL="bbbbbbbb-0000-0000-0000-000000000002"
OID="a0000000-0000-0000-0000-00000000000a"; OB="b0000000-0000-0000-0000-00000000000b"
exp=int(time.time())+3600
def tok(uid): return b64({"alg":"HS256"})+"."+b64({"sub":uid,"exp":exp,"role":"authenticated"})+".s"
USERS={"alex@example.com":A,"james@example.com":J}
def now(): return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
def order(id,uid,tier,price,disc,status,paid,created,li=None):
    return {"id":id,"user_id":uid,"tier":tier,"status":status,"list_price_cents":price,"discount_cents":disc,"amount_cents":price-disc,"veteran_discount_applied":disc>0,"no_refund_ack_at":created,"paid_at":paid,"linkedin_url":li,"linkedin_target_roles":None,"linkedin_industries":None,"linkedin_accomplishments":None,"created_at":created,"updated_at":created,"consultation_at":None,"consultation_type":None,"consultation_booking_id":None,"payment_provider":"paypal","payment_order_id":None,"payment_capture_id":None}
DB={
 "profiles":[
  {"id":A,"email":"alex@example.com","full_name":"Alex Rivera","phone":"813-555-0100","is_admin":False,"is_veteran":True,"veteran_attested_at":None,"created_at":"2026-11-20T00:00:00Z","updated_at":"x"},
  {"id":BL,"email":"blake@example.com","full_name":"Blake Chen","phone":None,"is_admin":False,"is_veteran":False,"veteran_attested_at":None,"created_at":"2026-11-25T00:00:00Z","updated_at":"x"},
  {"id":J,"email":"james@example.com","full_name":"James Lyle","phone":None,"is_admin":True,"is_veteran":True,"veteran_attested_at":None,"created_at":"2026-11-01T00:00:00Z","updated_at":"x"}],
 "orders":[order(OID,A,"bundle",12500,1250,"awaiting_upload","2026-12-05T12:00:00Z","2026-12-05T12:00:00Z"),
           order(OB,BL,"resume",9900,0,"in_progress","2026-11-28T12:00:00Z","2026-11-28T12:00:00Z")],
 "order_files":[{"id":"f-b","order_id":OB,"user_id":BL,"kind":"resume","storage_path":f"{BL}/{OB}/resume/x-blake.pdf","original_filename":"blake.pdf","mime_type":"application/pdf","size_bytes":40000,"version":1,"uploaded_by":BL,"created_at":"2026-11-28T13:00:00Z"}],
 "service_backgrounds":[{"user_id":A,"branch":"navy","rank_paygrade":"E-6","rating_mos_afsc":"IT1","years_of_service":12,"separation_date":"2027-03-31","clearance_level":"Secret","deployments_commands":None,"target_roles":"Linux admin","target_industries":None,"preferred_location":"Tampa","willing_to_relocate":True,"created_at":"x","updated_at":"x"}],
 "messages":[{"id":"m1","order_id":OID,"sender_id":A,"body":"Hi James — question about my eval bullets.","created_at":"2026-12-06T15:00:00Z","read_at":None}],
 "order_status_history":[{"id":1,"order_id":OID,"from_status":None,"to_status":"pending_payment","changed_by":None,"changed_at":"2026-12-05T12:00:00Z"},{"id":2,"order_id":OID,"from_status":"pending_payment","to_status":"awaiting_upload","changed_by":None,"changed_at":"2026-12-05T12:01:00Z"}],
}
def owned_order_ids(uid): return {o["id"] for o in DB["orders"] if o["user_id"]==uid}
def visible(t, uid):
    admin = any(p["id"]==uid and p["is_admin"] for p in DB["profiles"])
    rows=DB[t]
    if admin: return rows
    if t=="profiles": return [r for r in rows if r["id"]==uid]
    if t in ("orders","order_files","service_backgrounds"): return [r for r in rows if r["user_id"]==uid]
    if t in ("messages","order_status_history"): return [r for r in rows if r["order_id"] in owned_order_ids(uid)]
    return rows
def filt(rows, qs):
    out=rows
    for k,vs in qs.items():
        if k in ("select","order","limit","on_conflict","columns"): continue
        v=vs[0]
        if v.startswith("eq."): out=[r for r in out if str(r.get(k)).lower()==v[3:].lower() or (isinstance(r.get(k),bool) and str(r.get(k)).lower()==v[3:])]
        elif v.startswith("neq."): out=[r for r in out if str(r.get(k))!=v[4:]]
        elif v=="is.null": out=[r for r in out if r.get(k) is None]
        elif v.startswith("in.("): vals=v[4:-1].split(","); out=[r for r in out if str(r.get(k)) in vals]
    return out
def uid_of(req):
    a=req.headers.get("authorization","")
    try: return json.loads(base64.urlsafe_b64decode(a.split(".")[1]+"=="))["sub"]
    except Exception: return None
def gate(o, new):
    if new in ("consultation_scheduled","in_progress","ready_for_review","complete"):
        has_resume=any(f["order_id"]==o["id"] and f["kind"]=="resume" for f in DB["order_files"])
        needs_li=o["tier"] in ("linkedin","bundle")
        if not has_resume or (needs_li and not o["linkedin_url"]): return "Required inputs are missing (resume and/or LinkedIn URL)"
    return None
def handle(route):
    req=route.request; u=urlparse(req.url); path=u.path; qs=parse_qs(u.query); m=req.method; uid=uid_of(req)
    if path.startswith("/auth/v1/token"):
        email=json.loads(req.post_data)["email"]; i=USERS[email]
        return route.fulfill(json={"access_token":tok(i),"token_type":"bearer","expires_in":3600,"expires_at":exp,"refresh_token":"r","user":{"id":i,"email":email,"aud":"authenticated","role":"authenticated","app_metadata":{},"user_metadata":{},"created_at":"x"}})
    if path=="/auth/v1/user": return route.fulfill(json={"id":uid,"email":"x","aud":"authenticated","role":"authenticated","app_metadata":{},"user_metadata":{},"created_at":"x"})
    if path=="/auth/v1/logout": return route.fulfill(status=204,body="")
    if path.startswith("/rest/v1/"):
        t=path.split("/")[-1]; single="vnd.pgrst.object" in (req.headers.get("accept") or "")
        rows=filt(visible(t,uid),qs)
        if m=="GET":
            if single: return route.fulfill(json=rows[0]) if rows else route.fulfill(status=406,json={"code":"PGRST116","message":"0 rows"})
            return route.fulfill(json=rows)
        body=json.loads(req.post_data or "null")
        if m=="POST":
            items=body if isinstance(body,list) else [body]; out=[]
            for it in items:
                if t=="order_files":
                    v=1+sum(1 for r in DB[t] if r["order_id"]==it["order_id"] and r["kind"]==it["kind"])
                    it={**it,"id":str(uuid.uuid4()),"version":v,"created_at":now()}
                if t=="messages":
                    if it["sender_id"]!=uid: return route.fulfill(status=403,json={"code":"42501","message":"rls"})
                    it={**it,"id":str(uuid.uuid4()),"created_at":now(),"read_at":None}
                DB[t].append(it); out.append(it)
            return route.fulfill(status=201,json=out)
        if m=="PATCH":
            for x in rows:
                if t=="orders" and "status" in body and body["status"]!=x["status"]:
                    err=gate(x, body["status"])
                    if err: return route.fulfill(status=400,json={"code":"23514","message":err})
                    DB["order_status_history"].append({"id":len(DB["order_status_history"])+1,"order_id":x["id"],"from_status":x["status"],"to_status":body["status"],"changed_by":uid,"changed_at":now()})
                x.update(body)
                if t=="orders": x["updated_at"]=now()
            return route.fulfill(json=rows if "return=representation" in (req.headers.get("prefer") or "") else [])
        if m=="DELETE":
            DB[t]=[x for x in DB[t] if x not in rows]; return route.fulfill(json=rows)
    if path.startswith("/storage/v1/object/sign/"): return route.fulfill(json={"signedURL":"/object/sign/client-files/x?token=t"})
    if path.startswith("/storage/v1/object/client-files/") and m=="POST": return route.fulfill(json={"Key":"k","Id":"x"})
    if path=="/storage/v1/object/client-files" and m=="DELETE": return route.fulfill(json=[])
    print("UNHANDLED",m,req.url); route.fulfill(status=404,body="")

def login(pg, email):
    pg.goto(B+"/login/"); pg.wait_for_timeout(500)
    pg.fill("#email",email); pg.fill("#password","pw-1234567890"); pg.click("button[type=submit]"); pg.wait_for_timeout(1800)

with sync_playwright() as p:
    b=p.chromium.launch()
    errs=[]
    # ---------- James ----------
    jc=b.new_context(viewport={"width":390,"height":844}); jp=jc.new_page(); jp.on("pageerror",lambda e: errs.append(str(e)))
    jp.on("dialog", lambda d: d.accept()); jc.route("http://127.0.0.1:54321/**", handle)
    login(jp,"james@example.com")
    print("1 admin url:", jp.url.split("resume")[-1], "| stats:", jp.locator("text=Unread messages").locator("xpath=..").inner_text().replace("\n"," "))
    print("  cards:", jp.locator("main ul li").count(), "| Alex card:", jp.locator("li", has_text="Alex Rivera").first.inner_text().replace("\n"," | "))
    jp.screenshot(path="/tmp/jm_s3_admin_orders.png", full_page=True)
    jp.click("text=More filters"); jp.wait_for_timeout(200)
    jp.select_option("select >> nth=0","in_progress"); jp.wait_for_timeout(300); print("2 filter status=in_progress:", jp.locator("text=/\\d+ of \\d+ orders/").inner_text())
    jp.select_option("select >> nth=0",""); jp.fill("input[type=search]","rivera"); jp.wait_for_timeout(300); print("  search rivera:", jp.locator("text=/\\d+ of \\d+ orders/").inner_text())
    jp.fill("input[type=search]",""); jp.select_option("select >> nth=3","navy"); jp.wait_for_timeout(300); print("  branch navy:", jp.locator("text=/\\d+ of \\d+ orders/").inner_text())
    jp.select_option("select >> nth=3",""); jp.select_option("select >> nth=2","false"); jp.wait_for_timeout(300); print("  civilians:", jp.locator("text=/\\d+ of \\d+ orders/").inner_text())
    jp.click("role=tab[name='clients']"); jp.wait_for_timeout(300); print("3 clients tab:", jp.locator("main ul li").count(), "clients")
    jp.click("role=tab[name='revenue']"); jp.wait_for_timeout(300)
    print("4 revenue:", jp.locator("text=Total revenue").locator("xpath=..").inner_text().replace("\n"," "), "|", jp.locator("text=Veteran discounts given").locator("xpath=..").inner_text().replace("\n"," "))
    jp.screenshot(path="/tmp/jm_s3_admin_revenue.png", full_page=True)
    jp.click("role=tab[name='orders']"); jp.wait_for_timeout(300)
    jp.locator("li", has_text="Alex Rivera").first.locator("a").click(); jp.wait_for_timeout(2000)
    print("5 admin order page client panel:", jp.locator("text=Service background").count()>0, "| IT1 shown:", jp.locator("dd", has_text="IT1").count())
    print("  message from Alex visible:", jp.locator("text=question about my eval bullets").count(), "| marked read:", DB["messages"][0]["read_at"] is not None)
    jp.select_option("#status-select","in_progress"); jp.click("text=Update status"); jp.wait_for_timeout(1000)
    print("6 gate:", jp.locator("section", has_text="Order status").locator("[role=alert]").inner_text()[:80])
    DB["order_files"].append({"id":"f-a","order_id":OID,"user_id":A,"kind":"resume","storage_path":f"{A}/{OID}/resume/x-alex.pdf","original_filename":"alex.pdf","mime_type":"application/pdf","size_bytes":40000,"version":1,"uploaded_by":A,"created_at":now()})
    DB["orders"][0]["linkedin_url"]="https://www.linkedin.com/in/alex-rivera/"
    jp.reload(); jp.wait_for_timeout(2000)
    jp.select_option("#status-select","in_progress"); jp.click("text=Update status"); jp.wait_for_timeout(1500)
    print("7 status now:", DB["orders"][0]["status"], "| history entries:", jp.locator("#progress-h").locator("xpath=..").locator("li").count())
    jp.locator("#deliverables-h").locator("xpath=..").locator("input[type=file]").set_input_files({"name":"Alex_Rivera_Resume_v1.docx","mimeType":"","buffer":b"PK.."})
    jp.wait_for_timeout(1500); print("8 deliverable:", [(f["original_filename"],f["kind"],f["uploaded_by"]==J) for f in DB["order_files"] if f["kind"]=="deliverable"])
    jp.fill("textarea[id^=msg-]","Alex — first draft is up. Take a look and tell me what to change."); jp.click("text=Send message"); jp.wait_for_timeout(1200)
    jp.select_option("#status-select","ready_for_review"); jp.click("text=Update status"); jp.wait_for_timeout(1500)
    print("9 status:", DB["orders"][0]["status"], "| James msgs:", len([x for x in DB["messages"] if x["sender_id"]==J]))
    jp.screenshot(path="/tmp/jm_s3_admin_order.png", full_page=True)
    jp.goto(B+f"/admin/client/?id={A}"); jp.wait_for_timeout(1500); print("10 client space:", jp.locator("h1").inner_text(), "| orders:", jp.locator("a[href*='/order/']").count())
    # ---------- Alex ----------
    ac=b.new_context(viewport={"width":390,"height":844}); ap=ac.new_page(); ap.on("pageerror",lambda e: errs.append(str(e))); ac.route("http://127.0.0.1:54321/**", handle)
    login(ap,"alex@example.com")
    li=ap.locator("main li").first.inner_text().replace("\n"," | ")
    print("11 client dashboard:", li)
    ap.locator(f"a[href*='{OID}']").click(); ap.wait_for_timeout(2000)
    print("12 banner:", ap.locator("text=Your finished files are ready.").count(), "| deliverable listed:", ap.locator("text=Alex_Rivera_Resume_v1.docx").count(), "| remove btn on deliverable:", ap.locator("#deliverables-h").locator("xpath=..").locator("text=Remove").count())
    print("  admin tools hidden:", ap.locator("#status-select").count()==0, "| James msg shown:", ap.locator("text=first draft is up").count(), "| read:", [x["read_at"] is not None for x in DB["messages"] if x["sender_id"]==J])
    ap.fill("textarea[id^=msg-]","Looks great — can you add my Security+ cert?"); ap.click("text=Send message"); ap.wait_for_timeout(1200)
    print("13 client reply stored:", DB["messages"][-1]["sender_id"]==A)
    ap.screenshot(path="/tmp/jm_s3_client_order.png", full_page=True)
    ap.goto(B+f"/admin/client/?id={A}"); ap.wait_for_timeout(1500); print("14 client blocked from admin client page ->", ap.url.split("resume")[-1])
    print("page errors:", errs)
    b.close()

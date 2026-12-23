import base64, json, os
import requests
from dotenv import load_dotenv

load_dotenv()
URL = os.environ["BRIDGE_URL"]
MAC = os.environ.get("BRIDGE_MAC", "Bridge-Web")
SERVER_ID = os.environ["BRIDGE_SERVER_ID"]
FORUM_ID = os.environ["RBI_FORUM_ID"]
HEADERS = {"Content-Type": "application/json"}
HERE = os.path.dirname(os.path.abspath(__file__))


def post(endpoint, payload):
    r = requests.post(URL + endpoint, data=json.dumps(payload), headers=HEADERS, timeout=60)
    return json.loads(r.text)


def login():
    resp = post("loginForDevice", {
        "MACAddress": MAC,
        "UserName": os.environ["BRIDGE_USER"],
        "Password": base64.b64decode(os.environ["BRIDGE_PASSWORD_B64"]).decode("utf-8"),
        "ServerID": SERVER_ID,
    })
    try:
        return resp["ErrorMessage"]["SessionID"]
    except Exception:
        print("Login failed. ErrorCode:", resp.get("ErrorCode"))
        raise SystemExit(1)


def forum_settings(session):
    resp = post("getRequestedForumDetails", {
        "MACAddress": MAC, "ForumID": FORUM_ID,
        "SessionID": session, "ServerID": SERVER_ID})
    if resp.get("ErrorCode") != 1172:
        print("Unexpected response code:", resp.get("ErrorCode"))
        raise SystemExit(1)
    for item in resp["ErrorMessage"]["ForumDataArray"]:
        if FORUM_ID in item:
            return item[FORUM_ID]["NewForumJsonData"]
    print("Forum not found in the response.")
    raise SystemExit(1)


def find_keys(obj, wanted, path=""):
    hits = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            p = path + "/" + str(k)
            if k in wanted and isinstance(v, (str, int)):
                hits.append((p, v))
            hits += find_keys(v, wanted, p)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            hits += find_keys(v, wanted, path + "[" + str(i) + "]")
    return hits


data = forum_settings(login())
with open(os.path.join(HERE, "bridge_forum.json"), "w", encoding="utf-8") as f:
    json.dump(data, f, indent=1)

print("Top-level keys:", list(data.keys()))
for p, v in find_keys(data, {"TemplateID", "ForumID", "ForumName", "TemplateName"}):
    print(p, "=", v)
flows = data.get("AdminFlow", {})
print("Admin flows:", list(flows.keys()))
flow = flows.get("RBICirculars_CircularDigest")
if flow:
    print("FID:", flow.get("FID"))
    print(json.dumps(flow, indent=1)[:4000])
else:
    print("CircularDigest flow not found under AdminFlow.")
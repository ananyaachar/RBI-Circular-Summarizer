"""
Cosmitude Bridge Bidirectional Regulatory Agent for RBI Circular Intelligence
Milestone 1: Interactive In-Bridge "Ask RBI" Copilot

Workflow:
1. Banking officer sends an RBI question inside Bridge (chat message or UserFlow).
2. Agent receives the event through /syncUserData.
3. Agent forwards the query to the local Flask backend (/api/ask-rbi).
4. Existing Ask RBI engine generates a grounded, cited regulatory answer.
5. Agent formats the answer and sends it back privately as a whisper via /bridgeSendingToForum.
"""

import base64
import json
import os
import re
import sys
import time
import uuid
from datetime import datetime
import requests
from dotenv import load_dotenv
import db

HERE = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(HERE, ".env"))

URL = os.environ.get("BRIDGE_URL", "https://ca.cosmitude.com/").rstrip("/") + "/"
MAC = os.environ.get("BRIDGE_MAC", "Bridge-Web")
USER = os.environ.get("BRIDGE_USER")
PASS_B64 = os.environ.get("BRIDGE_PASSWORD_B64")
SERVER_ID = os.environ.get("BRIDGE_SERVER_ID")
FORUM_ID = os.environ.get("RBI_FORUM_ID")

FLOW_NAME = "RBICirculars_CircularDigest"
FID = "10edb5e2-4787-310e-2c7b-2dbcab75f194"
PREFIX = f"RBICirculars_CircularDigest_Main-{FID}_"
TEMPLATE_ID = "0c889618-88b1-57f6-dae6-972bbb23e637"

BACKEND_API = os.environ.get("BACKEND_API", "http://127.0.0.1:5001/api")
INTERNAL_API_TOKEN = os.environ.get("INTERNAL_API_TOKEN", "").strip()
STATUS_FILE = os.path.join(HERE, "bridge_agent_status.json")
HEADERS = {"Content-Type": "application/json"}


def b64(val: str) -> str:
    """Encode string value to base64 for Bridge form inputs."""
    return base64.b64encode(str(val or "").encode("utf-8")).decode("utf-8")


class BridgeRegulatoryAgent:
    def __init__(self):
        self.session_id = None
        self.running = False
        self.processed_ids = set()
        self.inquiries_handled = 0
        self.last_sync_time = None
        self.circuit_breaker_3112 = False

    def update_agent_status(self, extra: dict = None):
        """Persists live agent telemetry for monitoring in the frontend dashboard."""
        status_data = {
            "agent_name": "AskRBI_BridgeAgent",
            "status": "online" if self.running else "stopped",
            "pid": os.getpid(),
            "target_forum": FORUM_ID,
            "backend_connected": True,
            "last_sync": self.last_sync_time,
            "last_sync_formatted": datetime.now().strftime("%d %b %Y, %H:%M:%S"),
            "inquiries_handled": self.inquiries_handled,
            "circuit_breaker_3112": self.circuit_breaker_3112,
        }
        if extra:
            status_data.update(extra)
        try:
            if db.is_enabled():
                db.save_status("bridge_agent", status_data)
            else:
                with open(STATUS_FILE, "w", encoding="utf-8") as f:
                    json.dump(status_data, f, ensure_ascii=False, indent=2)
        except Exception as e:
            print(f"[Agent Status Error] {e}")

    def login(self) -> str:
        """Authenticates the device against Cosmitude Bridge."""
        if not USER or not PASS_B64 or not SERVER_ID:
            raise ValueError("Missing Bridge credentials in environment (.env)")

        payload = {
            "MACAddress": MAC,
            "UserName": USER,
            "Password": base64.b64decode(PASS_B64).decode("utf-8"),
            "ServerID": SERVER_ID,
        }
        resp = requests.post(URL + "loginForDevice", json=payload, headers=HEADERS, timeout=30)
        resp_data = resp.json()
        if resp_data.get("ErrorCode") == 1155:
            self.session_id = resp_data["ErrorMessage"]["SessionID"]
            print(f"[Bridge Agent Auth] Login successful. Session: {self.session_id[:8]}...")
            return self.session_id
        else:
            raise RuntimeError(f"Bridge login failed: ErrorCode {resp_data.get('ErrorCode')} - {resp_data.get('ErrorMessage')}")

    def sync_user_data(self) -> list[dict]:
        """
        Polls Bridge /syncUserData for incoming user interactions, flow submissions, and messages.
        """
        if not self.session_id:
            self.login()

        sync_payload = {
            "SessionID": self.session_id,
            "MACAddress": MAC,
            "ServerID": SERVER_ID,
            "ServerName": "Bridge",
        }

        try:
            r = requests.post(URL + "syncUserData", json=sync_payload, headers=HEADERS, timeout=30)
            if r.status_code != 200:
                print(f"[Bridge Agent] syncUserData HTTP {r.status_code}")
                return []

            data = r.json()
            err_code = data.get("ErrorCode")
            if err_code == 1052:  # 1052 = successful sync response
                self.last_sync_time = datetime.now().isoformat()
                err_msg = data.get("ErrorMessage", {})
                admin_items = err_msg.get("Admin", [])
                user_items = err_msg.get("User", [])
                return admin_items + user_items
            elif err_code in (2001, 2002, 3000):  # Session expired
                print(f"[Bridge Agent] Session expired (ErrorCode {err_code}). Re-authenticating...")
                self.login()
                return []
            else:
                print(f"[Bridge Agent] syncUserData status: ErrorCode {err_code}")
                return []
        except requests.exceptions.RequestException as e:
            print(f"[Bridge Agent Warning] Network issue syncing data: {e}")
            return []

    def query_ask_rbi(self, query_text: str) -> dict:
        """
        Calls the existing Flask Ask RBI RAG engine on port 5001.
        """
        try:
            req_headers = dict(HEADERS)
            if INTERNAL_API_TOKEN:
                req_headers["X-Internal-Token"] = INTERNAL_API_TOKEN
            resp = requests.post(
                f"{BACKEND_API}/ask-rbi",
                json={"query": query_text},
                headers=req_headers,
                timeout=45,
            )
            if resp.status_code == 200:
                return resp.json()
            else:
                return {
                    "query": query_text,
                    "answer": f"Unable to generate response from Ask RBI engine (HTTP {resp.status_code}).",
                    "citations": [],
                }
        except Exception as e:
            print(f"[Bridge Agent Error] Failed calling /api/ask-rbi: {e}")
            return {
                "query": query_text,
                "answer": f"Backend Ask RBI service is temporarily unreachable ({e}).",
                "citations": [],
            }

    def format_whisper_card(self, query: str, answer_data: dict) -> dict:
        """
        Constructs the Bridge flow input dictionary for the private response card.
        """
        answer_text = answer_data.get("answer", "")
        citations = answer_data.get("citations", [])

        # Build citation summary for requirements
        cit_lines = []
        source_links = []
        for i, c in enumerate(citations, 1):
            ref = c.get("ref") or f"Circular {c.get('id')}"
            quote = c.get("quote", "").strip()
            if quote:
                cit_lines.append(f"{i}. [{ref}] \"{quote[:180]}...\"")
            else:
                cit_lines.append(f"{i}. [{ref}] {c.get('what_changed', '')[:180]}")
            if c.get("link"):
                source_links.append(c.get("link"))

        requirements_block = "\n".join(cit_lines) if cit_lines else "No specific mandatory action citations found."
        links_block = " | ".join(source_links[:2]) if source_links else "https://www.rbi.org.in"

        return {
            f"{PREFIX}11": b64(f"Ask RBI Response: {query[:30]}..."),
            f"{PREFIX}12": b64(f"Regulatory Q&A: {query}"),
            f"{PREFIX}13": b64("AI Advisory Digest (Whisper)"),
            f"{PREFIX}14": b64(datetime.now().strftime("%d %b %Y, %H:%M")),
            f"{PREFIX}15": b64("Immediate Guidance"),
            f"{PREFIX}16": b64("Confidential / Requesting Officer Only"),
            f"{PREFIX}17": b64(answer_text[:2000]),  # Plain language synthesis
            f"{PREFIX}18": b64(f"Referenced {len(citations)} active RBI circular(s)"),
            f"{PREFIX}19": b64(requirements_block),   # Grounded verbatim citations
            f"{PREFIX}20": b64(links_block),
        }

    def send_whisper(self, recipient_id: str, query: str, answer_data: dict, reply_bridge_id: str = "") -> tuple[bool, str, int]:
        """
        Sends a private whisper card to the requesting officer via /bridgeSendingToForum.
        Parameters:
          - recipient_id: The user's mobile number or UUID.
          - reply_bridge_id: The ID of their original message.
        """
        if not self.session_id:
            self.login()

        form_data = self.format_whisper_card(query, answer_data)

        # Bridge Whisper Payload:
        # SentTo: targeted to recipient_id (NOT "0" which would be public broadcast)
        # ReplyBridgeID: linked directly to the user's inquiry
        # HiddenFlow: True creates a private whisper viewable only by the sender & bot
        post_payload = {
            "ForumID": FORUM_ID,
            "SessionID": self.session_id,
            "MACAddress": MAC,
            "Time": str(int(time.time() * 1000)),
            "ScheduledDateTime": "now",
            "ScheduledBoolean": 0,
            "FlowID": FLOW_NAME,
            "EnableChat": 1,
            "FlowType": "Custom",
            "BridgeForward": 0,
            "TemplateID": TEMPLATE_ID,
            "TextCount": 1,
            "ImageCount": 1,
            "InvoiceID": "",
            "DocumentCount": 0,
            "User": False,
            "VideoCount": 0,
            "ReplyBridgeID": str(reply_bridge_id or ""),
            "HiddenFlow": True,  # Private whisper flag
            "TempBridgeId": str(uuid.uuid4()),
            FLOW_NAME: form_data,
            "FID": FID,
            "ServerID": SERVER_ID,
            "SentTo": str(recipient_id),  # Targeted directly to requesting user
        }

        url = URL + "bridgeSendingToForum"
        try:
            resp = requests.post(url, data={"Data": json.dumps(post_payload)}, timeout=60)
            data = resp.json()
            err_code = data.get("ErrorCode")
            err_msg = data.get("ErrorMessage")

            if resp.status_code == 200 and err_code == 1024:
                post_id = str(err_msg)
                print(f"[Bridge Whisper Success] Delivered private answer to {recipient_id}! PostID: {post_id}")
                return True, post_id, 1024
            elif err_code == 3112:
                print(f"[Bridge Whisper Inactive] ErrorCode 3112: User account not active on server.")
                self.circuit_breaker_3112 = True
                return False, str(err_msg), 3112
            else:
                print(f"[Bridge Whisper Rejected] ErrorCode {err_code}: {err_msg}")
                return False, str(err_msg), int(err_code or 0)
        except Exception as e:
            print(f"[Bridge Whisper Error] Request failed: {e}")
            return False, str(e), 0

    def handle_incoming_message(self, bridge_data: dict) -> bool:
        """
        Parses an incoming Bridge event, checks for regulatory questions,
        queries Ask RBI, and delivers the private whisper.
        """
        msg_id = bridge_data.get("BridgeID") or str(uuid.uuid4())
        if msg_id in self.processed_ids:
            return False

        sender = bridge_data.get("MobileNumber") or bridge_data.get("UserName") or "User"
        flow_id = bridge_data.get("FlowID", "")
        
        # Extract user text from standard message fields or custom form inputs
        user_text = ""
        if "Message" in bridge_data:
            user_text = bridge_data["Message"]
        elif "Text" in bridge_data:
            user_text = bridge_data["Text"]
        elif flow_id in bridge_data and isinstance(bridge_data[flow_id], dict):
            # Form field payload
            user_text = " ".join(str(v) for v in bridge_data[flow_id].values())

        if not user_text:
            return False

        # Check if message is intended as an Ask RBI query
        is_query = False
        clean_query = user_text.strip()
        if clean_query.startswith(("!ask", "/ask", "ask:", "rbi:")):
            is_query = True
            clean_query = re.sub(r"^(!ask|/ask|ask:|rbi:)\s*", "", clean_query, flags=re.I).strip()
        elif "?" in clean_query or len(clean_query.split()) >= 3:
            # Automatic heuristic: question mark or relevant multi-word question
            is_query = True

        if not is_query or len(clean_query) < 3:
            return False

        print("\n" + "=" * 70)
        print(f"[Bridge Agent Event] Inbound Question Detected from {sender}:")
        print(f"  Query: \"{clean_query}\"")
        print(f"  BridgeID: {msg_id}")
        print("=" * 70)

        # Step 3: Forward to Flask Backend /api/ask-rbi
        print(f"[Bridge Agent] Forwarding to {BACKEND_API}/ask-rbi...")
        answer_data = self.query_ask_rbi(clean_query)
        print(f"[Bridge Agent] Answer received ({len(answer_data.get('answer', ''))} chars, {len(answer_data.get('citations', []))} citations)")

        # Step 4 & 5: Format & Send Whisper
        print(f"[Bridge Agent] Dispatching private whisper to {sender}...")
        success, res_val, code = self.send_whisper(
            recipient_id=sender,
            query=clean_query,
            answer_data=answer_data,
            reply_bridge_id=msg_id
        )

        self.processed_ids.add(msg_id)
        self.inquiries_handled += 1
        self.update_agent_status({
            "last_inquiry_from": sender,
            "last_inquiry_query": clean_query,
            "last_delivery_status": "delivered_1024" if success else f"pending_{code}"
        })

        return success

    def run_polling_loop(self, poll_interval: int = 5):
        """Continuous event listener loop."""
        self.running = True
        print("=" * 70)
        print("   RBI CIRCULAR INTELLIGENCE: BRIDGE BIDIRECTIONAL AGENT")
        print(f"   Target Forum   : #RBICirculars ({FORUM_ID})")
        print(f"   Backend API    : {BACKEND_API}")
        print(f"   Polling Every  : {poll_interval}s")
        print("=" * 70)

        self.login()
        self.update_agent_status()

        while self.running:
            try:
                events = self.sync_user_data()
                for item in events:
                    if isinstance(item, dict) and "Bridge" in item:
                        self.handle_incoming_message(item["Bridge"])
            except Exception as e:
                print(f"[Bridge Agent Loop Error] {e}")

            time.sleep(poll_interval)


def simulate_officer_question(question: str, sender_phone: str = "+919876543210"):
    """
    Simulates Milestone 1 end-to-end:
    Simulates a banking officer submitting a question, processes it through Ask RBI,
    and tests whisper generation.
    """
    print("\n" + "=" * 70)
    print("   SIMULATING BRIDGE AGENT MILESTONE 1 END-TO-END")
    print(f"   Officer Phone : {sender_phone}")
    print(f"   Question      : \"{question}\"")
    print("=" * 70)

    agent = BridgeRegulatoryAgent()

    # Step 1 & 2: Simulate message received
    simulated_bridge_event = {
        "BridgeID": f"sim-{uuid.uuid4()}",
        "MobileNumber": sender_phone,
        "FlowID": "AskRBI_Inquiry",
        "Message": f"!ask {question}",
        "Time": str(int(time.time() * 1000)),
    }

    print("\n[Step 1 & 2] Agent received event through syncUserData stream:")
    print(json.dumps(simulated_bridge_event, indent=2))

    # Step 3 & 4: Forward to Flask /api/ask-rbi and get grounded answer
    print(f"\n[Step 3] Forwarding question to Flask backend ({BACKEND_API}/ask-rbi)...")
    answer_data = agent.query_ask_rbi(question)
    print("\n[Step 4] Grounded Answer Generated by Ask RBI Engine:")
    print("-" * 70)
    print(answer_data.get("answer"))
    print("-" * 70)
    print(f"Citations Extracted ({len(answer_data.get('citations', []))}):")
    for i, c in enumerate(answer_data.get("citations", []), 1):
        print(f"  {i}. {c.get('ref')} - {c.get('title')}")
        if c.get("quote"):
            print(f"     Verbatim Quote: \"{c.get('quote')}\"")

    # Step 5: Format and send whisper
    print("\n[Step 5] Formatting private whisper card for requesting officer:")
    card_preview = agent.format_whisper_card(question, answer_data)
    print("  * Form Input _11 (Subject):", base64.b64decode(card_preview[f"{PREFIX}11"]).decode("utf-8"))
    print("  * Form Input _12 (Title):  ", base64.b64decode(card_preview[f"{PREFIX}12"]).decode("utf-8"))
    print("  * Form Input _16 (Target): ", base64.b64decode(card_preview[f"{PREFIX}16"]).decode("utf-8"))
    print("  * Form Input _19 (Quotes): ", base64.b64decode(card_preview[f"{PREFIX}19"]).decode("utf-8")[:120], "...")

    print("\nAttempting whisper delivery via /bridgeSendingToForum...")
    try:
        agent.login()
        success, res_val, code = agent.send_whisper(
            recipient_id=sender_phone,
            query=question,
            answer_data=answer_data,
            reply_bridge_id=simulated_bridge_event["BridgeID"]
        )
        agent.update_agent_status({
            "last_inquiry_from": sender_phone,
            "last_inquiry_query": question,
            "last_delivery_status": "delivered_1024" if success else f"pending_{code}",
            "simulation_mode": True
        })
        print(f"\nDelivery Result: Success={success} | ErrorCode={code} | Details={res_val}")
    except Exception as e:
        print(f"\nWhisper delivery test noted: {e}")

    print("\n" + "=" * 70)
    print("MILESTONE 1 SIMULATION COMPLETE.")
    print("=" * 70)


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--simulate":
        test_q = sys.argv[2] if len(sys.argv) > 2 else "What are the cyber resilience requirements for payment system operators?"
        simulate_officer_question(test_q)
    else:
        agent = BridgeRegulatoryAgent()
        agent.run_polling_loop(poll_interval=10)

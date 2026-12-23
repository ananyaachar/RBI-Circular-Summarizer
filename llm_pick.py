import os
from dotenv import load_dotenv
from google import genai

load_dotenv()
client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])

candidates = [
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.5-flash",
    "gemini-flash-latest",
    "gemma-4-26b-a4b-it",
]

for name in candidates:
    try:
        r = client.models.generate_content(
            model=name, contents="Reply with the single word: ready")
        print("OK  ", name, "->", (r.text or "").strip()[:30])
    except Exception as e:
        print("FAIL", name, "->", str(e)[:120].replace("\n", " "))
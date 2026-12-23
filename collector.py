import time
from datetime import date, datetime
import circular_core as core
import run_summaries as R

INTERVAL_MIN = 45      # how often to check the feed
DAILY_LIMIT = 40       # most summaries to create per day; lower it if you hit rate limits

today = date.today()
used_today = 0


def log(msg):
    print(datetime.now().strftime("%Y-%m-%d %H:%M"), msg, flush=True)


while True:
    if date.today() != today:
        today, used_today = date.today(), 0
    try:
        new = core.refresh()
        log(f"feed checked: {len(new)} new item(s)")
        room = DAILY_LIMIT - used_today
        if room > 0:
            made = R.main(limit=room) or 0
            used_today += made
        else:
            log("daily limit reached, will summarize tomorrow")
    except Exception as e:
        log(f"error: {str(e)[:150]}")
    time.sleep(INTERVAL_MIN * 60)
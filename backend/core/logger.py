import json
import logging
from datetime import datetime, timezone
from .database import ActivityLog


def activity(db, run, label, skill="", latency_ms=0):
    fields = dict(
        user_id=run.user_id,
        run_id=run.id,
        label=label,
        skill=skill,
        latency_ms=latency_ms,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )
    db.add(ActivityLog(**fields))
    logging.getLogger("uvicorn.error").info(json.dumps(fields))

"""One non-renewing TruthScan budget. Never store keys, user IDs or media."""
import logging
import os
from .db.session import database

NOTE = "TrustLayer results only. Online review is unavailable."
logger = logging.getLogger("uvicorn.error")


def limit():
    # The account had 25 attempts originally. Treat 18 as already used.
    try:
        return max(0, min(25, int(os.getenv("TL_TRUTHSCAN_ATTEMPT_CAP", "7"))))
    except ValueError:
        return 0


def _run(statement):
    try:
        from sqlalchemy import text
        with database().begin() as conn:
            return conn.execute(text(statement), {"cap":limit()}).scalar_one_or_none() == 1
    except Exception:
        logger.warning("Online review disabled: shared budget unavailable.")
        return False


condition = "singleton=1 AND stopped=0 AND attempts < :cap"


def available():
    return limit() > 0 and _run("SELECT singleton FROM trustscan_budget WHERE " + condition)


def reserve():
    # Conditional UPDATE is the concurrency boundary. Commit before upload.
    return limit() > 0 and _run(
        "UPDATE trustscan_budget SET attempts=attempts+1 WHERE " + condition + " RETURNING singleton")


def stop():
    return _run("UPDATE trustscan_budget SET stopped=1 WHERE singleton=1 RETURNING singleton")

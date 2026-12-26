"""Owner-operated, public-chat-only install capabilities and hard reservations.

One shared durable database per provider account. Precharge the full
bounded request even on network loss. No text, attestation or raw bearer
is written to this database.
"""
from contextlib import contextmanager
import hashlib
import secrets
import sqlite3
import time


class Refused(Exception):
    def __init__(self, status=403):
        self.status = status


def digest(value):
    return hashlib.sha256(value.encode("ascii")).hexdigest()


class Ledger:
    def __init__(self, path, now=time.time):
        self.path, self.now = path, now
        with self.transaction() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS nonces (id TEXT PRIMARY KEY, expires INTEGER);
                CREATE TABLE IF NOT EXISTS devices (
                    id TEXT PRIMARY KEY, refresh TEXT UNIQUE, expiry INTEGER,
                    access TEXT UNIQUE, deadline INTEGER, disabled INTEGER DEFAULT 0);
                CREATE TABLE IF NOT EXISTS limits_v1 (
                    subject TEXT, period INTEGER, requests INTEGER, tokens INTEGER,
                    PRIMARY KEY(subject,period));
                CREATE TABLE IF NOT EXISTS running (
                    id TEXT PRIMARY KEY, owner TEXT UNIQUE, expires INTEGER);
            """)

    @contextmanager
    def transaction(self):
        db = sqlite3.connect(self.path, timeout=1)
        try:
            with db:
                db.execute("BEGIN IMMEDIATE")
                yield db
        finally:
            db.close()

    def charge(self, db, key, period, max_calls, amount=0, max_tokens=0):
        db.execute("INSERT OR IGNORE INTO limits_v1 VALUES (?,?,0,0)", (key, period))
        used = db.execute("""UPDATE limits_v1 SET requests=requests+1,tokens=tokens+?
            WHERE subject=? AND period=? AND requests<? AND tokens+?<=?""",
            (amount, key, period, max_calls, amount, max_tokens))
        if not used.rowcount:
            raise Refused(429)

    def challenge(self):
        now = int(self.now())
        token = secrets.token_urlsafe(32)
        with self.transaction() as db:
            db.execute("DELETE FROM nonces WHERE expires<=?", (now,))
            db.execute("DELETE FROM limits_v1 WHERE period<?", (now-172800,))
            db.execute("DELETE FROM devices WHERE expiry<=?", (now,))
            self.charge(db, "challenge", now//60*60, 8)
            self.charge(db, "enroll", now//86400*86400, 100)
            db.execute("INSERT INTO nonces VALUES (?,?)", (digest(token), now+60))
        return token

    def consume(self, token):
        with self.transaction() as db:
            if not db.execute("DELETE FROM nonces WHERE id=? AND expires>?",
                              (digest(token), int(self.now()))).rowcount:
                raise Refused(401)

    def preflight(self, refresh):
        # Invalid credentials cannot trigger account probes. Re-check
        # identity after the network wait at the atomic rotation boundary.
        now = int(self.now())
        with self.transaction() as db:
            item = db.execute("""SELECT id FROM devices WHERE refresh=?
                AND expiry>? AND disabled=0""", (digest(refresh), now)).fetchone()
            if not item:
                raise Refused(401)
            self.charge(db, "refresh-"+item[0], now//60*60, 6)
            self.charge(db, "preflight", now//60*60, 32)

    def issue(self, refresh=None):
        now = int(self.now())
        new, access = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
        with self.transaction() as db:
            device = secrets.token_hex(24)
            if refresh:
                item = db.execute("""SELECT id FROM devices WHERE refresh=? AND
                    expiry>? AND disabled=0""", (digest(refresh), now)).fetchone()
                if not item:
                    raise Refused(401)
                device = item[0]
            else:
                db.execute("INSERT INTO devices(id) VALUES (?)", (device,))
            db.execute("""UPDATE devices SET refresh=?,expiry=?,access=?,deadline=?
                          WHERE id=?""", (digest(new), now+14*86400, digest(access), now+75, device))
        return {"refresh": new, "access": access, "scope": "public.chat",
                "route": "openrouter/free", "free": True, "ttl": 75}

    def revoke(self, refresh):
        with self.transaction() as db:
            if not db.execute("""UPDATE devices SET disabled=1,access=NULL,refresh=NULL
                              WHERE refresh=?""", (digest(refresh),)).rowcount:
                raise Refused(401)

    def reserve(self, access, tokens):
        now = int(self.now())
        job = secrets.token_hex(24)
        with self.transaction() as db:
            row = db.execute("""SELECT id FROM devices WHERE access=? AND deadline>?
                AND expiry>? AND disabled=0""", (digest(access), now, now)).fetchone()
            if not row:
                raise Refused(401)
            device = row[0]
            db.execute("DELETE FROM running WHERE expires<=?", (now,))
            if (db.execute("SELECT count(*) FROM running").fetchone()[0] >= 2 or
                    db.execute("SELECT 1 FROM running WHERE owner=?", (device,)).fetchone()):
                raise Refused(429)
            if not 0 < tokens <= 4096:
                raise Refused(413)
            day = now//86400*86400
            self.charge(db, "minute", now//60*60, 10)
            self.charge(db, "all", day, 40, tokens, 64000)
            self.charge(db, device, day, 10, tokens, 20000)
            db.execute("UPDATE devices SET access=NULL WHERE id=?", (device,))
            db.execute("INSERT INTO running VALUES (?,?,?)", (job, device, now+30))
        return job

    def active(self, job):
        with self.transaction() as db:
            return bool(db.execute("""SELECT 1 FROM running r JOIN devices d ON d.id=r.owner
                WHERE r.id=? AND d.disabled=0 AND r.expires>?""", (job, int(self.now()))).fetchone())

    def release(self, job):
        with self.transaction() as db:
            db.execute("DELETE FROM running WHERE id=?", (job,))

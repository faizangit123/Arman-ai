import re
from datetime import datetime
from sqlalchemy import select, or_
from .database import Preferences,Memory


async def preferences(db,uid):
    row=await db.get(Preferences,uid)
    return row or Preferences(user_id=uid,autonomy=3,trust_rules={},memory_enabled=True,do_not_disturb=False)


def quiet(p):
    if p.do_not_disturb: return True
    if p.quiet_start is None or p.quiet_end is None or p.quiet_start==p.quiet_end: return False
    hour=datetime.now().hour
    if p.quiet_start < p.quiet_end: return p.quiet_start<=hour<p.quiet_end
    return hour>=p.quiet_start or hour<p.quiet_end


async def recall(db,uid,text):
    words=list(dict.fromkeys(w for w in re.findall(r"[^\W_]+",text.casefold()) if len(w)>2))[:16]
    if not words: return []
    query=select(Memory).where(Memory.user_id==uid,or_(*(Memory.title.icontains(w,autoescape=True) for w in words))).order_by(Memory.id.desc()).limit(4)
    return [dict(title=m.title,detail=m.detail) for m in await db.scalars(query)]


def permitted(p, name, args):
    rules=p.trust_rules or {}
    actions=rules.get("actions",[])
    action=getattr(args,"action",getattr(args,"channel",name))
    if actions and action not in actions:return False
    hours=rules.get("hours",[])
    if hours and datetime.now().hour not in hours:return False
    recipients=rules.get("recipients",[])
    target=getattr(args,"recipient","") or getattr(args,"recipient_name","")
    if getattr(args,"check_reply_after_hours",None):
        return False  # Review the specific mailbox monitoring request.
    if getattr(args,"cc",None) or getattr(args,"bcc",None):
        # Copies expand the audience of a trusted routine. Review the full envelope.
        return False
    if recipients and target and target.casefold() not in {r.casefold() for r in recipients}:return False
    return True

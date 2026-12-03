import re
from sqlalchemy import func, or_, select
from .database import Contact

EMAIL = re.compile(r"[^@\s,;?&<>:\x00-\x1f]+@[^@\s,;?&<>:\x00-\x1f]+")
PHONE = re.compile(r"\+[1-9][0-9]{6,14}")


def phone(value):
    return re.sub(r"[ ()-]", "", value)


async def resolve(ctx, recipient, kind):
    def valid(value):
        if kind == "email":
            return value if EMAIL.fullmatch(value) else None
        normalized = phone(value)
        return normalized if PHONE.fullmatch(normalized) else None

    direct = valid(recipient)
    if direct:
        return direct
    matches = list(
        await ctx.db.scalars(
            select(Contact)
            .where(
                Contact.user_id == ctx.user_id,
                or_(
                    func.lower(Contact.name) == recipient.lower(),
                    func.lower(Contact.relationship) == recipient.lower(),
                ),
            )
            .limit(2)
        )
    )
    if len(matches) > 1:
        raise ValueError(
            "Several contacts match. Specify the exact email address or international number."
        )
    if matches:
        destination = valid(
            (matches[0].email if kind == "email" else matches[0].phone) or ""
        )
        if destination:
            return destination
    raise ValueError(
        "Give a saved contact with a valid destination, an email address, or a phone number with country code."
    )

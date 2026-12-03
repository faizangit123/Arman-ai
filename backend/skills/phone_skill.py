import re
from typing import Literal
from xml.etree import ElementTree

import httpx
from pydantic import Field

from backend.core.config import settings
from backend.core.recipients import PHONE, phone, resolve
from backend.core.schemas import Input, Result
from .base import BaseSkill


class Outbound(Input):
    channel: Literal["sms", "whatsapp", "phone_call", "whatsapp_call"]
    recipient: str = Field(min_length=1, max_length=254)
    message: str = Field(min_length=1, max_length=1600)


def channels(uid):
    if (
        uid != settings.twilio_profile_id
        or not settings.twilio_auth_token
        or not re.fullmatch(r"AC[0-9a-fA-F]{32}", settings.twilio_account_sid)
    ):
        return []
    senders = {
        "sms": settings.twilio_sms_from,
        "phone_call": settings.twilio_voice_from,
        "whatsapp": settings.twilio_whatsapp_from,
        "whatsapp_call": settings.twilio_whatsapp_call_from,
    }
    return [
        channel for channel, sender in senders.items() if PHONE.fullmatch(phone(sender))
    ]


class Phone(BaseSkill):
    name = "phone_delivery"
    description = (
        "Send SMS or WhatsApp Business text, or place a phone or WhatsApp Business call that reads the supplied message aloud. "
        "Use the exact recipient specified by the user (saved name, relationship, or international phone number). "
        "If only a call is requested, ask what to say. Personal WhatsApp uses draft_action."
    )
    parameters_schema = Outbound
    external_write = True
    risk_level = "requires_approval"

    async def prepare(self, args, ctx):
        if args.channel not in channels(ctx.user_id):
            raise ValueError(
                "This channel needs a sender connection in Planner. For personal WhatsApp, request a WhatsApp draft."
            )
        number = await resolve(ctx, args.recipient, "phone")
        sender = phone(
            getattr(
                settings,
                {
                    "sms": "twilio_sms_from",
                    "phone_call": "twilio_voice_from",
                    "whatsapp": "twilio_whatsapp_from",
                    "whatsapp_call": "twilio_whatsapp_call_from",
                }[args.channel],
            )
        )
        return dict(
            args.model_dump(),
            destination=number,
            sender=sender,
            account_version=settings.twilio_account_sid + sender,
            subject=args.channel.replace("_", " ").upper() + " from " + sender,
            draft_body=args.message,
        )

    async def execute(self, args, ctx):
        prepared = await self.prepare(args, ctx)
        whatsapp = args.channel.startswith("whatsapp")
        calling = args.channel.endswith("_call")
        prefix = "whatsapp:" if whatsapp else ""
        params = {
            "To": prefix + prepared["destination"],
            "From": prefix + prepared["sender"],
        }
        if calling:
            root = ElementTree.Element("Response")
            ElementTree.SubElement(root, "Say").text = args.message
            params["Twiml"] = ElementTree.tostring(root, encoding="unicode")
        else:
            params["Body"] = args.message
        resource = "Calls" if calling else "Messages"
        sid = settings.twilio_account_sid
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                f"https://api.twilio.com/2010-04-01/Accounts/{sid}/{resource}.json",
                data=params,
                auth=(sid, settings.twilio_auth_token),
            )
        if response.is_error:
            if response.status_code == 400 and response.json().get("code") == 63016:
                raise ValueError(
                    "WhatsApp requires an approved template to start this conversation. Free-form delivery is unavailable."
                )
            raise ValueError(
                f"Twilio declined the request (HTTP {response.status_code}). Check the sender, destination permissions and account."
            )
        return Result(
            message=f"Twilio accepted the {args.channel.replace('_', ' ')} request for {prepared['destination']}.",
            data={"provider_id": response.json()["sid"]},
        )

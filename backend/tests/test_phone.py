from xml.etree import ElementTree
import httpx
import pytest
from conftest import submit
from test_secretary import approve, link
from backend.core import cloud
from backend.core.config import settings


@pytest.mark.parametrize(
    "channel,sender,resource",
    [
        ("sms", "twilio_sms_from", "Messages"),
        ("whatsapp", "twilio_whatsapp_from", "Messages"),
        ("phone_call", "twilio_voice_from", "Calls"),
        ("whatsapp_call", "twilio_whatsapp_call_from", "Calls"),
    ],
)
def test_any_recipient(client, monkeypatch, channel, sender, resource):
    monkeypatch.setattr(settings, "twilio_account_sid", "AC" + "0" * 32)
    monkeypatch.setattr(settings, "twilio_auth_token", "unit-test")
    monkeypatch.setattr(settings, sender, "+12025550100")
    monkeypatch.setattr(settings, "twilio_automatic", True)
    sent = []

    async def capture(self, url, *, data, auth):
        sent.append(data)
        assert url.endswith("/" + resource + ".json")
        return httpx.Response(201, json={"sid": "unit"})

    monkeypatch.setattr(httpx.AsyncClient, "post", capture)
    submit(
        client, "contacts", {"action": "save", "name": "Sam", "phone": "+12025550101"}
    )
    for recipient in ["Sam", "+1 (202) 555-0102"]:
        run, data = submit(
            client,
            "phone_delivery",
            dict(channel=channel, recipient=recipient, message="Hi <Sam> & friends"),
        )
        assert run["state"] == "COMPLETED" and not data["approvals"]
    prefix = "whatsapp:" if channel.startswith("whatsapp") else ""
    assert [m["To"] for m in sent] == [prefix + "+12025550101", prefix + "+12025550102"]
    if resource == "Calls":
        assert (
            ElementTree.fromstring(sent[0]["Twiml"]).findtext("Say")
            == "Hi <Sam> & friends"
        )


def test_email_named_recipient(client, monkeypatch):
    link(client, monkeypatch, "outlook")
    submit(
        client,
        "contacts",
        {"action": "save", "name": "Sam", "email": "sam@example.org"},
    )
    sent = []

    async def capture(token, method, url, **kwargs):
        sent.append(kwargs["json"]["message"]["toRecipients"])
        return {}

    monkeypatch.setattr(cloud, "request", capture)
    _, data = submit(
        client,
        "cloud_action",
        dict(
            provider="outlook",
            action="send_email",
            recipient="Sam",
            title="Hi",
            body="Hello",
        ),
    )
    assert "sam@example.org" in data["approvals"][0]["payload"]["destination"]
    assert approve(client, data).is_success
    assert sent == [[{"emailAddress": {"address": "sam@example.org"}}]]

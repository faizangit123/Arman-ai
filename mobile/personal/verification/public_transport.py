"""Restricted HTTPS transport for the isolated public research smoke test."""
import http.client
import ipaddress
import json
import re
import socket
import ssl
import sys
import time
from html import unescape
from urllib.parse import quote, urlsplit
from urllib.robotparser import RobotFileParser

AGENT = "ArmanPersonal"
PROVIDERS = {"mwmbl": "https://api.mwmbl.org/api/v2/search/?q=",
             "wiby": "https://wiby.me/json/?q="}


class PublicHTTPS(http.client.HTTPSConnection):
    def connect(self):
        # Resolve once, reject non-public answers, and verify TLS against the hostname.
        addresses = socket.getaddrinfo(self.host, 443, type=socket.SOCK_STREAM)
        if not addresses or not all(ipaddress.ip_address(x[4][0]).is_global for x in addresses):
            raise ValueError("Non-public address")
        address = next((entry for entry in addresses if entry[0] == socket.AF_INET), addresses[0])
        with socket.create_connection(address[4][:2], timeout=self.timeout) as sock:
            self.sock = self._context.wrap_socket(sock, server_hostname=self.host)


def get(url, content, limit, policy=False):
    parsed = urlsplit(url)
    if (parsed.scheme != "https" or parsed.hostname != parsed.netloc or
            not re.fullmatch(r"(?:[a-z0-9-]+\.)+[a-z]{2,63}", parsed.netloc) or
            parsed.netloc.endswith((".local", ".internal", ".localhost", ".home", ".lan"))):
        raise ValueError("Invalid origin")
    session = PublicHTTPS(parsed.netloc, timeout=8, context=ssl.create_default_context())
    try:
        path = quote(parsed.path or "/", safe="/%+.,_~-") + ("?" + parsed.query if parsed.query else "")
        session.request("GET", path, headers={"Accept": content,
                        "User-Agent": AGENT+"/1.25.1 (workstation public research verification)"})
        response = session.getresponse()
        if policy and response.status == 404:
            return ""
        if response.status != 200:
            raise ValueError("HTTP_"+str(response.status))
        if response.headers.get_content_type() not in content.split(","):
            raise ValueError("Content type")
        raw = response.read(limit)
        if len(raw) >= limit:
            raise ValueError("Oversize")
        return raw.decode(response.headers.get_content_charset() or "utf-8", errors="replace")
    finally:
        session.close()


def read(kind, value):
    if kind in PROVIDERS and re.fullmatch("[a-z ]{2,100}", value):
        mime = "application/json" + (",text/plain" if kind == "wiby" else "")
        return {"json": get(PROVIDERS[kind]+quote(value), mime, 512000)}
    parsed = urlsplit(value)
    if kind != "page" or len(value)>1600 or parsed.query or parsed.fragment or "@" in value or "\\" in value:
        raise ValueError("Invalid page")
    policy = get("https://"+parsed.netloc+"/robots.txt", "text/plain", 256000, True)
    rules = RobotFileParser()
    rules.parse(policy.splitlines())
    if not rules.can_fetch(AGENT, value) or rules.crawl_delay(AGENT) or rules.request_rate(AGENT):
        raise ValueError("POLICY")
    if re.search(r"(?im)^\s*disallow\s*:[^\n]*[*$]", policy):
        raise ValueError("POLICY")
    html = get(value, "text/html,application/xhtml+xml", 1600000)
    html = re.sub(r"(?is)<(script|style|nav|footer|form|aside|noscript|svg)\b[^>]*>.*?</\1\s*>", " ", html)
    result = {"lines": []}
    for tag, body in re.findall(r"(?is)<(p|li|dd|h1|title|tr)\b[^>]*>(.{1,5000}?)</\1\s*>", html):
        plain = " ".join(unescape(re.sub("<[^>]{0,500}>", " ", body)).split())
        if tag.lower() == "title":
            result["title"] = plain[:150]
        elif 30 <= len(plain) <= 5000:
            result["lines"].append(plain)
        if len(result["lines"]) == 55:
            break
    return result


if __name__ == "__main__":
    try:
        data = read(*json.load(sys.stdin))
        print(json.dumps(dict(data, checked=time.time_ns()//1000000)))
    except (ValueError, OSError, http.client.HTTPException) as error:
        code = str(error)
        print(json.dumps({"code":code if re.fullmatch(r"HTTP_\d{3}|POLICY", code) else "NETWORK"}))

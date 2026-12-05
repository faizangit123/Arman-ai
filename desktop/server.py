"""Packaged loopback host. An ephemeral port avoids attaching to another app."""
import os
import socket
import uvicorn
from fastapi.staticfiles import StaticFiles

if __name__ == "__main__":
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        os.environ["ARMAN_OAUTH_LOOPBACK_PORT"] = str(listener.getsockname()[1])
        os.environ["CORS_ORIGINS"] = f"http://127.0.0.1:{listener.getsockname()[1]}"
        from backend.main import app
        app.mount("/", StaticFiles(directory=os.environ["ARMAN_UI"], html=True), name="desktop")
        print(listener.getsockname()[1], flush=True)
        server = uvicorn.Server(uvicorn.Config(app, log_level="warning"))
        import asyncio
        asyncio.run(server.serve(sockets=[listener]))

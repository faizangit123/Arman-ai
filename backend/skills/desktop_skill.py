import asyncio
import platform
import shutil
import subprocess
from datetime import datetime
from pathlib import Path
from typing import Literal

import psutil
from pydantic import Field
from backend.core.config import settings
from backend.core.schemas import Input,Result
from .base import BaseSkill

APPS={"Windows":{"calculator":"calc.exe","editor":"notepad.exe"},
      "Darwin":{"calculator":"Calculator","editor":"TextEdit"},
      "Linux":{"calculator":"gnome-calculator","editor":"gedit"}}


class DesktopArgs(Input):
    action:Literal["time","battery","resources","open_app","find","read_text"]
    app:Literal["calculator","editor"]="calculator"
    query:str=Field("",max_length=180)


class Desktop(BaseSkill):
    name="desktop"
    description="Get laptop time, battery and resources, launch Calculator or a text editor, or find/read text in the configured desktop folder."
    parameters_schema=DesktopArgs
    risk_level="requires_approval"

    def requires_approval(self,args):return args.action in {"open_app","find","read_text"}

    async def prepare(self,args,ctx):
        return dict(args.model_dump(),subject="Desktop "+args.action,destination=args.query or args.app)

    async def execute(self,args,ctx):
        def run():
            if args.action=="time":return datetime.now().astimezone().strftime("%A, %d %B %Y · %H:%M %Z")
            if args.action=="battery":
                b=psutil.sensors_battery() if hasattr(psutil,"sensors_battery") else None
                return f"Battery {b.percent:.0f}% · {'plugged in' if b.power_plugged else 'on battery'}" if b else "Battery information is unavailable on this device."
            if args.action=="resources":
                return f"Memory in use: {psutil.virtual_memory().percent}%. CPU in use: {psutil.cpu_percent(interval=.05)}%."
            if args.action=="open_app":
                osname=platform.system()
                app=APPS.get(osname,{}).get(args.app)
                if not app:raise ValueError("Unsupported desktop platform.")
                command=["/usr/bin/open","-a",app] if osname=="Darwin" else [shutil.which(app)]
                if not command[0]:raise ValueError("The selected application is unavailable.")
                subprocess.Popen(command,stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
                return "Requested that the desktop launch "+args.app+"."
            if not settings.desktop_folder:raise ValueError("Set DESKTOP_FOLDER in backend/.env to select a folder.")
            root=Path(settings.desktop_folder).resolve(strict=True)
            if args.action=="find":
                from itertools import islice
                return "\n".join(str(p.relative_to(root)) for p in islice((p for p in root.rglob("*") if not p.is_symlink() and args.query.casefold() in p.name.casefold() and p.resolve().is_relative_to(root)),50)) or "No matches."
            path=(root/args.query).resolve()
            if not path.is_relative_to(root) or path.suffix.lower() not in {".txt",".csv",".md"} or not path.is_file():raise ValueError("Choose a text document within the selected folder.")
            with path.open(encoding="utf-8-sig") as f:return f.read(10000)
        return Result(message=await asyncio.to_thread(run))

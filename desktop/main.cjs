const { app, BrowserWindow, dialog, shell } = require("electron");
const { spawn } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const readline = require("node:readline");
const { setTimeout: delay } = require("node:timers/promises");

let child;
let window;
async function launch() {
  const root = path.join(process.resourcesPath, "runtime");
  const data = app.getPath("userData");
  fs.mkdirSync(data, { recursive: true });
  fs.copyFileSync(path.join(root, "backend", ".env.example"), path.join(data, ".env.example"));
  child = spawn(path.join(root, "python", "python.exe"), ["-m", "server"], {
    cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, ARMAN_DATA_DIR: data, ARMAN_DEFAULT_FILES: path.join(app.getPath("documents"), "Arman Files"),
           ARMAN_UI: path.join(process.resourcesPath, "ui"), PYTHONNOUSERSITE:"1" }
  });
  child.stderr.resume();
  const port = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error("Backend startup timed out.")), 60000);
    const finish = fn => value => { clearTimeout(timeout); fn(value); };
    child.once("error", finish(reject));
    child.once("exit", finish(() => reject(Error("The local backend stopped during startup."))));
    readline.createInterface({ input:child.stdout }).once("line", finish(resolve));
  });
  if (!/^\d{1,5}$/.test(port)) throw Error("Invalid local backend address.");
  const origin = "http://127.0.0.1:" + port;
  for (let attempt=0; attempt<120; attempt++) {
    const health = await fetch(origin+"/api/health",{signal:AbortSignal.timeout(1000)}).catch(()=>null);
    if (health?.ok) break;
    if (child.exitCode !== null || attempt === 119) throw Error("The local backend could not initialize.");
    await delay(250);
  }
  window = new BrowserWindow({ width:1280, height:850, webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false} });
  window.webContents.on("will-navigate", (event,url) => {
    if (new URL(url).origin !== origin) event.preventDefault();
  });
  window.webContents.setWindowOpenHandler(({url})=>{
    if (["https:", "mailto:"].includes(new URL(url).protocol)) void shell.openExternal(url);
    return {action:"deny"};
  });
  await window.loadURL(origin);
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance",()=>{window?.restore();window?.focus();});
  app.whenReady().then(launch).catch(e=>{dialog.showErrorBox("Arman startup",e.message);app.quit();});
  app.on("window-all-closed",()=>app.quit());
  app.on("before-quit",()=>child?.kill());
}

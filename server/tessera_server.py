#!/usr/bin/env python3
"""Tessera Office local server (Raspberry Pi / Linux).

Serves the app at http://127.0.0.1:PORT and adds a few local-only APIs:
  GET  /api/info              version, folders, whether updates can be applied
  GET  /api/check             asks GitHub (via git) for the newest version
  POST /api/update            downloads the newest version, refreshes menu entries, restarts itself
  GET  /api/fs/roots          handy places: Documents, Desktop, Downloads, USB drives
  GET  /api/fs/list?dir=      folder listing (no hidden files)
  GET  /api/fs/read?path=     file contents
  POST /api/fs/write?path=    save a file (add &overwrite=1 to replace)
  POST /api/associate         make Tessera the default app for Office files

Safety: listens on 127.0.0.1 only, rejects requests whose Host header is not this
server (stops DNS-rebinding), and every POST must carry the X-Tessera header, which
web pages on other sites cannot send. File access is limited to your home folder
(hidden folders excluded) and drives under /media and /mnt.
"""
import argparse
import json
import mimetypes
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

HOME = os.path.realpath(os.path.expanduser("~"))
DOCS = os.path.join(HOME, "Documents", "Tessera Office")
ROOTS = [HOME, "/media", "/mnt"]
MAX_READ = 400 * 1024 * 1024
MAX_WRITE = 400 * 1024 * 1024
UPDATE_LOCK = threading.Lock()

mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/markdown", ".md")
mimetypes.add_type("image/svg+xml", ".svg")

OFFICE_MIMES = {
    "tessera-docs.desktop": [
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "text/markdown",
    ],
    "tessera-sheets.desktop": [
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.oasis.opendocument.spreadsheet",
        "text/csv",
    ],
    "tessera-slides.desktop": [
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ],
}


def run(cmd, cwd=None, timeout=180):
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    return p.returncode, (p.stdout + p.stderr).strip()


class App:
    def __init__(self, root, port):
        self.root = os.path.realpath(root)
        self.port = port

    def version(self):
        try:
            with open(os.path.join(self.root, "version.json"), encoding="utf-8") as f:
                return json.load(f).get("version", "0")
        except Exception:
            return "0"

    def is_git(self):
        return shutil.which("git") is not None and os.path.isdir(os.path.join(self.root, ".git"))

    def branch(self):
        code, out = run(["git", "-C", self.root, "rev-parse", "--abbrev-ref", "HEAD"])
        return out if code == 0 and out and out != "HEAD" else "main"

    def remote(self):
        code, out = run(["git", "-C", self.root, "remote", "get-url", "origin"])
        return out if code == 0 else ""

    def fetch(self):
        """Fetch the newest commit of our branch; returns (ok, log)."""
        # Installs are shallow clones; keep them shallow. Never make a full (developer) clone shallow.
        code, out = run(["git", "-C", self.root, "rev-parse", "--is-shallow-repository"])
        depth = ["--depth", "1"] if code == 0 and out.strip() == "true" else []
        return run(["git", "-C", self.root, "fetch", *depth, "origin", self.branch()], timeout=240)

    def latest(self):
        """Returns (latest_version or None, error, upstream_commit_differs)."""
        ok, log = self.fetch()
        if ok != 0:
            return None, log, False
        c1, head = run(["git", "-C", self.root, "rev-parse", "HEAD"])
        c2, fh = run(["git", "-C", self.root, "rev-parse", "FETCH_HEAD"])
        differs = c1 == 0 and c2 == 0 and head.strip() != fh.strip()
        code, out = run(["git", "-C", self.root, "show", "FETCH_HEAD:version.json"])
        if code != 0:
            return (fh.strip()[:7] if differs else self.version()), "", differs
        try:
            return json.loads(out).get("version"), "", differs
        except Exception as e:
            return None, str(e), differs


UMASK = os.umask(0o022)
os.umask(UMASK)


def vtuple(v):
    out = []
    for part in str(v or "0").split("."):
        num = "".join(ch for ch in part if ch.isdigit())
        out.append(int(num) if num else 0)
    return tuple(out + [0] * (4 - len(out)))


def safe_path(p, must_exist=True):
    """Resolve p and make sure it stays inside an allowed root and is not hidden."""
    if not p:
        return None
    p = os.path.realpath(os.path.expanduser(p))
    for r in ROOTS:
        r = os.path.realpath(r)
        if p == r or p.startswith(r + os.sep):
            rel = os.path.relpath(p, r)
            if rel != "." and any(part.startswith(".") for part in rel.split(os.sep)):
                return None
            if must_exist and not os.path.exists(p):
                return None
            return p
    return None


class Handler(SimpleHTTPRequestHandler):
    server_version = "TesseraOffice"
    app: App = None

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=self.app.root, **kw)

    # ---------- helpers ----------
    def log_message(self, fmt, *args):
        if os.environ.get("TESSERA_DEBUG"):
            sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def host_ok(self):
        host = (self.headers.get("Host") or "").lower()
        p = self.app.port
        return host in {f"127.0.0.1:{p}", f"localhost:{p}", f"[::1]:{p}"}

    def origin_ok(self):
        o = self.headers.get("Origin")
        if not o:
            return True
        p = self.app.port
        return o in {f"http://127.0.0.1:{p}", f"http://localhost:{p}", f"http://[::1]:{p}"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def json(self, obj, code=200):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def query(self):
        return {k: v[0] for k, v in urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query).items()}

    def route(self):
        return urllib.parse.urlsplit(self.path).path

    # ---------- GET ----------
    def do_GET(self):
        if not self.host_ok():
            return self.send_error(403, "Wrong host")
        r = self.route()
        if not r.startswith("/api/"):
            return super().do_GET()
        try:
            if r == "/api/info":
                return self.json({
                    "app": "tessera-office", "local": True, "version": self.app.version(),
                    "port": self.app.port, "home": HOME, "docs": DOCS,
                    "canUpdate": self.app.is_git(), "remote": self.app.remote() if self.app.is_git() else "",
                })
            if r == "/api/check":
                if not self.app.is_git():
                    return self.json({"current": self.app.version(), "error": "This copy was not installed with git, so it cannot update itself."})
                latest, err, differs = self.app.latest()
                cur = self.app.version()
                newer = bool(latest) and (vtuple(latest) > vtuple(cur) or (differs and vtuple(latest) >= vtuple(cur)))
                if newer and latest == cur:
                    latest = cur + " (latest fixes)"
                return self.json({"current": cur, "latest": latest, "newer": newer, "error": err if not latest else ""})
            if r == "/api/fs/roots":
                places = []
                for name, path in [("Tessera Office", DOCS), ("Documents", os.path.join(HOME, "Documents")), ("Desktop", os.path.join(HOME, "Desktop")),
                                   ("Downloads", os.path.join(HOME, "Downloads")), ("Pictures", os.path.join(HOME, "Pictures")), ("Home", HOME)]:
                    if name == "Tessera Office":
                        os.makedirs(DOCS, exist_ok=True)
                    if os.path.isdir(path):
                        places.append({"name": name, "path": path})
                for base in ("/media", "/mnt"):
                    try:
                        for d in sorted(os.listdir(base)):
                            full = os.path.join(base, d)
                            if d.startswith(".") or not os.path.isdir(full):
                                continue
                            subs = [s for s in sorted(os.listdir(full)) if not s.startswith(".") and os.path.isdir(os.path.join(full, s))] if base == "/media" else []
                            if subs and base == "/media" and not os.path.ismount(full):
                                places += [{"name": s + " (drive)", "path": os.path.join(full, s)} for s in subs]
                            else:
                                places.append({"name": d + " (drive)", "path": full})
                    except OSError:
                        pass
                return self.json({"places": places, "docs": DOCS})
            if r == "/api/fs/list":
                q = self.query()
                d = safe_path(q.get("dir") or DOCS)
                if d is None and (q.get("dir") or DOCS) == DOCS:
                    os.makedirs(DOCS, exist_ok=True)
                    d = safe_path(DOCS)
                if d is None or not os.path.isdir(d):
                    return self.json({"error": "That folder is not available."}, 404)
                entries = []
                for name in os.listdir(d):
                    if name.startswith("."):
                        continue
                    full = os.path.join(d, name)
                    try:
                        st = os.stat(full)
                    except OSError:
                        continue
                    entries.append({"name": name, "dir": os.path.isdir(full), "size": st.st_size, "mtime": int(st.st_mtime * 1000)})
                entries.sort(key=lambda e: (not e["dir"], e["name"].lower()))
                parent = os.path.dirname(d)
                return self.json({"dir": d, "parent": parent if safe_path(parent) and parent != d else None, "entries": entries})
            if r == "/api/fs/read":
                p = safe_path(self.query().get("path"))
                if p is None or not os.path.isfile(p):
                    return self.json({"error": "File not found or not allowed."}, 404)
                size = os.path.getsize(p)
                if size > MAX_READ:
                    return self.json({"error": "That file is too large to open."}, 413)
                self.send_response(200)
                self.send_header("Content-Type", mimetypes.guess_type(p)[0] or "application/octet-stream")
                self.send_header("Content-Length", str(size))
                self.send_header("X-Filename", urllib.parse.quote(os.path.basename(p)))
                self.end_headers()
                with open(p, "rb") as f:
                    shutil.copyfileobj(f, self.wfile)
                return
            return self.json({"error": "Unknown request"}, 404)
        except Exception as e:  # never crash the server
            return self.json({"error": str(e)}, 500)

    # ---------- POST ----------
    def do_POST(self):
        if not self.host_ok() or not self.origin_ok() or self.headers.get("X-Tessera") != "1":
            return self.send_error(403, "Forbidden")
        r = self.route()
        try:
            if r == "/api/fs/write":
                q = self.query()
                target = q.get("path") or ""
                if target and not os.path.isabs(target):
                    target = os.path.join(DOCS, target)
                parent = safe_path(os.path.dirname(target), must_exist=False)
                if not target or parent is None:
                    return self.json({"error": "You can only save inside your home folder or a USB drive."}, 403)
                name = os.path.basename(target)
                if not name or name.startswith("."):
                    return self.json({"error": "Choose a file name that doesn't start with a dot."}, 400)
                os.makedirs(parent, exist_ok=True)
                full = os.path.join(parent, name)
                if os.path.exists(full) and q.get("overwrite") != "1":
                    return self.json({"exists": True, "path": full}, 409)
                length = int(self.headers.get("Content-Length") or 0)
                if length > MAX_WRITE:
                    return self.json({"error": "File is too large."}, 413)
                fd, tmp = tempfile.mkstemp(prefix=".tessera-", dir=parent)
                try:
                    with os.fdopen(fd, "wb") as f:
                        left = length
                        while left > 0:
                            chunk = self.rfile.read(min(1 << 20, left))
                            if not chunk:
                                break
                            f.write(chunk)
                            left -= len(chunk)
                    if left > 0:
                        raise IOError("The upload was cut short; nothing was saved.")
                    os.chmod(tmp, (os.stat(full).st_mode & 0o777) if os.path.exists(full) else (0o666 & ~UMASK))
                    os.replace(tmp, full)
                finally:
                    if os.path.exists(tmp):
                        os.unlink(tmp)
                return self.json({"ok": True, "path": full})
            if r == "/api/fs/mkdir":
                target = self.query().get("path") or ""
                parent = safe_path(os.path.dirname(target), must_exist=True)
                name = os.path.basename(target)
                if parent is None or not name or name.startswith("."):
                    return self.json({"error": "You can only make folders inside your home folder or a USB drive."}, 403)
                full = os.path.join(parent, name)
                os.makedirs(full, exist_ok=True)
                return self.json({"ok": True, "path": full})
            if r == "/api/update":
                if not self.app.is_git():
                    return self.json({"ok": False, "error": "This copy was not installed with git. Run the install command again to enable updates."}, 400)
                if not UPDATE_LOCK.acquire(blocking=False):
                    return self.json({"ok": False, "error": "An update is already running."}, 409)
                try:
                    before = self.app.version()
                    code, log = self.app.fetch()
                    if code != 0:
                        return self.json({"ok": False, "error": "Could not reach GitHub. Check the internet connection.", "log": log[-2000:]}, 502)
                    code2, log2 = run(["git", "-C", self.app.root, "reset", "--hard", "FETCH_HEAD"])
                    if code2 != 0:
                        return self.json({"ok": False, "error": "Update failed.", "log": (log + "\n" + log2)[-2000:]}, 500)
                    launchers = os.path.join(self.app.root, "pi", "launchers.sh")
                    if os.path.exists(launchers):
                        run(["bash", launchers, self.app.root, str(self.app.port)], timeout=60)
                    after = self.app.version()
                    self.json({"ok": True, "from": before, "to": after, "changed": before != after})
                    restart_soon()
                    return
                finally:
                    UPDATE_LOCK.release()
            if r == "/api/associate":
                if not shutil.which("xdg-mime"):
                    return self.json({"ok": False, "error": "xdg-mime is not installed."}, 400)
                done = []
                for desktop, mimes in OFFICE_MIMES.items():
                    for m in mimes:
                        code, _ = run(["xdg-mime", "default", desktop, m])
                        if code == 0:
                            done.append(m)
                return self.json({"ok": True, "types": done})
            return self.json({"error": "Unknown request"}, 404)
        except Exception as e:
            return self.json({"error": str(e)}, 500)


def restart_soon():
    def go():
        time.sleep(0.8)
        os.execv(sys.executable, [sys.executable] + sys.argv)
    threading.Thread(target=go, daemon=True).start()


def main():
    ap = argparse.ArgumentParser(description="Tessera Office local server")
    ap.add_argument("--port", type=int, default=int(os.environ.get("TESSERA_PORT", "47900")))
    ap.add_argument("--root", default=os.path.dirname(os.path.dirname(os.path.realpath(__file__))))
    args = ap.parse_args()
    Handler.app = App(args.root, args.port)
    httpd = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    httpd.daemon_threads = True
    print(f"Tessera Office {Handler.app.version()} running at http://127.0.0.1:{args.port}/", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()

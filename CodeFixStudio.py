"""Lanzador de escritorio para CodeFix Studio.

Inicia un servidor local ligero y abre la aplicación en una ventana
independiente de Microsoft Edge (modo app, sin barra de direcciones).
Se ejecuta sin consola mediante pythonw.exe desde el acceso directo
del escritorio.
"""
import json
import os
import socket
import subprocess
import sys
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser

APP_DIR = Path(__file__).resolve().parent
PORT = 18473
URL = f"http://127.0.0.1:{PORT}/index.html"
PROFILE_DIR = Path(os.environ.get("LOCALAPPDATA", str(APP_DIR))) / "CodeFixStudio" / "perfil-edge"

EDGE_CANDIDATES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
]


def find_edge():
    for path in EDGE_CANDIDATES:
        if os.path.isfile(path):
            return path
    return None


class QuietHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(APP_DIR), **kwargs)

    def log_message(self, format, *args):
        pass

    def do_POST(self):
        if self.path != "/api/run":
            self.send_error(404)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            data = json.loads(self.rfile.read(length).decode("utf-8"))
            code = str(data.get("code", ""))
            language = str(data.get("language", ""))
            if language != "python":
                self.send_error(400, "Unsupported language")
                return
            with tempfile.TemporaryDirectory(prefix="codefix_") as tmp:
                try:
                    proc = subprocess.run(
                        [sys.executable, "-I", "-c", code],
                        cwd=tmp,
                        capture_output=True,
                        text=True,
                        encoding="utf-8",
                        errors="replace",
                        timeout=8,
                    )
                    result = {
                        "stdout": proc.stdout,
                        "stderr": proc.stderr,
                        "returncode": proc.returncode,
                        "timedOut": False,
                    }
                except subprocess.TimeoutExpired as e:
                    result = {
                        "stdout": (e.stdout or b"").decode("utf-8", "replace") if isinstance(e.stdout, bytes) else (e.stdout or ""),
                        "stderr": (e.stderr or b"").decode("utf-8", "replace") if isinstance(e.stderr, bytes) else (e.stderr or ""),
                        "returncode": -1,
                        "timedOut": True,
                    }
        except Exception as e:
            result = {"stdout": "", "stderr": str(e), "returncode": -1, "timedOut": False}

        body = json.dumps(result).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def launch_window():
    edge = find_edge()
    if edge:
        PROFILE_DIR.mkdir(parents=True, exist_ok=True)
        cmd = [
            edge,
            f"--app={URL}",
            f"--user-data-dir={PROFILE_DIR}",
            "--window-size=1440,900",
            "--window-position=80,60",
            "--no-first-run",
            "--disable-features=Translate,TranslateUI",
        ]
        return subprocess.Popen(cmd)
    webbrowser.open(URL)
    return None


def main():
    # Comprobar si ya hay una instancia en ejecución
    test = socket.socket()
    try:
        test.bind(("127.0.0.1", PORT))
    except OSError:
        test.close()
        launch_window()
        return
    test.close()

    try:
        httpd = ThreadingHTTPServer(("127.0.0.1", PORT), QuietHandler)
    except OSError:
        launch_window()
        return

    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()

    proc = launch_window()
    try:
        if proc is not None:
            proc.wait()
        else:
            # Sin Edge: mantener el servidor vivo 10 minutos
            threading.Event().wait(600)
    finally:
        httpd.shutdown()
        httpd.server_close()


if __name__ == "__main__":
    main()

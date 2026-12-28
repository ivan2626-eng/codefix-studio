"""Lanzador de escritorio para CodeFix Studio.

Inicia un servidor local ligero y abre la aplicación en una ventana
independiente de Microsoft Edge (modo app, sin barra de direcciones).
Se ejecuta sin consola mediante pythonw.exe desde el acceso directo
del escritorio.

El servidor ofrece:
  /api/run             -> ejecuta código Python de forma aislada
  /api/generate-image  -> genera imágenes (Pollinations o arte local)
  /api/generate-video  -> genera videos animados (Pollinations o arte local)
  /api/ping            -> latido de la ventana abierta
  /generated/<archivo> -> sirve imágenes y videos generados
"""
import hashlib
import json
import math
import base64
import os
import random
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unicodedata
import uuid
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, urlparse
from urllib.request import Request, urlopen
import webbrowser

APP_DIR = Path(__file__).resolve().parent
PORT = 18473
URL = f"http://127.0.0.1:{PORT}/index.html"
PROFILE_DIR = Path(os.environ.get("LOCALAPPDATA", str(APP_DIR))) / "CodeFixStudio" / "perfil-edge"
GENERATED_DIR = Path(os.environ.get("LOCALAPPDATA", str(APP_DIR))) / "CodeFixStudio" / "generated"
GENERATED_DIR.mkdir(parents=True, exist_ok=True)
LAST_PING = [0.0]

EDGE_CANDIDATES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
]


def find_edge():
    for path in EDGE_CANDIDATES:
        if os.path.isfile(path):
            return path
    return None


def _normalize(text):
    return "".join(
        ch for ch in unicodedata.normalize("NFD", str(text).lower())
        if unicodedata.category(ch) != "Mn"
    )


def _safe_prompt_text(prompt):
    cleaned = "".join(ch for ch in prompt if ch.isprintable()).strip()
    return cleaned[:180] or "Imagen generada"


def _load_font(size):
    for path in (r"C:\Windows\Fonts\segoeui.ttf", r"C:\Windows\Fonts\arial.ttf"):
        if os.path.isfile(path):
            try:
                from PIL import ImageFont
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    from PIL import ImageFont
    return ImageFont.load_default()


def _wrap_text(draw, text, font, max_width):
    lines, line = [], ""
    for word in text.split():
        test = (line + " " + word).strip()
        if draw.textbbox((0, 0), test, font=font)[2] > max_width and line:
            lines.append(line)
            line = word
        else:
            line = test
    if line:
        lines.append(line)
    return lines


def _pick_palette(text):
    """Elige paleta y tipo de escena según las palabras de la descripción."""
    t = _normalize(text)
    if any(k in t for k in ("espacio", "galaxia", "planeta", "astronaut", "estrella", "luna", "universo", "cosmos")):
        return "espacio", [(9, 12, 32), (38, 24, 78), (110, 190, 255), (220, 170, 255)]
    if any(k in t for k in ("neon", "ciudad", "futurist", "ciberpunk", "noche", "rascaciel", "synthwave")):
        return "ciudad neon", [(10, 8, 28), (58, 18, 72), (255, 70, 180), (70, 230, 255)]
    if any(k in t for k in ("mar", "ocean", "agua", "playa", "ola", "barco", "atardecer", "sol")):
        return "paisaje marino", [(12, 38, 72), (22, 110, 140), (255, 196, 120), (120, 235, 245)]
    if any(k in t for k in ("bosque", "selva", "montan", "naturaleza", "arbol", "jardin", "pradera")):
        return "naturaleza", [(9, 32, 36), (24, 88, 78), (160, 230, 150), (255, 215, 130)]
    if any(k in t for k in ("fuego", "dragon", "lava", "desierto", "volcan", "rojo", "naranja")):
        return "fuego", [(35, 10, 20), (120, 34, 24), (255, 142, 48), (255, 220, 130)]
    return "aurora", [(10, 16, 38), (46, 32, 96), (120, 220, 255), (240, 130, 210)]


def _render_scene(prompt, w, h, t=0.0, show_caption=True):
    """Dibuja una ilustración procedural animada a partir del texto (sin conexión)."""
    from PIL import Image, ImageDraw

    kind, pal = _pick_palette(prompt)
    seed = int(hashlib.md5(prompt.encode("utf-8")).hexdigest()[:10], 16)
    rng = random.Random(seed)
    phase = t * 2 * math.pi

    # Fondo degradado
    grad = Image.new("RGB", (1, h))
    px = grad.load()
    for y in range(h):
        f = y / max(1, h - 1)
        px[0, y] = tuple(int(pal[0][c] + (pal[1][c] - pal[0][c]) * f) for c in range(3))
    img = grad.resize((w, h))
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay, "RGBA")

    # Halo luminoso pulsante
    cx = int(w * (0.5 + 0.08 * math.sin(phase)))
    cy = int(h * (0.42 + 0.04 * math.cos(phase)))
    radius = int(min(w, h) * (0.34 + 0.025 * math.sin(phase)))
    for k in range(6, 0, -1):
        r = radius * k / 6
        alpha = int(10 + 6 * (6 - k))
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(*pal[2], alpha))

    # Partículas / estrellas con movimiento suave
    count = 90 if kind == "espacio" else 45
    for _ in range(count):
        sx = rng.uniform(0, w)
        sy = rng.uniform(0, h * 0.75)
        sr = rng.uniform(0.7, 2.2)
        drift = (sx + t * rng.uniform(4, 18)) % w
        bright = 0.5 + 0.5 * math.sin(phase + sx)
        color = pal[3] if rng.random() > 0.45 else (255, 255, 255)
        draw.ellipse((drift - sr, sy - sr, drift + sr, sy + sr),
                     fill=(*color, int(70 + 150 * bright)))

    if kind == "espacio":
        pr = int(min(w, h) * 0.18)
        px0 = int(w * 0.68 + 12 * math.sin(phase))
        py0 = int(h * 0.36 + 5 * math.cos(phase))
        draw.ellipse((px0 - pr, py0 - pr, px0 + pr, py0 + pr), fill=(*pal[3], 210))
        draw.ellipse((px0 - pr * 0.78, py0 - pr * 0.85, px0 + pr * 0.55, py0 + pr * 0.6),
                     fill=(*pal[1], 120))
        draw.arc((px0 - pr * 1.7, py0 - pr * 0.45, px0 + pr * 1.7, py0 + pr * 0.45),
                 0, 360, fill=(*pal[2], 190), width=4)
    elif kind == "ciudad neon":
        shift = int(18 * math.sin(phase))
        x = -40 + shift
        rng2 = random.Random(seed + 7)
        while x < w + 40:
            bw = rng2.randint(26, 62)
            bh = rng2.randint(int(h * 0.16), int(h * 0.52))
            top = h - bh
            draw.rectangle((x, top, x + bw, h), fill=(12, 12, 28, 240))
            draw.line((x, top, x + bw, top), fill=(*pal[3], 140), width=2)
            for wy in range(top + 10, h - 8, 14):
                for wx in range(x + 6, x + bw - 6, 11):
                    if rng2.random() > 0.45:
                        c = pal[2] if rng2.random() > 0.5 else pal[3]
                        flick = 0.65 + 0.35 * math.sin(phase * 2 + wx + wy)
                        draw.rectangle((wx, wy, wx + 4, wy + 6), fill=(*c, int(180 * flick)))
            x += bw + rng2.randint(4, 12)
        for i in range(5):
            y = int(h * 0.78 + i * 14)
            draw.line((0, y, w, y), fill=(*pal[2], 40 - i * 6), width=1)
    elif kind == "paisaje marino":
        for layer in range(4):
            y0 = int(h * (0.55 + layer * 0.11))
            amp = 7 + layer * 3
            pts = [(x, y0 + amp * math.sin(x / 42 + phase + layer * 1.3)) for x in range(0, w + 8, 8)]
            pts += [(w, h), (0, h)]
            c = tuple(max(0, int(pal[1][j] * (0.65 - layer * 0.1) + pal[0][j] * (0.35 + layer * 0.1))) for j in range(3))
            draw.polygon(pts, fill=(*c, 215))
            for x in range(10, w, 48):
                yy = y0 + amp * math.sin(x / 42 + phase + layer * 1.3)
                draw.line((x, yy, x + 18, yy), fill=(*pal[3], 90), width=2)
        orb_y = int(h * 0.35 + 4 * math.sin(phase))
        draw.ellipse((cx - 34, orb_y - 34, cx + 34, orb_y + 34), fill=(*pal[2], 220))
    else:
        # Montañas / dunas en capas con parallax
        rng2 = random.Random(seed + 19)
        for layer in range(3):
            base = int(h * (0.62 + layer * 0.11))
            shift = int((layer + 1) * 10 * math.sin(phase * 0.5))
            pts = [(-40 + shift, h)]
            x = -40 + shift
            while x < w + 80:
                pts.append((x, base - rng2.randint(10, int(h * 0.18))))
                x += rng2.randint(38, 80)
            pts.append((w + 80, h))
            c = tuple(max(0, int(pal[1][j] * (0.7 - layer * 0.15))) for j in range(3))
            draw.polygon(pts, fill=(*c, 225))
        for i in range(10):
            x = (i * (w / 9) + 14 * math.sin(phase)) % w
            draw.line((cx - 55, cy - 55, cx + 55, cy + 55), fill=(*pal[3], 0), width=1)

    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
    if show_caption:
        cap = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        cd = ImageDraw.Draw(cap, "RGBA")
        font_small = _load_font(max(11, w // 52))
        font_big = _load_font(max(15, w // 34))
        box = (16, h - 96, w - 16, h - 16)
        cd.rounded_rectangle(box, radius=10, fill=(8, 10, 20, 155))
        cd.text((28, h - 88), f"CodeFix Studio  ·  {kind}", font=font_small, fill=(*pal[3], 235))
        lines = _wrap_text(cd, _safe_prompt_text(prompt), font_big, w - 60)[:2]
        for i, ln in enumerate(lines):
            cd.text((28, h - 66 + i * 24), ln, font=font_big, fill=(240, 244, 252, 255))
        img = Image.alpha_composite(img.convert("RGBA"), cap).convert("RGB")
    return img


def _fetch_ai_image(prompt, width, height, seed, timeout=25):
    encoded = quote(prompt)
    url = f"https://image.pollinations.ai/prompt/{encoded}?width={width}&height={height}&nologo=true&seed={seed}"
    try:
        req = Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urlopen(req, timeout=timeout) as r:
            data = r.read()
        if len(data) > 1500:
            from io import BytesIO
            from PIL import Image
            return Image.open(BytesIO(data)).convert("RGB")
    except Exception:
        pass
    return None


def _ken_burns(img, w, h, prog):
    """Aplica un zoom/paneo suave sobre una imagen de IA."""
    from PIL import Image
    iw, ih = img.size
    scale = max(w / iw, h / ih)
    zoom = 1.0 + 0.10 * prog
    crop_w = int(w / scale / zoom)
    crop_h = int(h / scale / zoom)
    crop_w = min(crop_w, iw)
    crop_h = min(crop_h, ih)
    x = int((iw - crop_w) * (0.35 + 0.3 * prog))
    y = int((ih - crop_h) * (0.35 + 0.3 * prog))
    return img.crop((x, y, x + crop_w, y + crop_h)).resize((w, h), Image.LANCZOS)


class QuietHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(APP_DIR), **kwargs)

    def log_message(self, format, *args):
        pass

    def send_json(self, result, status=200):
        body = json.dumps(result).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    MEDIA_EXTS = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".svg", ".mp4", ".webm", ".mov"}

    def _collect_python_media(self, tmp, stdout, stderr, before_names):
        """Recoge imágenes/videos creados por el código Python para mostrarlos en la vista previa."""
        candidates = []
        for folder in (Path(tmp), GENERATED_DIR):
            try:
                for p in folder.iterdir():
                    if not p.is_file():
                        continue
                    if folder == GENERATED_DIR and p.name in before_names:
                        continue
                    if p.suffix.lower() in self.MEDIA_EXTS and p.stat().st_size > 100:
                        candidates.append(p)
            except Exception:
                pass
        for text in (stdout, stderr):
            for m in re.finditer(r'(?:[A-Za-z]:[\\/]|[\\/])[^\s"\'<>]+?\.(?:png|jpe?g|gif|webp|bmp|svg|mp4|webm|mov)', text, re.I):
                p = Path(m.group(0))
                if p.is_file() and p.stat().st_size > 100:
                    candidates.append(p)
        media = []
        seen = set()
        for p in candidates:
            key = str(p.resolve())
            if key in seen:
                continue
            seen.add(key)
            ext = p.suffix.lower()
            dest = GENERATED_DIR / f"py_{int(time.time())}_{uuid.uuid4().hex[:6]}{ext}"
            try:
                if p.resolve() != dest.resolve():
                    shutil.copy2(p, dest)
                kind = "video" if ext in (".mp4", ".webm", ".mov") else "image"
                media.append({"kind": kind, "file": str(dest), "url": f"/generated/{dest.name}"})
                if len(media) >= 6:
                    break
            except Exception:
                pass
        return media

    def _generate_image(self, prompt):
        slug = "imagen_" + str(int(time.time()))
        out_path = GENERATED_DIR / f"{slug}_{uuid.uuid4().hex[:6]}.png"
        seed = int(time.time()) % 100000
        ai = _fetch_ai_image(prompt, 960, 720, seed)
        if ai is not None:
            ai.save(out_path, "PNG")
            return {"ok": True, "kind": "image", "file": str(out_path),
                    "url": f"/generated/{out_path.name}", "source": "pollinations"}
        img = _render_scene(prompt, 960, 720, t=0.25, show_caption=True)
        img.save(out_path, "PNG")
        return {"ok": True, "kind": "image", "file": str(out_path),
                "url": f"/generated/{out_path.name}", "source": "local"}

    def _encode_frames(self, frames_iter, out_path, w, h, fps=12):
        ffmpeg = shutil.which("ffmpeg")
        if not ffmpeg:
            return False, "No se encontró ffmpeg en el equipo (necesario para crear videos locales)."
        cmd = [
            ffmpeg, "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
            "-s", f"{w}x{h}", "-r", str(fps), "-i", "-",
            "-c:v", "libx264", "-preset", "ultrafast", "-crf", "24",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(out_path)
        ]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        try:
            for frame in frames_iter:
                proc.stdin.write(frame.tobytes())
            proc.stdin.close()
            err = proc.stderr.read().decode("utf-8", "replace")
            proc.wait(timeout=90)
        except Exception as e:
            try:
                proc.kill()
            except Exception:
                pass
            return False, str(e)
        if proc.returncode != 0 or not out_path.exists():
            return False, err[-400:]
        return True, ""

    def _generate_video(self, prompt):
        slug = "video_" + str(int(time.time()))
        out_path = GENERATED_DIR / f"{slug}_{uuid.uuid4().hex[:6]}.mp4"
        seed = int(time.time()) % 100000
        ai_frames = []
        for i in range(2):
            img = _fetch_ai_image(prompt, 768, 432, seed + i * 17, timeout=22)
            if img is not None:
                ai_frames.append(img)

        w, h, fps, total = 640, 360, 12, 60

        def make_frames():
            for i in range(total):
                prog = i / max(1, total - 1)
                if ai_frames:
                    seg = 0 if prog < 0.5 else 1
                    idx = min(seg, len(ai_frames) - 1)
                    local = (prog * 2) % 1.0
                    frame = _ken_burns(ai_frames[idx], w, h, local)
                else:
                    frame = _render_scene(prompt, w, h, t=prog, show_caption=False)
                # Añadir título discreto sobre el vídeo
                from PIL import Image, ImageDraw
                cap = Image.new("RGBA", (w, h), (0, 0, 0, 0))
                cd = ImageDraw.Draw(cap, "RGBA")
                font = _load_font(15)
                cd.rounded_rectangle((12, h - 44, w - 12, h - 10), radius=8, fill=(8, 10, 20, 145))
                cd.text((22, h - 37), _safe_prompt_text(prompt)[:72], font=font, fill=(238, 242, 250, 255))
                yield Image.alpha_composite(frame.convert("RGBA"), cap).convert("RGB")

        ok, err = self._encode_frames(make_frames(), out_path, w, h, fps)
        if ok:
            source = "pollinations+ffmpeg" if ai_frames else "local-ffmpeg"
            return {"ok": True, "kind": "video", "file": str(out_path),
                    "url": f"/generated/{out_path.name}", "source": source}
        return {"ok": False, "error": "No se pudo generar el video. " + err}

    def _serve_generated(self, path, head=False):
        name = os.path.basename(path)
        target = (GENERATED_DIR / name).resolve()
        if not (str(target).startswith(str(GENERATED_DIR.resolve())) and target.exists() and target.is_file()):
            self.send_error(404)
            return
        data = target.read_bytes()
        ctype = "application/octet-stream"
        low = name.lower()
        if low.endswith(".png"):
            ctype = "image/png"
        elif low.endswith(".jpg") or low.endswith(".jpeg"):
            ctype = "image/jpeg"
        elif low.endswith(".mp4"):
            ctype = "video/mp4"
        status = 200
        chunk = data
        extra_headers = []
        rng = self.headers.get("Range")
        if rng and rng.startswith("bytes="):
            try:
                start_s, _, end_s = rng[6:].partition("-")
                start = int(start_s) if start_s else 0
                end = min(int(end_s), len(data) - 1) if end_s else len(data) - 1
                if start >= len(data) or start > end:
                    self.send_error(416)
                    return
                chunk = data[start:end + 1]
                status = 206
                extra_headers.append(("Content-Range", f"bytes {start}-{end}/{len(data)}"))
            except ValueError:
                pass
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        for k, v in extra_headers:
            self.send_header(k, v)
        self.send_header("Content-Length", str(len(chunk)))
        self.end_headers()
        if not head:
            self.wfile.write(chunk)

    def do_HEAD(self):
        path = urlparse(self.path).path
        if path.startswith("/generated/"):
            self._serve_generated(path, head=True)
            return
        return super().do_HEAD()

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/ping":
            LAST_PING[0] = time.time()
            self.send_json({"ok": True})
            return
        if path.startswith("/generated/"):
            self._serve_generated(path)
            return
        return super().do_GET()

    def do_POST(self):
        path = urlparse(self.path).path
        if path == "/api/run":
            try:
                length = int(self.headers.get("Content-Length", "0"))
                data = json.loads(self.rfile.read(length).decode("utf-8"))
                code = str(data.get("code", ""))
                language = str(data.get("language", ""))
                if language != "python":
                    self.send_json({"stdout": "", "stderr": "Unsupported language", "returncode": -1, "timedOut": False}, status=400)
                    return
                before_names = {p.name for p in GENERATED_DIR.iterdir() if p.is_file()}
                env = os.environ.copy()
                env["CF_MEDIA_DIR"] = str(GENERATED_DIR)
                env["MPLBACKEND"] = "Agg"
                with tempfile.TemporaryDirectory(prefix="codefix_") as tmp:
                    try:
                        proc = subprocess.run(
                            [sys.executable, "-I", "-c", code],
                            cwd=tmp,
                            env=env,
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
                    result["media"] = self._collect_python_media(tmp, result["stdout"], result["stderr"], before_names)
            except Exception as e:
                result = {"stdout": "", "stderr": str(e), "returncode": -1, "timedOut": False, "media": []}
            self.send_json(result)
            return

        if path == "/api/save-image-data":
            try:
                length = int(self.headers.get("Content-Length", "0"))
                data = json.loads(self.rfile.read(length).decode("utf-8"))
                data_url = str(data.get("dataUrl", ""))
                name_hint = os.path.basename(str(data.get("nameHint", "imagen_3d.png"))).strip() or "imagen_3d.png"
                if not name_hint.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
                    name_hint += ".png"
                m = re.match(r"^data:image/(png|jpeg|webp);base64,(.+)$", data_url, re.DOTALL)
                if not m:
                    self.send_json({"ok": False, "error": "Formato de imagen no válido."}, status=400)
                    return
                raw = base64.b64decode(m.group(2))
                if len(raw) < 100:
                    self.send_json({"ok": False, "error": "La imagen generada está vacía."}, status=400)
                    return
                ext = "." + ("jpg" if m.group(1) == "jpeg" else m.group(1))
                out_path = GENERATED_DIR / f"img3d_{int(time.time())}_{uuid.uuid4().hex[:6]}{ext}"
                out_path.write_bytes(raw)
                self.send_json({"ok": True, "kind": "image", "file": str(out_path),
                                "url": f"/generated/{out_path.name}", "source": "threejs"})
            except Exception as e:
                self.send_json({"ok": False, "error": str(e)}, status=500)
            return

        if path == "/api/open-generated":
            try:
                length = int(self.headers.get("Content-Length", "0"))
                data = json.loads(self.rfile.read(length).decode("utf-8"))
                raw = str(data.get("file", "") or data.get("url", ""))
                name = os.path.basename(raw.replace("\\", "/").split("?")[0])
                target = (GENERATED_DIR / name).resolve()
                if not name or not str(target).startswith(str(GENERATED_DIR.resolve())) or not target.is_file():
                    self.send_json({"ok": False, "error": "Archivo no encontrado."}, status=404)
                    return
                if os.name == "nt":
                    os.startfile(str(target))  # abre con la aplicación predeterminada de Windows
                    self.send_json({"ok": True, "file": str(target)})
                else:
                    self.send_json({"ok": False, "error": "Apertura nativa solo disponible en Windows."}, status=400)
            except Exception as e:
                self.send_json({"ok": False, "error": str(e)}, status=500)
            return

        if path in ("/api/generate-image", "/api/generate-video"):
            try:
                length = int(self.headers.get("Content-Length", "0"))
                data = json.loads(self.rfile.read(length).decode("utf-8"))
                prompt = str(data.get("prompt", "")).strip()
                if not prompt:
                    self.send_json({"ok": False, "error": "Escribe una descripción."}, status=400)
                    return
                if path == "/api/generate-image":
                    self.send_json(self._generate_image(prompt))
                else:
                    self.send_json(self._generate_video(prompt))
            except Exception as e:
                self.send_json({"ok": False, "error": str(e)}, status=500)
            return

        self.send_error(404)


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

    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    LAST_PING[0] = time.time()
    proc = launch_window()
    try:
        if proc is None:
            # Sin Edge: mantener el servidor vivo 10 minutos
            threading.Event().wait(600)
        else:
            while True:
                alive = proc.poll() is None
                if not alive and (time.time() - LAST_PING[0]) > 20:
                    break  # Edge cerró la ventana y la página dejó de responder
                time.sleep(2)
    finally:
        httpd.shutdown()
        httpd.server_close()


if __name__ == "__main__":
    main()

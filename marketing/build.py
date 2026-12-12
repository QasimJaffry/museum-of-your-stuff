"""
Builds every marketing asset from the captures in raw/.
  python3 marketing/build.py            (needs Google Chrome and ffmpeg)
HTML is rendered by headless Chrome; video is cut and composed by ffmpeg.
Outputs: play/, video/, upwork/, linkedin/. Intermediate files go in build/.
"""

import json
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RAW, BUILD = ROOT / 'raw', ROOT / 'build'
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
FONTS = ROOT.parent / 'node_modules/@expo-google-fonts/hanken-grotesk'

# The phone's status bar ends at y 80 and its navigation bar starts at y 2270.
CROP_TOP, CROP_BOTTOM = 80, 2270

# The app's day palette (src/ui/tokens.ts). BRASS is the one accent: the red dot.
WALL, INK, INK_SOFT, PAPER, PAPER_INK, PAPER_SOFT, BRASS = (
    '#1F3BD1', '#F4F1EA', '#CDD3F7', '#F4F1EA', '#121212', '#4A4740', '#FF9A3D')
FINISH = {
    'gilt': 'linear-gradient(135deg,#E2C47E 0%,#A47A33 42%,#D9B66E 68%,#8A6327 100%)',
    'ebony': 'linear-gradient(135deg,#4A403B 0%,#151110 42%,#3A322E 68%,#0E0B0A 100%)',
    'walnut': 'linear-gradient(135deg,#A06A40 0%,#5A341C 42%,#8C5A33 68%,#43271A 100%)',
    'silver': 'linear-gradient(135deg,#F1EFEA 0%,#9E9B95 42%,#DAD7D0 68%,#7F7C77 100%)',
}

# Real labels, as the curators wrote them on the phone.
OBJECTS = {
    'duck': dict(photo='duck_8', title='Rubber duck', date='c. 2020s', curator='The Critic', finish='ebony',
                 credit='Gift of the Bathtub, 2026.1',
                 line='According to the Director, the piece supervises every bath, though it has never once helped.'),
    'spinner': dict(photo='spinner_11', title='Fidget Spinner', date='c. 2010s', curator='The Archaeologist',
                    finish='gilt', credit='Found on a Dark Textured Surface, 2026.8',
                    line='Scholars suggest it functioned as a primitive navigational tool for small-scale maritime expeditions.'),
    'flamingo': dict(photo='flamingo_4', title='Flamingo ornament', date='c. 1990s', curator='The Naturalist',
                     finish='walnut', credit='Gift of the Backyard Garden, 2026.6',
                     line='The object survived four winters and the dog next door.'),
    'sneakers': dict(photo='sneaker_2', title='Sneakers', date='c. 2010s', curator='The Critic', finish='ebony',
                     credit='Gift of the Hallway Closet, 2026.12',
                     line='As noted by the Director, these sneakers retired from running in 2019 but remain on the payroll.'),
    'phone': dict(photo='flipphone_6', title='Mobile phone', date='c. 2000s', curator='The Critic', finish='ebony',
                  credit='Gift of the Hallway Table, 2026.15',
                  line='The Director notes that the device still has two bars, yet nobody calls.'),
    'teapot': dict(photo='teapot_4', title='Teapot', date='c. 20th century', curator='The Critic', finish='ebony',
                   credit='Gift of the Forgotten Cabinet, 2026.3',
                   line='Nobody remembers its acquisition, and nobody will admit to it.'),
    'typewriter': dict(photo='typewriter_10', title='Typewriter', date='c. 1920s', curator='The Critic',
                       finish='ebony', credit='Gift of the Writing Desk, 2026.2',
                       line='It was acquired to write a novel, though the narrative remains pending.'),
    'gnome': dict(photo='gnome_6', title='Garden gnome', date='c. 20th century', curator='The Naturalist',
                  finish='walnut', credit='Gift of the Inherited House, 2026.5',
                  line='The original owners noted that these figures were present before they arrived.'),
}


def run(*args: str) -> None:
    subprocess.run(args, check=True)


def font_css() -> str:
    faces = [('400', 'normal', '400Regular/HankenGrotesk_400Regular.ttf'),
             ('500', 'normal', '500Medium/HankenGrotesk_500Medium.ttf'),
             ('400', 'italic', '400Regular_Italic/HankenGrotesk_400Regular_Italic.ttf'),
             ('600', 'normal', '600SemiBold/HankenGrotesk_600SemiBold.ttf')]
    return ''.join(
        f"@font-face{{font-family:Hanken;font-weight:{w};font-style:{s};src:url('file://{FONTS / p}')}}"
        for w, s, p in faces)


BASE_CSS = font_css() + f"""
*{{box-sizing:border-box;margin:0;padding:0}}
html,body{{width:100%;height:100%;overflow:hidden}}
body{{font-family:Hanken;color:{INK};-webkit-font-smoothing:antialiased}}
.wall{{position:absolute;inset:0;background:
  radial-gradient(ellipse 70% 45% at 50% 42%,rgba(255,214,160,.16),transparent 70%),
  repeating-linear-gradient(90deg,rgba(0,0,0,.07) 0 2px,transparent 2px 9px),{WALL}}}
.rail{{position:absolute;left:0;right:0;height:10px;background:{FINISH['gilt']};box-shadow:0 4px 6px rgba(0,0,0,.45)}}
.moulding{{position:absolute;box-shadow:0 26px 34px rgba(0,0,0,.5)}}
.mat{{position:absolute;background:#F2EEE3}}
.label{{position:absolute;background:{PAPER};color:{PAPER_INK};box-shadow:0 3px 6px rgba(0,0,0,.35);border-radius:2px}}
.label .t{{font-style:italic}}
.label .soft{{color:{PAPER_SOFT}}}
.label .q{{font-style:italic}}
"""


def page(body: str, w: int, h: int, extra_css: str = '') -> str:
    return (f'<!doctype html><html><head><meta charset="utf-8"><style>{BASE_CSS}{extra_css}'
            f'html,body{{width:{w}px;height:{h}px}}</style></head><body>{body}</body></html>')


def render(html: str, out: Path, w: int, h: int, transparent: bool = False) -> Path:
    out.parent.mkdir(parents=True, exist_ok=True)
    src = BUILD / 'html' / (out.stem + '.html')
    src.parent.mkdir(parents=True, exist_ok=True)
    src.write_text(html)
    args = [CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
            '--allow-file-access-from-files', f'--window-size={w},{h}', f'--screenshot={out}']
    if transparent:
        args.append('--default-background-color=00000000')
    subprocess.run([*args, src.as_uri()], check=True, capture_output=True)
    return out


def crop(name: str) -> Path:
    out = BUILD / 'crop' / f'{name}.png'
    out.parent.mkdir(parents=True, exist_ok=True)
    run('ffmpeg', '-loglevel', 'error', '-y', '-i', str(RAW / f'{name}.png'), '-vf',
        f'crop=1080:{CROP_BOTTOM - CROP_TOP}:0:{CROP_TOP}', str(out))
    return out


def hung(x: int, y: int, w: int, h: int, finish: str, img: str, moulding: int = 22, mat: int = 0,
         hook_y: int | None = None) -> str:
    """A framed picture hanging from a hook on two cords. Returns HTML."""
    cords = ''
    if hook_y is not None:
        cx = x + w / 2
        cords = (f'<svg style="position:absolute;left:0;top:0;overflow:visible" width="1" height="1">'
                 f'<line x1="{cx}" y1="{hook_y + 8}" x2="{x + 14}" y2="{y + 2}" stroke="rgba(30,10,8,.9)" stroke-width="2.4"/>'
                 f'<line x1="{cx}" y1="{hook_y + 8}" x2="{x + w - 14}" y2="{y + 2}" stroke="rgba(30,10,8,.9)" stroke-width="2.4"/></svg>'
                 f'<div style="position:absolute;left:{cx - 9}px;top:{hook_y}px;width:18px;height:16px;'
                 f'background:{FINISH["gilt"]};border-radius:2px"></div>')
    inner = w - 2 * moulding
    return (f'{cords}<div class="moulding" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;'
            f'background:{FINISH[finish]};padding:{moulding}px">'
            f'<div style="width:{inner}px;height:{h - 2 * moulding}px;background:#F2EEE3;padding:{mat}px">'
            f'<div style="width:100%;height:100%;background:url(\'{img}\') center/cover"></div></div></div>')


# ---------- Google Play ----------

PLAY_SHOTS = [
    ('wall_0', 'gilt', 'Your things,\nhung like art.'),
    ('duck_top', 'ebony', 'Every object gets\na museum label.'),
    ('new_label', 'gilt', 'Photograph it.\nThe curator does the rest.'),
    ('sneak_mid', 'ebony', 'Your story, in the\ncurator’s words.'),
    ('curators', 'walnut', 'Four curators.\nFour kinds of frame.'),
    ('catalogue', 'silver', 'Find anything\nin the collection.'),
    ('ticket', 'gilt', 'The museum\nremembers.'),
    ('report', 'gilt', 'Your year,\nin acquisitions.'),
]


def play_screenshot(raw: str, finish: str, caption: str, out: Path) -> None:
    shot = crop(raw)
    sw = 700
    sh = round(sw * (CROP_BOTTOM - CROP_TOP) / 1080)
    m = 30
    fw, fh = sw + 2 * m, sh + 2 * m
    x, y = (1080 - fw) // 2, 1920 - fh - 70
    text = caption.replace('\n', '<br>')
    body = (f'<div class="wall"></div><div class="rail" style="top:64px"></div>'
            f'<h1 style="position:absolute;left:84px;right:84px;top:118px;font-weight:500;font-size:74px;'
            f'line-height:1.08;letter-spacing:-.5px">{text}</h1>'
            + hung(x, y, fw, fh, finish, shot.as_uri(), moulding=m, hook_y=y - 74))
    render(page(body, 1080, 1920), out, 1080, 1920)


def feature_graphic(out: Path) -> None:
    # Hung on one eye line, labels on one baseline, as in a gallery.
    eye, label_top = 196, 316
    picks = [('duck', 560, 150, 186), ('spinner', 744, 122, 152), ('flamingo', 900, 106, 132)]
    frames = ''
    for key, x, w, h in picks:
        y = eye - h // 2
        o = OBJECTS[key]
        frames += hung(x, y, w, h, o['finish'], (RAW / 'objects' / f"{o['photo']}.jpg").as_uri(),
                       moulding=11, mat=8, hook_y=22)
        frames += (f'<div class="label" style="left:{x - 4}px;top:{label_top}px;width:{w + 8}px;'
                   f'padding:7px 8px;font-size:10.5px;line-height:1.3">'
                   f'<div><span class="t">{o["title"]}</span>, {o["date"]}</div>'
                   f'<div class="q" style="margin-top:4px">{o["line"]}</div></div>')
    body = (f'<div class="wall"></div><div class="rail" style="top:16px;height:6px"></div>{frames}'
            f'<div style="position:absolute;left:56px;top:150px;width:440px">'
            f'<div style="font-size:52px;font-weight:500;line-height:1.02;letter-spacing:-.5px">'
            f'The Museum<br>of Your Stuff</div>'
            f'<div style="margin-top:20px;font-size:21px;line-height:1.35;color:{INK_SOFT}">'
            f'Photograph anything you own.<br>A curator writes its museum label.</div></div>')
    render(page(body, 1024, 500), out, 1024, 500)


# ---------- Video ----------

def caption_png(text: str, out: Path, size: int = 64, w: int = 1080, h: int = 300, align: str = 'left',
                top: int = 70) -> Path:
    body = (f'<div style="position:absolute;left:70px;right:70px;top:{top}px;font-weight:500;font-size:{size}px;'
            f'line-height:1.1;text-align:{align};text-shadow:0 3px 14px rgba(0,0,0,.55)">{text}</div>')
    return render(page(body, w, h, 'body{background:transparent}'), out, w, h, transparent=True)


def wall_bg(out: Path, w: int = 1080, h: int = 1920) -> Path:
    return render(page('<div class="wall"></div>', w, h), out, w, h)


def end_card(out: Path) -> Path:
    o = OBJECTS['duck']
    body = ('<div class="wall"></div><div class="rail" style="top:300px"></div>'
            + hung(370, 420, 340, 420, 'ebony', (RAW / 'objects' / f"{o['photo']}.jpg").as_uri(), moulding=22,
                   mat=20, hook_y=300)
            + f'<div style="position:absolute;left:0;right:0;top:960px;text-align:center">'
              f'<div style="font-size:84px;font-weight:500;line-height:1.02">The Museum<br>of Your Stuff</div>'
              f'<div style="margin-top:34px;font-size:40px;color:{INK_SOFT}">On Google Play</div>'
              f'<div style="margin:60px auto 0;width:520px;padding:26px 0;background:{FINISH["gilt"]};'
              f'color:{PAPER_INK};font-size:38px;font-weight:500;border:2px solid #6E4C1C">Admission free</div></div>')
    return render(page(body, 1080, 1920), out, 1080, 1920)


def screen_clip(src: Path, start: float, dur: float, out: Path, speed: float = 1.0) -> Path:
    """A piece of a recording, bars cropped, set into a frame on the wall at 1080x1920, 30 fps."""
    sw = 760  # leaves a clear band above the frame for the caption
    sh = round(sw * (CROP_BOTTOM - CROP_TOP) / 1080) // 2 * 2
    fx, fy = (1080 - sw) // 2, 1920 - sh - 30
    frame = render(page(hung(fx - 18, fy - 18, sw + 36, sh + 36, 'gilt', '', moulding=18, hook_y=fy - 64)
                        + '<div class="wall" style="z-index:-1"></div>', 1080, 1920),
                   BUILD / 'video' / f'frame_{sw}.png', 1080, 1920)
    run('ffmpeg', '-loglevel', 'error', '-y', '-ss', str(start), '-t', str(dur * speed), '-i', str(src),
        '-loop', '1', '-i', str(frame), '-filter_complex',
        f'[0:v]crop=1080:{CROP_BOTTOM - CROP_TOP}:0:{CROP_TOP},scale={sw}:{sh},setpts=(PTS-STARTPTS)/{speed},fps=30[s];'
        f'[1:v][s]overlay={fx}:{fy}:shortest=1,format=yuv420p[v]',
        '-map', '[v]', '-t', str(dur), '-c:v', 'libx264', '-crf', '18', '-r', '30', str(out))
    return out


def still_clip(img: Path, dur: float, out: Path, zoom: bool = True) -> Path:
    vf = ("zoompan=z='min(zoom+0.0006,1.04)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=30"
          if zoom else 'fps=30')
    run('ffmpeg', '-loglevel', 'error', '-y', '-loop', '1', '-t', str(dur), '-i', str(img), '-vf',
        f'scale=1080:1920,{vf},format=yuv420p', '-t', str(dur), '-c:v', 'libx264', '-crf', '18', str(out))
    return out


def overlay(clip: Path, captions: list[tuple[Path, float, float, int]], out: Path) -> Path:
    """Caption PNGs over a clip: (png, from, to, y)."""
    args = ['ffmpeg', '-loglevel', 'error', '-y', '-i', str(clip)]
    for png, *_ in captions:
        args += ['-i', str(png)]
    chain, last = [], '0:v'
    for i, (_, a, b, y) in enumerate(captions, start=1):
        chain.append(f"[{last}][{i}:v]overlay=0:{y}:enable='between(t,{a},{b})'[o{i}]")
        last = f'o{i}'
    args += ['-filter_complex', ';'.join(chain), '-map', f'[{last}]', '-c:v', 'libx264', '-crf', '18',
             '-pix_fmt', 'yuv420p', str(out)]
    run(*args)
    return out


def concat(parts: list[Path], out: Path) -> Path:
    lst = out.with_suffix('.txt')
    lst.write_text(''.join(f"file '{p}'\n" for p in parts))
    run('ffmpeg', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(lst), '-c:v', 'libx264',
        '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '30', '-movflags', '+faststart', str(out))
    lst.unlink()
    return out


def object_card(key: str, out: Path, with_label: bool) -> Path:
    """One object hung on the wall, full screen; optionally with its label below."""
    o = OBJECTS[key]
    img = (RAW / 'objects' / f"{o['photo']}.jpg").as_uri()
    body = ('<div class="wall"></div><div class="rail" style="top:170px"></div>'
            + hung(190, 330, 700, 860, o['finish'], img, moulding=34, mat=30, hook_y=170))
    if with_label:
        body += (f'<div class="label" style="left:110px;right:110px;top:1270px;padding:34px 38px;font-size:36px;'
                 f'line-height:1.32"><div><span class="t">{o["title"]}</span>, {o["date"]}</div>'
                 f'<div class="soft" style="font-size:28px;margin-top:6px">{o["credit"]}</div>'
                 f'<div class="q" style="margin-top:22px">{o["line"]}</div>'
                 f'<div class="soft" style="font-size:26px;margin-top:22px">Label by {o["curator"]}</div></div>')
    return render(page(body, 1080, 1920), out, 1080, 1920)


def video_acquire(out: Path) -> None:
    """Hook, the acquisition in the app, the label landing, the wall, the end card."""
    v = BUILD / 'video'
    rec = RAW / 'rec_acquire.mp4'
    hook = still_clip(object_card('phone', v / 'phone_bare.png', False), 2.4, v / 'a0.mp4')
    a1 = screen_clip(rec, 21.0, 6.0, v / 'a1.mp4')      # the note typed, then Use
    a2 = screen_clip(rec, 30.0, 2.4, v / 'a2.mp4')      # the curator is examining the work
    a3 = screen_clip(rec, 39.8, 3.0, v / 'a3.mp4')      # the label lands, line by line
    # The same label, large enough to read on a phone.
    a3b = still_clip(object_card('phone', v / 'phone_label.png', True), 4.8, v / 'a3b.mp4')
    # The flip phone take predates the walk to a new frame; the teapot take shows the swing.
    a4 = screen_clip(RAW / 'rec_tea.mp4', 46.6, 4.5, v / 'a4.mp4')
    end = still_clip(end_card(v / 'end.png'), 3.0, v / 'a5.mp4', zoom=False)
    c = [caption_png('My old phone was<br>sent to a museum.', v / 'c0.png', 80, top=1380, h=1920),
         caption_png('I told the museum<br>one true thing about it.', v / 'c1.png', 58),
         caption_png('A curator examined it.', v / 'c2.png', 58),
         caption_png('This is the label.', v / 'c3.png', 58),
         caption_png('Then it is hung in the Main Hall.', v / 'c4.png', 58)]
    parts = [overlay(hook, [(c[0], 0, 2.4, 0)], v / 'b0.mp4'),
             overlay(a1, [(c[1], 0, 6, 0)], v / 'b1.mp4'),
             overlay(a2, [(c[2], 0, 2.4, 0)], v / 'b2.mp4'),
             overlay(a3, [(c[3], 0, 3, 0)], v / 'b3.mp4'), a3b,
             overlay(a4, [(c[4], 0, 4.5, 0)], v / 'b4.mp4'), end]
    concat(parts, out)


def video_curators(out: Path) -> None:
    """Five objects, five labels: the punchline lands on each."""
    v = BUILD / 'video'
    parts = [still_clip(object_card('duck', v / 'k_hook.png', False), 1.8, v / 'k0.mp4')]
    parts[0] = overlay(parts[0], [(caption_png('I let a museum catalogue<br>my stuff.', v / 'kc0.png', 74,
                                               top=1330, h=1920), 0, 1.8, 0)], v / 'k0c.mp4')
    for i, key in enumerate(['duck', 'spinner', 'flamingo', 'sneakers', 'teapot']):
        bare = still_clip(object_card(key, v / f'k{i}a.png', False), 0.9, v / f'k{i}a.mp4')
        lab = still_clip(object_card(key, v / f'k{i}b.png', True), 3.6, v / f'k{i}b.mp4')
        parts += [bare, lab]
    parts.append(still_clip(end_card(v / 'end.png'), 3.0, v / 'k_end.mp4', zoom=False))
    concat(parts, out)


def video_walk(out: Path) -> None:
    """A walk along the wall, ticket first."""
    v = BUILD / 'video'
    rec = RAW / 'rec_walk.mp4'
    w0 = screen_clip(rec, 2.6, 3.4, v / 'w0.mp4')
    w1 = screen_clip(rec, 6.0, 15.0, v / 'w1.mp4', speed=1.6)
    parts = [overlay(w0, [(caption_png('Admission free.<br>Please do not touch the objects.', v / 'wc0.png', 58),
                           0, 3.4, 0)], v / 'w0c.mp4'),
             overlay(w1, [(caption_png('Everything I own,<br>catalogued with appropriate seriousness.',
                                       v / 'wc1.png', 54), 0, 15, 0)], v / 'w1c.mp4'),
             still_clip(end_card(v / 'end.png'), 3.0, v / 'w_end.mp4', zoom=False)]
    concat(parts, out)


# ---------- Upwork and LinkedIn ----------

def phone_in_frame(raw: str, x: int, y: int, w: int, finish: str) -> str:
    shot = crop(raw)
    h = round(w * (CROP_BOTTOM - CROP_TOP) / 1080)
    m = 16
    return hung(x - m, y - m, w + 2 * m, h + 2 * m, finish, shot.as_uri(), moulding=m)


def upwork(out_dir: Path) -> None:
    W, H = 1600, 1200
    cover = ('<div class="wall"></div><div class="rail" style="top:40px"></div>'
             + phone_in_frame('wall_0', 800, 150, 380, 'gilt') + phone_in_frame('new_label', 1205, 250, 330, 'ebony')
             + f'<div style="position:absolute;left:90px;top:380px;width:640px">'
               f'<div style="font-size:30px;color:{BRASS}">Android app, Expo and React Native</div>'
               f'<div style="margin-top:22px;font-size:92px;font-weight:500;line-height:1">The Museum<br>of Your Stuff</div>'
               f'<div style="margin-top:34px;font-size:32px;line-height:1.4;color:{INK_SOFT}">'
               f'Photograph something you own. A curator writes its museum label, gives it an accession number '
               f'and hangs it on a gallery wall you walk along.</div></div>')
    render(page(cover, W, H), out_dir / '1-cover.png', W, H)

    rows = [('Expo SDK 58, React Native 0.88, TypeScript strict', 'Expo Router, Reanimated 4, Gesture Handler'),
            ('The gallery is drawn with Skia', 'Gilt mouldings, cords, light that follows the scroll'),
            ('Offline first, SQLite on the phone', 'A cataloguing queue with backoff; no account, no sign-in'),
            ('Cloudflare Worker with Workers AI', 'Two-stage vision then writing; per-install and global limits'),
            ('Every label is checked before it is shown', 'Length, invented numbers and brands, banned phrases'),
            ('259 tests, lint and typecheck in CI', 'WCAG AA contrast tested for every colour pair')]
    items = ''.join(f'<div style="padding:22px 0;border-top:1px solid #8A4A40"><div style="font-size:31px;'
                    f'font-weight:500">{a}</div><div style="margin-top:6px;font-size:25px;color:{INK_SOFT}">{b}'
                    f'</div></div>' for a, b in rows)
    build = ('<div class="wall"></div><div class="rail" style="top:40px"></div>'
             + phone_in_frame('curators', 1150, 150, 340, 'walnut')
             + f'<div style="position:absolute;left:90px;top:120px;width:960px">'
               f'<div style="font-size:58px;font-weight:500;margin-bottom:26px">How it is built</div>{items}</div>')
    render(page(build, W, H), out_dir / '2-how-it-is-built.png', W, H)

    screens = ''.join(phone_in_frame(r, 66 + i * 300, 230, 272, f)
                      for i, (r, f) in enumerate([('ticket', 'gilt'), ('duck_top', 'ebony'), ('sneak_mid', 'ebony'),
                                                  ('catalogue', 'silver'), ('report', 'gilt')]))
    rooms = ('<div class="wall"></div><div class="rail" style="top:40px"></div>' + screens
             + '<div style="position:absolute;left:90px;top:90px;font-size:52px;font-weight:500">'
               'Five rooms from the museum</div>'
               f'<div style="position:absolute;left:90px;right:90px;top:1050px;font-size:27px;color:{INK_SOFT}">'
               'Admission ticket with On this day, a label up close, the Director’s note quoted, '
               'the card catalogue, the Annual Report.</div>')
    render(page(rooms, W, H), out_dir / '3-rooms.png', W, H)


def linkedin(out_dir: Path) -> None:
    W, H = 1080, 1350
    slides = []

    def slide(body: str) -> None:
        slides.append(page('<div class="wall"></div><div class="rail" style="top:36px"></div>' + body, W, H))

    slide('<div style="position:absolute;left:80px;right:80px;top:170px;font-size:96px;font-weight:500;'
          'line-height:1.02">I built a museum for the things you own.</div>'
          + hung(300, 640, 480, 590, 'ebony', (RAW / 'objects' / 'duck_8.jpg').as_uri(), moulding=26, mat=24,
                 hook_y=520))
    slide(f'<div style="position:absolute;left:80px;right:80px;top:120px;font-size:62px;font-weight:500;'
          f'line-height:1.08">Photograph anything.<br>A curator writes its label.</div>'
          + phone_in_frame('new_label', 320, 360, 440, 'gilt'))
    o = OBJECTS['spinner']
    slide(f'<div style="position:absolute;left:80px;right:80px;top:120px;font-size:62px;font-weight:500;'
          f'line-height:1.08">Four curators, four voices.</div>'
          + hung(290, 330, 500, 540, o['finish'], (RAW / 'objects' / f"{o['photo']}.jpg").as_uri(), moulding=26,
                 mat=22)
          + f'<div class="label" style="left:120px;right:120px;top:940px;padding:30px 34px;font-size:32px;'
            f'line-height:1.3"><div><span class="t">{o["title"]}</span>, {o["date"]}</div>'
            f'<div class="q" style="margin-top:16px">{o["line"]}</div>'
            f'<div class="soft" style="font-size:24px;margin-top:16px">Label by {o["curator"]}</div></div>')
    slide(f'<div style="position:absolute;left:80px;right:80px;top:120px;font-size:62px;font-weight:500;'
          f'line-height:1.08">One long wall you walk along.</div>'
          + phone_in_frame('wall_0', 320, 300, 440, 'gilt'))
    facts = [('Expo and React Native', 'Skia draws the frames, cords and light'),
             ('Offline first', 'SQLite on the phone, a queue for labels'),
             ('Cloudflare Workers AI', 'Look at the photo, then write; every label is checked'),
             ('No account', 'Photographs are reduced and stripped of location')]
    rows = ''.join(f'<div style="padding:26px 0;border-top:1px solid #8A4A40"><div style="font-size:40px;'
                   f'font-weight:500">{a}</div><div style="margin-top:8px;font-size:30px;color:{INK_SOFT}">{b}'
                   f'</div></div>' for a, b in facts)
    slide(f'<div style="position:absolute;left:80px;right:80px;top:120px"><div style="font-size:62px;'
          f'font-weight:500;margin-bottom:40px">Under the frame</div>{rows}</div>')
    slide('<div style="position:absolute;left:80px;right:80px;top:380px;text-align:center">'
          '<div style="font-size:92px;font-weight:500;line-height:1.02">The Museum<br>of Your Stuff</div>'
          f'<div style="margin-top:36px;font-size:40px;color:{INK_SOFT}">Coming to Google Play</div>'
          f'<div style="margin:70px auto 0;width:520px;padding:28px 0;background:{FINISH["gilt"]};'
          f'color:{PAPER_INK};font-size:40px;font-weight:500;border:2px solid #6E4C1C">Admission free</div></div>')
    pngs = []
    for i, html in enumerate(slides, start=1):
        pngs.append(render(html, out_dir / f'slide-{i}.png', W, H))
    # One PDF for a LinkedIn document post: each slide as a full page.
    imgs = ''.join(f'<img src="{p.as_uri()}" style="display:block;width:{W}px;height:{H}px">' for p in pngs)
    pdf_src = BUILD / 'html' / 'carousel.html'
    pdf_src.write_text(f'<!doctype html><html><head><style>@page{{size:{W}px {H}px;margin:0}}'
                       f'body{{margin:0}}img{{page-break-after:always}}</style></head><body>{imgs}</body></html>')
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--allow-file-access-from-files',
                    '--no-pdf-header-footer', f'--print-to-pdf={out_dir / "carousel.pdf"}', pdf_src.as_uri()],
                   check=True, capture_output=True)


def main() -> None:
    if BUILD.exists():
        shutil.rmtree(BUILD)
    play = ROOT / 'play'
    feature_graphic(play / 'feature-graphic.png')
    for i, (raw, finish, caption) in enumerate(PLAY_SHOTS, start=1):
        play_screenshot(raw, finish, caption, play / f'screenshot-{i}.png')
    upwork(ROOT / 'upwork')
    linkedin(ROOT / 'linkedin')
    video = ROOT / 'video'
    video.mkdir(exist_ok=True)
    video_acquire(video / 'short-1-the-label.mp4')
    video_curators(video / 'short-2-five-labels.mp4')
    video_walk(video / 'short-3-the-wall.mp4')
    print(json.dumps(sorted(str(p.relative_to(ROOT)) for p in ROOT.rglob('*')
                            if p.is_file() and 'build' not in p.parts and 'raw' not in p.parts), indent=1))


if __name__ == '__main__':
    main()

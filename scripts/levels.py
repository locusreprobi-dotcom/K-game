"""Measures every sound and writes client/src/levels.ts: the gain in decibels that makes them equally loud.
Usage: python3 scripts/levels.py (needs ffmpeg, numpy and scipy)"""
import glob, os, subprocess, numpy as np
from scipy.signal import lfilter
R = 48000; ROOT = os.path.join(os.path.dirname(__file__), '..', 'client', 'public', 'audio')
# K-weighting of ITU-R BS.1770: roughly how loud something seems to the ear.
B1, A1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]
B2, A2 = [1, -2, 1], [1, -1.99004745483398, 0.99007225036621]
def loud(path, kind):
    short = kind in ('sfx', 'voice')
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True).stdout
    x = np.frombuffer(raw, np.float32); y = lfilter(B2, A2, lfilter(B1, A1, x)) ** 2; n = int(R * {'sfx': 0.12, 'voice': 0.35}.get(kind, 3))
    if len(y) < n: y = np.pad(y, (0, n - len(y)))
    c = np.cumsum(np.insert(y, 0, 0)); m = (c[n:] - c[:-n]) / n
    # Effects: the loudest instant. Music: the level of its louder passages.
    return 10 * np.log10((m.max() if short else np.percentile(m, 80)) + 1e-9)
TARGET = {'music': -20, 'ambient': -30, 'sfx': -16, 'voice': -17}
out = {}
for kind, t in TARGET.items():
    for f in sorted(glob.glob(f'{ROOT}/{kind}/**/*.ogg', recursive=True)):
        out[os.path.relpath(f, ROOT)[:-4].replace(os.sep, '/')] = round(float(t - loud(f, kind)), 1)
with open(os.path.join(ROOT, '..', '..', 'src', 'levels.ts'), 'w') as f:
    f.write('/** Gain in decibels that makes all sounds equally loud. Written by scripts/levels.py. */\nconst DB: Record<string, number> = {\n' + ''.join(f"  '{k}': {v},\n" for k, v in out.items()) + '};\nexport const level = (name: string) => 10 ** ((DB[name] ?? 0) / 20);\n/** True when the sound was recorded. */\nexport const recorded = (name: string) => name in DB;\n')

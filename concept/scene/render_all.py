"""Renders every image the concept uses. Finished files are skipped, so it can be stopped and run again."""
import subprocess, sys, os
out = sys.argv[1]; os.makedirs(out, exist_ok=True); here = os.path.dirname(os.path.abspath(__file__))
REG = {  # left, right, bottom, top as fractions of the frame
  'desk': dict(shelf=(.645, .945, .335, .68), switch=(.56, .65, .42, .55), door=(.585, .70, 0, .23), fan=(.825, .985, .64, .92)),
  'phone': dict(shelf=(.36, 1, .20, .50), switch=(.09, .32, .33, .43), door=(0, .40, 0, .19), fan=(.05, .485, .435, .64)),
}
SIZE = {'desk': 2400, 'phone': 1080}
jobs = []
def job(name, *a): jobs.append((name, a))
big = ['--samples', '56']
for v in ('desk', 'phone'):
    w = ['--view', v, '--w', str(SIZE[v])] + big
    job(f'{v}-b0', *w, '--lamp', 'off', '--json', f'{out}/{v}.json')
    job(f'{v}-b1', *w, '--lamp', 'on', '--samples', '56')
for v in ('tap', 'electrical', 'carpentry'): job(v, '--view', v, '--w', '1500', *big)
for i, h in enumerate((10, 11, 12, 13, 14, 15, 16)): job(f'hour-{i}', '--state', 'fixed', '--lamp', 'off', '--hour', str(h), '--w', '1440', '--samples', '40')
job('night', '--light', 'night', '--state', 'fixed', '--w', '2400', '--samples', '80')
for v in ('desk', 'phone'):
    w = ['--view', v, '--w', str(SIZE[v]), '--samples', '28']
    for lamp in ('off', 'on'):
        L = '01'[lamp == 'on']
        for part, ts in (('shelf', (.25, .55, .85, 1, 1.14)), ('door', (.3, .65, 1, 1.12)), ('switch', (.35, .7, 1, 1.15))):
            if L == '1' and part == 'door': continue  # too far from the lamp to matter; pack.py relights them
            for i, t in enumerate(ts): job(f'{v}-{part}{L}-{i}', *w, '--lamp', lamp, '--fix', f'{part}={t}', '--region', ','.join(map(str, REG[v][part])))
        if L == '0':
          for i in range(8): job(f'{v}-fan{L}-{i}', *w, '--lamp', lamp, '--fix', 'fan=1', '--spin', str(18+i*15), '--fanblur', '9', '--region', ','.join(map(str, REG[v]['fan'])))
for v in ('desk', 'phone'): job(f'{v}-shade', '--view', v, '--w', str(SIZE[v]//2), '--samples', '72', '--lamp', 'off', '--sun', '0')
job('night-phone', '--view', 'phone', '--light', 'night', '--state', 'fixed', '--w', '1080', '--samples', '80')
for p in ('rani', 'sky'): job(f'paint-{p}', '--paint', p, '--w', '1200', *big)
rank = lambda n: next((i for i, k in enumerate(('phone-b0', 'tap', 'electrical', 'carpentry', 'night', 'desk-b1', 'phone-b1', 'paint', 'hour', 'desk-', 'phone-')) if n.startswith(k)), 99)
jobs.sort(key=lambda j: rank(j[0]))
for name, a in jobs:
    f = f'{out}/{name}.png'
    if os.path.exists(f): continue
    subprocess.run([sys.executable, f'{here}/kitchen.py', f'{out}/tmp.png', *a], stdout=subprocess.DEVNULL, check=True); os.rename(f'{out}/tmp.png', f); print(name, flush=True)

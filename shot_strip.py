from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1440, 'height': 700}, device_scale_factor=1)
    pg.goto(Path('lipsync_strip.html').resolve().as_uri()); pg.screenshot(path='lipsync_strip.png', full_page=True); b.close()

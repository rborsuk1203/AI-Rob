from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1850,'height':900},device_scale_factor=1)
    pg.goto(Path('sheet.html').resolve().as_uri()); pg.screenshot(path='asset_sheet.png',full_page=True)
    pg2=b.new_page(viewport={'width':1850,'height':900},device_scale_factor=2)
    pg2.goto(Path('sheet.html').resolve().as_uri()); pg2.screenshot(path='asset_sheet_2x.png',full_page=True); b.close()

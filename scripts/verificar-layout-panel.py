#!/usr/bin/env python3
"""Verifica scroll de página en solicitudes y postulaciones."""

from playwright.sync_api import sync_playwright

CHROME = "/home/box/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"
BASE = "http://127.0.0.1:4610"


def overflow_pagina(page) -> tuple[bool, bool]:
    return page.evaluate(
        """() => ({
          vert: document.documentElement.scrollHeight > document.documentElement.clientHeight + 2,
          horiz: document.documentElement.scrollWidth > window.innerWidth
        })"""
    )


def main() -> None:
    errores: list[str] = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        for w, h, nombre in [(1366, 800, "desktop"), (390, 844, "mobile")]:
            ctx = browser.new_context(viewport={"width": w, "height": h})
            page = ctx.new_page()
            for ruta in ["/panel", "/panel/postulaciones"]:
                page.goto(f"{BASE}{ruta}", wait_until="networkidle", timeout=60_000)
                page.wait_for_timeout(500)
                ov = overflow_pagina(page)
                if nombre == "desktop" and ov["vert"]:
                    errores.append(f"{nombre} {ruta}: scroll vertical de página")
                if ov["horiz"]:
                    errores.append(f"{nombre} {ruta}: scroll horizontal")
            ctx.close()
        browser.close()
    if errores:
        raise SystemExit("FALLÓ:\n" + "\n".join(errores))
    print("OK: sin scroll horizontal; desktop sin scroll de página en solicitudes/postulaciones")


if __name__ == "__main__":
    main()
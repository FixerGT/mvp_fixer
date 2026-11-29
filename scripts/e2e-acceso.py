"""Flujo E2E de acceso mock (Playwright + Chromium headless)."""
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:4620"
CHROME = "/home/box/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell"


def main() -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=CHROME,
            headless=True,
            args=["--no-sandbox"],
        )
        ctx = browser.new_context()
        page = ctx.new_page()

        # crear cuenta → Mi hogar vacío
        page.goto(f"{BASE}/ingresar?modo=crear")
        page.get_by_label("Nombre").fill("Usuario Nuevo E2E")
        import random

        tel = f"58{random.randint(100000, 999999)}"[:8]
        page.get_by_label("Teléfono (8 dígitos)").fill(tel)
        page.get_by_label("Contraseña", exact=True).fill("clave-e2e-99")
        page.get_by_role("button", name="Crear cuenta").click()
        page.wait_for_url("**/mi-hogar**")
        page.get_by_text("Agrega tu primera propiedad").wait_for(state="visible", timeout=15_000)

        # cerrar sesión
        page.get_by_role("button", name="Menú").click()
        page.get_by_role("menuitem", name="Cerrar sesión").click()
        page.wait_for_url("**/ingresar**")

        # demo → propiedades
        page.goto(f"{BASE}/ingresar")
        page.locator("summary", has_text="cuenta de ejemplo").click()
        page.get_by_role("button").filter(has_text="Gabriela").first.click()
        page.wait_for_url("**/mi-hogar**")
        page.get_by_text("Tus propiedades").wait_for(state="visible", timeout=15_000)
        page.get_by_text("Tus solicitudes").wait_for(state="visible", timeout=15_000)

        # panel sin sesión
        page.goto(f"{BASE}/panel/resumen")
        page.wait_for_url("**/ingresar?**equipo=1**")

        # equipo + PIN
        page.locator("#equipo-pin").fill("1234")
        page.get_by_role("button", name="Entrar al panel").click()
        page.wait_for_url("**/panel/resumen**")

        browser.close()
    print("e2e-acceso: OK")


if __name__ == "__main__":
    main()
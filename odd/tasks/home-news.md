# home-news — Anuncio de novedades en el inicio

Objetivo: recuadro con el logo saludando y una burbuja con lo nuevo, que caduca solo y que el admin edita. Rama: `feat/home-news`. Estrategia de entrega: ask-on-risk. Pruebas: vitest (`npm test` en `v2/`).

## Specs
- S1. "Me gustaría agregar una especie de recuadro con lo nuevo, mencionando los nuevos colores o arreglos (resumen simplificado a la experiencia del usuario), en la pantalla principal." Ocupa el hueco que deja la última fila de tarjetas (opción A del mockup `odd/mockups/novedades.html`).
- S2. "Dejemos únicamente la imagen sin movimiento": imagen fija (`public/saludando.png`, PNG sin fondo), sin animación del logo.
- S3. "hagamos caducidad y texto editable": el anuncio caduca solo (7, 14, 30 días o hasta que el admin lo quite) y el admin edita título, etiqueta y novedades.
- S4. "Cada push, tu pones lo nuevo, cuando caduque yo decido si le cambio el texto y le pongo algo escrito o la quito totalmente": la novedad de cada publicación vive en `src/home/news/whatsNew.ts` (nuevo `id` en cada push); el texto del admin solo vale para esa versión; al caducar el admin puede reescribir y publicar de nuevo, o quitarlo.
- S5. «Entendido» se guarda por usuario y navegador; vuelve a salir abierto si cambia el texto o el admin publica de nuevo.
- S6. Reglas de Firestore: `announcement/current` lo leen usuarios con acceso y solo lo escribe o borra el admin, con campos validados.

## Tasks
- T1 (S3,S4,S5) Lógica pura `news.ts` + servicio `newsService.ts` + `whatsNew.ts`. Inline. Pruebas: `news.test.ts`, `newsService.test.ts`.
- T2 (S1,S2) `NewsCard` + `news.css` + `useNewsSpan` (llena el hueco de la rejilla). Inline. Pruebas: `HomeNews.test.tsx`, `useNewsSpan.test.ts`.
- T3 (S3,S4) `NewsAdmin` en «Personalizar» + claves i18n es/en. Inline.
- T4 (S6) Reglas `announcement` + pruebas en `tests/rules`. Inline. Pruebas de reglas escritas, sin ejecutar (el emulador no arranca en el sandbox: "Unable to establish loopback connection").

## Log
- L1 (2026-12-05) "Me gustaría agregar una especie de recuadro con lo nuevo, mencionando los nuevos colores o arreglos (resumen simplificado a la experiencia del usuario), en la pantalla principal. Me gustaria que pareciera que mi logo a color estuvese saludando y una burbuja de texto tuviera esos updates."
- L2 (2026-12-05) "Se ve bien, hagamos caducidad y texto editable. Cada push, tu pones lo nuevo, cuando caduque yo decido si le cambio el texto y le pongo algo escrito o la quito totalmente"
- Decisión: el anuncio no entra en el orden de tarjetas (`useHomeOrder`); se pinta al final de la rejilla y ocupa las columnas libres (`useNewsSpan`), o la fila completa si el hueco es de una sola columna.
- Decisión: el título por defecto no empieza con «Hola» para no chocar con el saludo (`UsageAccess.test` busca el encabezado /Hola/).
- Pendiente: probar `npm run test:rules` fuera del sandbox; publicar (push a `v2`) solo con aprobación del dueño.

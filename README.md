# CROWD CONTROL

Puzzle táctico web: no controlas a las personas, controlas el entorno. Coloca **barreras** y **flechas** para que la multitud (400 personas en 4 oleadas) salga por la **salida objetivo**. Nota 0.0–10.0 = aciertos / total.

- Estilo gráfico: **Estilo 01** (`docs/references/CROWD_CONTROL_ESTILO_01_REFERENCIA.png`).
- Stack: TypeScript + Vite + PixiJS 8 (WebGL) + simulación propia desacoplada.
- Objetivo: jugar desde una URL en Safari/Chrome móvil, sin instalar nada.

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm ci` | instala dependencias |
| `npm run dev` | servidor local (`--host` para probar desde el móvil en la misma red) |
| `npm run typecheck` | TypeScript estricto |
| `npm test` | simulación headless: navegación, herramientas, reproducibilidad, retry |
| `npm run build` | build estático en `dist/` (lo que publica Vercel) |
| `npm run build:single` | un único HTML autocontenido en `dist-single/` |
| `node scripts/screens.mjs <url> <dir>` | capturas automáticas en viewport iPhone (requiere Chrome) |

Parámetros de URL: `?seed=123` (semilla fija), `?debug` (rejilla de navegación, flujo, fps, atascos en rojo), `?play` (salta el menú).

Teclado (escritorio): `1` barrera · `2` flecha · `3` borrar · `espacio` play/pausa · `R` reiniciar.

## Despliegue (Vercel)

Proyecto Vercel `crowd-control-game` importado desde este repo. `vercel.json` ya fija: preset Vite, `npm ci`, `npm run build`, salida `dist`. Rama de producción: `main`. Cada push a `main` despliega producción; cada rama/PR genera un preview.

## Estructura

```
src/core         bucle, cámara, entrada, RNG con semilla
src/simulation   agentes (SoA), oleadas, decisiones, salidas, puntuación
src/navigation   rejilla de colisión, flow fields (Dijkstra), conectividad
src/tools        tipos y constantes de barreras / flechas
src/levels       esquema tipado, Plaza 01, validación de navegabilidad
src/render       proyección oblicua, entorno procedural estilo 01, sprites, overlays
src/ui           HUD / toolbar / resultados (DOM) y estilos
src/persistence  récords y opciones (localStorage)
tests            pruebas de simulación (vitest)
docs             diseño, dirección de arte, arquitectura, niveles, QA
```

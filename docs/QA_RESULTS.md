# QA RESULTS

## Simulación headless (`npm test`, Node 22, 28/11/2026)

| Escenario | Semilla | Resultado | Duración ronda | stuck >2 s | stuck >5 s |
| --- | --- | --- | --- | --- | --- |
| Sin herramientas | 1 / 2 / 3 / 12345 | 100/100/100/100 por puerta · nota 2.5 | 110–112 s | 0 | 0 |
| 3 flechas hacia A (v0.2, flechas reforzadas) | 4242 | A 351 · B 17 · C 20 · D 12 · nota 8.8 | 110 s | 0 | 0 |
| Barrera en ruta | 99 | 400/400 resueltos | — | — | ≤ 4 (test) |
| Salida B sellada con barrera | 2024 | B = 0, 400/400 resueltos por otras | — | — | ≤ 4 (test) |
| Flecha en 8 orientaciones | 5 | distribución cambia ≥ 10 agentes en ≥ 6/8 | — | — | — |
| 10 × Retry | 31337 | resultados idénticos, sin acumulación | — | — | — |

Coste de simulación: ronda completa ≈ 100–160 ms en Node (≈ 0.04 ms/paso).

16/16 tests en verde: geometría, reparto 25 %, score sin dobles conteos, presupuesto, validez de barreras (fuera de escenario / bloqueo de portal), reproducibilidad, retry.

## Navegador (Chrome headless, viewport 390×844 @2x, táctil)
Script `scripts/screens.mjs`: menú → plan → 2 barreras + 3 flechas por gestos de arrastre → Play → x4 → resultado → escritorio 1280×800.
- 0 errores de consola / runtime.
- Herramientas colocadas por gesto: 2/2 barreras, 3/3 flechas.
- Ronda completa en UI: 400/400 resueltos, 0 atascos.
- FPS medidos con SwiftShader (render por software del contenedor): **no representativos** del iPhone.

## Pendiente (requiere dispositivo físico)
- [ ] Safari iPhone: fps en pico (~150 agentes activos + escena), objetivo 60 / mínimo 30.
- [ ] Precisión de gestos, safe areas con Dynamic Island, rotación.
- [ ] Carga en red móvil con caché vacía.

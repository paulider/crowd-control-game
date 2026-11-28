# ARQUITECTURA TÉCNICA

## Elección de stack
| Opción | Pros | Contras | Decisión |
| --- | --- | --- | --- |
| **PixiJS 8 + Vite + TS** | batching WebGL de miles de sprites, ligero (~110 kB gzip), control total del bucle y de la simulación | UI/escenas a mano | **Elegida** |
| Phaser 3 | escenas, input, físicas incluidas | más peso, físicas Arcade no sirven para crowd steering; el motor de escenas sobra | descartada |
| Canvas 2D | cero dependencias | 400 sprites + escena rica a 60 fps en iPhone es frágil; sin batching | descartada |
| WebGPU / 3D | — | Safari móvil no garantizado; innecesario para un 2.5D | descartada |

## Separación simulación / render
- `Simulation` (sin dependencias de Pixi) corre a **30 Hz fijos**; el render interpola posiciones a la tasa de refresco. Velocidad x1/x2/x4 = más pasos fijos por frame (máx. 16) ⇒ reglas idénticas.
- RNG `mulberry32` con semilla ⇒ misma semilla + mismo plan = mismo resultado (test de reproducibilidad).
- Agentes en *Structure of Arrays* (`Float32Array`), sin objetos por agente ni DOM.

## Navegación
- Rejilla 8 u (80 × 125 celdas). Obstáculos rasterizados e **inflados por el radio del agente (5 u)** ⇒ el centro del agente nunca entra en celda bloqueada.
- Un **flow field por salida** (Dijkstra 8-vecinos sin cortar esquinas, coste extra junto a paredes para alejar rutas de rincones). Se recalculan los 4 al cambiar barreras (~ms).
- Dirección muestreada con interpolación bilineal ⇒ trayectorias suaves.
- Validación de barreras: BFS desde todas las salidas; se rechaza si aparecen celdas libres desconectadas (bolsillos sin salida).

## Movimiento local
- Spatial hash 16 u. Separación por fuerza + relajación posicional (sin atravesar obstáculos: cada empuje se descarta si cae en celda bloqueada).
- Colisión con *wall sliding* por ejes.
- **Anti-stuck**: cada 1 s se mide progreso en distancia al objetivo; con >2 s sin progreso el agente ignora 1.2 s la separación con otros peatones (nunca los obstáculos). Métricas: `stuck>2s`, `stuck>5s`, recuperaciones.
- Destino inalcanzable (salida sellada) ⇒ la salida alcanzable más cercana.

## Render
- Entorno procedural (`render/environment.ts`) con `Graphics`; capa de suelo cacheada como textura a la resolución real.
- Profundidad: `actors.sortableChildren`, `zIndex = y de mundo` (borde frontal para props; módulos de ~28 u para vallas).
- HUD/toolbar/resultados en DOM (pocas piezas, accesibles, safe areas con `env()`).

## Entrada
Pointer Events + pointer capture sobre el canvas, `touch-action: none`, `preventDefault` en `touchmove`; un solo puntero activo; cancelación robusta (`pointercancel`, `lostpointercapture`). Transformación inversa exacta pantalla→mundo (plano z = 0).

## Rendimiento (a medir en dispositivo)
Simulación completa de una ronda (400 agentes, ~3 300 pasos) ≈ 100–160 ms en Node ⇒ < 0.05 ms por paso. Workers innecesarios por ahora.

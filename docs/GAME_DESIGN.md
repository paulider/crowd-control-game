# GAME DESIGN — CROWD CONTROL

## Fantasía
Con tres barreras y unas pocas flechas, transformar una multitud caótica en flujos ordenados hacia una única salida correcta. **El jugador nunca mueve personas**: solo cambia el entorno y las señales.

## Bucle
Observar → planificar (fase *ready*, se ven las zonas donde aparecerá la gente) → colocar barreras/flechas → **Play** → observar → pausar/corregir en vivo → resultado → **Reintentar** (conserva el plan y la semilla) o **Siguiente** (nueva semilla, nueva salida objetivo, plan limpio).

## Reglas
- 4 salidas A (cian, arriba-izq.), B (amarilla, arriba-der.), C (coral, abajo-izq.), D (azul, abajo-der.). Solo una es correcta por ronda (aleatoria por semilla; configurable por nivel).
- 400 personas en 4 oleadas (70/90/110/130 a los 0/22/48/78 s). Preferencias iniciales exactamente equilibradas (100 por puerta, barajadas con la semilla).
- Quien sale por una puerta incorrecta se pierde para la ronda. Nadie cuenta dos veces.
- Fin: todos resueltos o límite de 210 s (los pendientes no puntúan).
- **Nota** = `round(correctos / 400 * 100) / 10`. Sin bonus de tiempo/densidad (se muestran solo como estadísticas).
- Estrellas: ★ ≥ 5.0 · ★★ ≥ 7.0 · ★★★ ≥ 9.0.

## Herramientas (presupuesto por nivel; Plaza: 3 + 3)
| Herramienta | Gesto | Efecto |
| --- | --- | --- |
| Barrera | arrastrar inicio → fin (30–220 u); arrastrar una existente la mueve | Colisión física real; recalcula los flow fields. Inválida (roja) si: fuera del escenario, sobre un obstáculo, en la zona de aproximación de un portal o si crea un bolsillo sin salida. Se permite sellar el acceso a una salida: la gente se redirige a otra alcanzable. |
| Flecha | arrastrar en la dirección deseada; arrastrar una existente la mueve | Radio de influencia 175 u. Hasta 3 lecturas por persona con probabilidad `compliance (0.86–1) × (1 − 0.3·d/R)`; al aceptarla queda fijada (sin oscilaciones); ~5 % ignora las flechas. Quien la acepta elige la salida **alcanzable** cuyo camino arranca más alineado con la flecha y además **sigue físicamente la flecha** 1.6 s dentro de su zona central (110 u). Color de la flecha = salida que indica en su centro. |
| Borrar | tocar cerca del objeto | Devuelve la pieza al inventario. |

Se puede editar durante la partida (pausada o en marcha). Si una barrera cae sobre peatones, salen caminando a la celda libre más cercana (sin teletransportes).

## Balance de referencia (semillas de QA)
- Sin herramientas: 2.5 / 10 (100 por puerta).
- 3 flechas bien orientadas hacia A: ≈ 8.8 (v0.2; antes 6.0).
- Combinando barreras (cerrar rutas a salidas incorrectas) + flechas se alcanzan notas altas; dejar 10.0 como reto.

## Tutorial (M6)
3 pasos breves en el menú; tutorial interactivo con objetivo fijo `A` pendiente para M6.

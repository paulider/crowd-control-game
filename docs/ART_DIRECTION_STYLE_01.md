# DIRECCIÓN DE ARTE — ESTILO 01

Referencia obligatoria: `docs/references/CROWD_CONTROL_ESTILO_01_REFERENCIA.png` (plaza urbana arquitectónica aportada por el usuario el 28/11/2026; sustituye a la imagen del paquete inicial, archivada como `..._v1_descartada.png`).

## Despiece de la referencia
- Vista cenital oblicua con ligera perspectiva; luz cálida de tarde, sombras suaves hacia abajo-derecha.
- Pavimento de losas de piedra clara; anillo de losas radiales alrededor del **olivo central** con jardinera circular, lavanda y bancos curvos de madera.
- Arriba: fachada de piedra con **terraza de café** (escaparate cálido, mesas, 3 sombrillas blancas) entre los dos portales superiores.
- 4 **portales** de marco oscuro con interior iluminado en color: A cian, B amarillo, C coral, D azul; apliques cálidos a los lados.
- Jardineras de piedra con arbustos, árboles verdes y en flor (rosa), farolas de disco, bancos, papeleras; muretes perimetrales con setos.
- **Vallas** naranjas modulares con postes grises oscuros (= barreras del jugador).
- **Flechas** pintadas en el suelo: franja translúcida del color de la puerta + chevrons blancos (= flechas del jugador).
- Peatones pequeños y realistas: camisetas claras/neutras con acentos de color, pantalón oscuro, pelo visible desde arriba.

## Implementación (todo procedural, sin bitmaps en runtime)
- Proyección: `sx = x + (x−320)·z·0.00035`, `sy = 0.88·y − 0.8·z`. Para z = 0 es lineal ⇒ hit-test exacto.
- Capas: suelo (cacheado como textura) → huellas de planificación → flechas → **actores ordenados por profundidad** (peatones, props, módulos de valla, dinteles superiores) → muro inferior en primer plano → insignias/efectos.
- Peatones: atlas generado al arrancar: 24 variantes × frente/espalda × 4 frames de paso (192 texturas). Volteo horizontal según dirección.
- Escala de agentes 1.15 sobre la caja de colisión (lectura de multitud densa como en la referencia).

## Paleta
| Uso | Color |
| --- | --- |
| Pavimento | `#E9E0CF` `#EFE7D8` `#E2D6C2`, junta `#D3C6B0` |
| Piedra / muros | `#E7E0D4` `#CBC2B3` `#B9AF9F` |
| Marco portal | `#4B4D52` / `#34363B` |
| Portales | A `#36DDF4` · B `#FFC93E` · C `#FF7A5C` · D `#3D8BFF` |
| Vallas | `#F28A2E` / `#F8AA58` / `#C9681C`, poste `#40454D` |
| Vegetación | `#7AA33E` `#8FB950` `#5F8A2E`; olivo `#8E9E5C`; flor `#E7A1C6`; lavanda `#9B84D3` |
| HUD | navy `#203149`, papel `#F7F2EA`, verde puntuación `#9BD534` |

## Convenciones UI
Paneles compactos, esquinas 10–22 px, sombra "botón físico" inferior, tipografía del sistema en peso 800–900. HUD superior de 2 filas y toolbar inferior; nunca tapan portales (la cámara encaja el mundo entre ambos y respeta safe areas).

## v0.2 — salto gráfico
- Texturas Canvas 2D generadas al arrancar: bolas de follaje (420 hojas sombreadas, luz arriba-izquierda, flores), sombras suaves radiales, gradientes, grano de piedra en mosaico, iluminación global (sol cálido + viñeta).
- Árboles por lóbulos, olivo plateado, setos en muros, lavanda; resplandor de color de cada portal y halos de farolas.
- Losas con bisel, sombras de muros (sol arriba-izquierda), fachada con sillería, ventanas iluminadas y toldo del café.
- Peatones: 32 variantes (mochila, bandolera, gorra, vestido, calzado), sombreado lateral y sombra suave; escala 1.25.

## Pendiente (M3)
Pulido de copas de árbol y olivo, texturas de fachada más ricas, variantes de peatón con más siluetas (mochilas, vestidos), partículas en llegadas correctas.

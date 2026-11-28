# CROWD CONTROL
## Brief maestro para Claude: estilo 01 aprobado, desarrollo web y publicación en GitHub + Vercel

**Versión:** 2.0  
**Fecha de decisión creativa:** 28 de noviembre de 2026  
**Proyecto:** CROWD CONTROL  
**Plataforma inicial:** web jugable en Safari/Chrome móvil, sin instalar nada  
**Estado:** estilo gráfico elegido. Ya puedes planificar, programar y desplegar una primera versión jugable.  
**Idioma de trabajo:** español.

> **ORDEN PRINCIPAL PARA CLAUDE:** El usuario ya ha escogido el **ESTILO GRÁFICO 01**. No generes otras tres propuestas ni vuelvas a solicitar la elección estética. Utiliza la **imagen adjunta** como referencia visual principal, diseña la arquitectura, crea un nuevo repositorio de trabajo (sin alterar el prototipo anterior), conecta ese repositorio con Vercel y entrega una URL **realmente jugable desde el iPhone**. Trabaja por entregas funcionales, valida y corrige los errores antes de declarar cada hito terminado.

---

# 01. LA IMAGEN ELEGIDA ES LA REFERENCIA OBLIGATORIA

![CROWD CONTROL: estilo gráfico 01 elegido](referencias/CROWD_CONTROL_ESTILO_01_REFERENCIA.png)

**Archivo incluido en este paquete:** `referencias/CROWD_CONTROL_ESTILO_01_REFERENCIA.png`.

La imagen corresponde a la **primera propuesta gráfica mostrada al usuario**. Aunque en conversaciones anteriores existían nombres como *Architectural Clean*, *Stylized Diorama* y *Graphic Arcade*, **lo que manda ahora es la imagen número 1 adjunta, no la etiqueta histórica de aquella comparación**.

### Descripción exacta del estilo

- Vista **cenital oblicua / isométrica estilizada**, de aspecto tridimensional, pero con lectura de videojuego 2D.
- Acabado **arcade premium**: contornos definidos, materiales simples y bien iluminados, cel shading suave, superficies limpias.
- Arquitectura urbana compacta: plaza pavimentada, arcos/portales de acceso, jardineras, fuente, árboles, bancos, farolas y edificaciones perimetrales.
- **Saturación controlada pero viva**: cian eléctrico, magenta, naranja, amarillo y verdes luminosos sobre un pavimento de piedra clara.
- Peatones pequeños, reconocibles desde lejos, con siluetas diferenciables y vestimenta variada.
- Barreras modulares naranja/amarillo claramente físicas y flechas azules luminosas, claramente informativas.
- Sombras suaves y coherentes, volumen perceptible, una estética comercial alegre y cuidada; NO fotorrealismo, NO low-poly genérico y NO pixel art.
- Cada detalle debe priorizar la legibilidad de cientos de agentes sobre el fondo.

### Paleta inicial orientativa (refinar al generar assets)

| Uso | Referencia sugerida | Aplicación |
| --- | --- | --- |
| Pavimento | `#E8C7BD` / `#F1D9CC` | Base neutra y luminosa |
| Contraste oscuro | `#203149` | Bordes, HUD y detalles |
| Cian | `#36DDF4` | Flechas, feedback de ruta |
| Magenta | `#E735B6` | Identidad de puerta / acentos |
| Naranja | `#FF951C` | Barreras, señales de riesgo |
| Amarillo | `#FFD23E` | Accesos y objetivos secundarios |
| Verde | `#9BD534` | Vegetación y feedback positivo |

**No reinterpretes esta referencia como un fondo fotográfico.** Conserva su proporción de caricatura estilizada, su lenguaje de formas y la claridad de los objetos.

## 01.1. Diferencia entre concept art y assets jugables

La imagen muestra **peatones, flechas y barreras ya dibujados**. Es una referencia de estilo, no una imagen que debamos pegar intacta debajo de la simulación, porque duplicaría personas, señales y obstáculos.

Hay que producir **capas independientes**:

1. **Environment limpio:** plaza, pavimento, arquitectura, vegetación, fuente y obstáculos fijos. **Sin peatones, sin flechas de jugador, sin barreras editables ni UI integrada.**
2. **Objetos fijos de gameplay:** fuente, jardineras, mobiliario. Deben tener geometría de colisión coincidente con el arte.
3. **Puertas:** cuatro accesos reales, visualmente integrados, siempre visibles y con zonas de aproximacion amplias. Los colores identifican puertas, **no** que sean correctas.
4. **Agentes:** sprites/atlas con variacion de ropa, cuerpo, cabeza, color y orientación; animacion legible.
5. **Herramientas dinamicas:** barreras, flechas, previsualizaciones y radios de influencia.
6. **UI/HUD:** capa separada de la escena; se adapta al iPhone sin tapar puertas.

Si la imagen elegida no puede convertirse automáticamente en arte limpio fiel, **reconstruye un escenario nuevo inspirandote en sus formas**, no recortes los personajes ni tapes sus rastros con parches. El arte tiene que estar construido para la navegación real.

---

# 02. VISION DEL VIDEOJUEGO

**CROWD CONTROL** es un puzzle táctico en el que el jugador **no controla directamente a las personas**. Controla el entorno y las señales que las personas interpretan.

**Fantasia de juego:** con tres barreras y unas pocas flechas, transformar una multitud aparentemente caotica en flujos ordenados que llegan a una única salida correcta.

**Bucle central:** observar el mapa -> planificar -> colocar barreras/flechas -> Play -> observar el flujo -> corregir -> obtener nota sobre 10 -> reintentar para mejorar.

**La regla irrenunciable:** ninguna herramienta debe permitir seleccionar un peaton y moverlo manualmente. El jugador dirige **condiciones**, no individuos.

### MVP que hay que construir

- 1 nivel totalmente jugable: **Plaza** (el de la imagen).
- 4 puertas: **A, B, C, D**; solo **1 correcta** por partida.
- Una multitud de referencia de **400 personas en total**, que aparecen en oleadas (no necesariamente 400 simultaneamente).
- Sin influencia del jugador, las preferencias iniciales de los peatones se reparten **aproximadamente 25 % hacia cada puerta**. Debe depender de una semilla reproducible para QA.
- Herramientas: **Barrera**, **Flecha de dirección** y **Borrar**.
- Inventario inicial recomendado: **3 barreras + 3 flechas**; fácilmente configurable por nivel.
- Puntuacion sencilla **0.0 a 10.0** calculada solo con los aciertos, inicialmente.
- Play/Pause, Reset, reintento, pantalla final y selector de nivel preparado para crecer.
- Navegacion robusta: sin atravesar objetos, sin rincones sin salida, sin teleport visible.
- Experiencia táctil real en Safari móvil.

### Resultado de referencia

`score = round((personas_que_llegan_a_puerta_correcta / personas_totales_del_nivel) * 100) / 10`

Ejemplos: `100/400 = 2.5`, `200/400 = 5.0`, `300/400 = 7.5`, `400/400 = 10.0`.

Las personas que llegan a una salida incorrecta **se pierden para esa ronda**. Una persona no puede contar dos veces. Si se termina el tiempo, los no resueltos no dan puntos; el panel final desglosa correctos, incorrectos y pendientes.

**No introducir por defecto bonus por tiempo ni densidad en la nota principal**, porque ocultarian la regla central. Esas métricas pueden mostrarse como estadisticas o convertirse después en modificadores de dificultad.

---

# 03. ESCENARIOS: NAVEGABLES ANTES QUE BONITOS

En cada mapa debe existir **una representacion de navegación independiente del fondo**. El escenario del concepto tiene cuatro salidas visibles en el perímetro y una fuente central; conservar esa identidad sin copiar literalmente sus perspectivas si dificultan el movimiento.

## 03.1. Plaza 01: vertical slice

- Amplia plaza de piedra clara con fuente circular en la zona central.
- Cuatro puertas perimetrales en posiciones comparables a la imagen: **dos superiores y dos inferiores/laterales**, procurando que todas sean visibles con la cámara principal.
- Jardineras, bancos, árboles y módulos de mobiliario como obstáculos fijos con colisiones exactas.
- Varias rutas alternativas hacia cada puerta; pasillos generosos y sin bolsillos donde un agente quede atrapado.
- Al menos dos estrategias posibles con combinaciones de flechas y barreras.
- Area de spawn suficientemente despejada para las oleadas y para poder leer las decisiones iniciales de la multitud.
- Dos capas de profundidad visual: suelo y objetos con sombra; peatones se dibujan con orden correcto respecto a los objetos.

**No copies la composicion completa como textura de suelo**. El render debe tener elementos interactivos independientes, una capa geométrica y un fondo limpio.

## 03.2. Especificacion de geometría

Cada nivel define, en JSON o TypeScript tipado:

- `id`, `name`, `image`, `viewport`, `worldBounds`;
- `walkablePolygons`, `obstacles` (rect, círculo, polígono), `decorations`;
- `exits[4]` con coordenadas reales, orientación, anchura y área de llegada;
- `spawnZones[]`;
- `waves[]`;
- `correctExit` fijo para tutorial / configurable o aleatorio para rondas posteriores;
- `toolBudget` y reglas de cada nivel.

**Ejemplo orientativo**, a completar con coordenadas válidas de verdad:

```json
{
  "id": "plaza_01",
  "name": "Plaza",
  "worldSize": {"width": 960, "height": 1240},
  "environment": "assets/levels/plaza-01/environment.webp",
  "collision": {"walkable": [], "obstacles": []},
  "exits": [
    {"id": "A", "side": "top-left", "position": [180, 90], "width": 94},
    {"id": "B", "side": "top-right", "position": [780, 90], "width": 94},
    {"id": "C", "side": "bottom-left", "position": [180, 1140], "width": 94},
    {"id": "D", "side": "bottom-right", "position": [780, 1140], "width": 94}
  ],
  "spawnZones": [],
  "waves": [
    {"start": 0, "count": 70, "duration": 8},
    {"start": 22, "count": 90, "duration": 10},
    {"start": 48, "count": 110, "duration": 12},
    {"start": 78, "count": 130, "duration": 14}
  ],
  "toolBudget": {"barriers": 3, "arrows": 3},
  "objective": {"kind": "correct_exit", "exitId": "A"}
}
```

**Advertencia:** el esquema es un contrato inicial, **no un mapa geométrico aprobado**. Las colisiones y los puntos de spawn requieren configuración efectiva y tests. La proporción vertical del mundo es una sugerencia visual, no una obligación de deformar la imagen o los recorridos.

## 03.3. Siguientes tres mapas (tras Plaza validada)

1. **Estacion:** hall amplio, zonas de espera, islas de información, cuatro accesos.
2. **Aeropuerto:** terminal, islas de mostradores y asientos; rutas abiertas.
3. **Museo / patio monumental:** esculturas, parterres y fuente; recorridos más sinuosos.

Todos comparten motor; solo cambian datos, arte, obstáculos, spawn, reglas y dificultad. No desarrollar tres escenas adicionales antes de que Plaza pase el QA básico.

---

# 04. GAMEPLAY: HERRAMIENTAS Y AGENTES

## 04.1. BARRERA

- Seleccionar herramienta y **arrastrar de inicio a final**.
- Previsualizar longitud y validez; roja si colisiona con una puerta o provoca un bloqueo invalido.
- Tiene grosor real, se refleja en el sistema de navegación y **obliga a recalcular las rutas** de los agentes afectados.
- Impedir que todas las puertas queden inaccesibles o que la barrera se coloque fuera del escenario.
- La barrera es un **objeto movible/editable**, no una marca pintada en el fondo.

## 04.2. FLECHA DIRECCIONAL

- Un boton con icono **de flecha**, no un boton `Salida A`/`Salida B`.
- Al arrastrar, el usuario crea una flecha orientada según la dirección del gesto.
- Debe influir a los agentes que pasen por una **zona circular de proximidad** ajustable al mapa (valor inicial orientativo: 130-160 unidades del mundo).
- Mayor efecto cerca del centro de la flecha; respuesta atenuada a mayor distancia; algunos peatones pueden ignorarla.
- Al interpretarla, el agente debe considerar la dirección y seleccionar una **ruta/salida alcanzable** coherente; la nueva decisión no debe revertirse inmediatamente fuera del radio.
- Evitar oscilaciones por cambios continuos de destino (histeresis/cooldown para reconsiderar).
- Mostrar el radio como feedback sutil solo al seleccionar/editar la flecha, no inundar la pantalla.

## 04.3. BORRAR

- Tocar cerca de un objeto del jugador para eliminarlo.
- Hit áreas generosas para iPhone.
- Se actualiza el presupuesto de herramientas disponible y el campo de navegación.

## 04.4. COMPORTAMIENTO DE LOS AGENTES

- Nacen de spawn zones con preferencias de puerta repartidas equitativamente al inicio.
- Caminan con velocidad ligeramente variable y orientación animada.
- Siguen navegación global hacia un objetivo, aplicando avoidance local respecto a paredes, barreras, objetos y otros peatones.
- Interpretan flechas dentro del radio, con `compliance` y retardo de decisión.
- No atraviesan objetos ni se encallan sistemáticamente en esquinas o espacios estrechos.
- Al llegar a una puerta desaparecen por la entrada/salida correcta con feedback breve, y se contabilizan una sola vez.

---

# 05. MOTOR Y TECNOLOGIA: PROPUESTA TECNICA, NO DOGMA

Claude debe comparar brevemente opciones reales para **web en iPhone Safari**. Recomendacion inicial:

**TypeScript + Vite + PixiJS 8 (renderer WebGL) + simulación propia desacoplada**, porque ofrece buen batching de sprites, renderizado 2D acelerado, cargas ligeras y deployment estático directo en Vercel.

Compara esta base con Phaser y Canvas 2D y justifica la elección final. WebGPU no debe ser requisito porque Safari móvil es la prioridad. No usar motor 3D pesado solo para imitar la apariencia de la imagen; la proyección isométrica/oblicua puede simularse en un renderer 2D con sprites y capas. **Separar coordenadas de simulación del aspecto visual** para que colisiones, hit tests y rutas coincidan.

### Arquitectura requerida

```text
src/
  core/             # game loop, estado, reloj, seed
  simulation/       # agents, waves, decisions, exit logic
  navigation/       # flow fields, obstacle map, path checks
  movement/         # separation, steering, wall collision, anti-stuck
  tools/            # barriers, arrows, eraser
  levels/           # schemas, validation, Plaza/otros
  render/           # stage, camera, sprite batching, world layers
  ui/               # HUD, toolbar, pause, result, level selection
  debug/            # nav grid, path costs, collision, heatmap, stuck
  persistence/      # best scores, options
public/assets/      # referencias + environment + sprites + icons
specs/              # design and engineering docs
scripts/            # simulation/regression tests
```

### Navegacion y rendimiento

- **Navegacion global:** evaluar flow fields o Dijkstra por cada salida; cachear resultados y recalcular cuando cambia un obstaculo/barrera relevante.
- **Navegacion local:** separacion con spatial hash/uniform grid + steering con wall sliding y evitacion de agentes.
- **Fixed timestep** para la simulación (por ejemplo 30 o 60 Hz), render desacoplado; compatibilidad con 1x/2x/4x sin cambiar reglas por frame rate.
- **Seed reproducible** para comparar un mismo escenario antes/después de modificar una flecha.
- **Stuck detection:** medir falta de progreso, buscar alternativa local, evitar rescates que atraviesen barreras o teletransportes visibles.
- **Objetivo:** movimiento fluido de 400 agentes totales por partida; deseable 60 fps y aceptable 30 fps estables en iPhone moderno. Medir, no suponer.
- **No** crear 400 elementos DOM/React; usar sprites batched con variaciones de ropa.
- **Workers** solo si los benchmarks muestran necesidad.

---

# 06. EXPERIENCIA DE USUARIO EN IPHONE

El usuario quiere pulsar una **URL y jugar directamente**, sin Expo Go, TestFlight ni Apple Developer.

- **Portrait-first** (la referencia es vertical), con adaptación cuidada a landscape, tablet y escritorio. Si la decisión de cámara cambia, justificarla y no deformar el escenario.
- Escalar correctamente el mundo; mantener aspecto y profundidad de la escena. Aplicar la transformación inversa al touch.
- **Vista de las cuatro puertas** siempre legibles, sin que el HUD las tape. Disenar safe áreas para notch/Dynamic Island y barra de gesto.
- HUD compacto: **nivel**, `OBJETIVO: SALIDA X`, `CORRECTOS`, `PUNTOS / 10`, `OLEADA` y `TIEMPO`.
- Toolbar inferior o lateral: botones grandes **Barrera**, **Flecha**, **Borrar**, con cantidades restantes.
- Play, Pause, Reset; Retry inmediato; Speed x1/x2/x4 preferiblemente como controles secundarios.
- Mostrar un contador y un breve feedback al llegar a cada puerta. No crear cientos de etiquetas flotantes.
- Evitar scroll accidental mientras el jugador arrastra, `touch-action: none` en el área jugable, pointer capture y cancelacion robusta del gesto.
- Mostrar pantalla de resultados con nota sobre 10, correctos, incorrectos, sin resolver, tiempo y botones **REINTENTAR** y **SIGUIENTE**.
- PWA instalable **opcional después del MVP**, manteniendo el enlace web como via principal de acceso.

### UI visual

La UI debe ser coherente con el estilo 01, pero sin entorpecer: paneles compactos, esquinas moderadamente redondeadas, buen contraste, contorno limpio, microanimaciones discretas. El usuario no quiere una interfaz generica de dashboard ni un HUD que tape media plaza.

---

# 07. GITHUB: CONECTATE Y CREA EL PROYECTO REAL

**Esto es una instruccion de accion, no una propuesta teórica.** Una vez revisado el brief y elegido el stack, utiliza tus herramientas reales para crear/editar el código en GitHub.

1. Detecta si **GitHub esta conectado a tu entorno de Claude** (integración autorizada, MCP o herramienta de trabajo). **No presupongas que una conexion disponible en otra aplicación se hereda automáticamente.**
2. Inspecciona el usuario/organizacion y permisos disponibles. Revisa el repositorio histórico `paulider/crowdtest` **solo como referencia**, sin modificarlo.
3. **Crea un repositorio nuevo privado**, nombre sugerido: `paulider/crowd-control-game`. Si existe, revisalo primero y no sobreescribas nada sin identificar su estado.
4. Crea scaffold de app, `package.json`, `vite.config.ts`, `tsconfig`, `.gitignore`, carpeta de assets, tests y README.
5. Crea una rama `main` estable y commits funcionales, claros y pequeños. Para cambios relevantes, rama de trabajo + PR / revisión si el entorno lo facilita.
6. Registra en el repositorio la imagen de referencia dentro de `docs/references/`; **mantenerla fuera del bundle final** si no se utiliza en runtime.
7. Añade scripts reproducibles: `dev`, `build`, `typecheck` y `test`. Haz que el build sea estático salvo necesidad real de servidor.
8. **Ejecuta tests y build** antes de publicar cada hito; muestra SHA del commit, archivos modificados y errores detectados/corregidos.
9. No subas tokens, contraseñas, `.env` con secretos o claves. Usa accesos autorizados del proveedor y variables seguras.

**Si GitHub no esta conectado:** solicita al usuario una única autorización concreta desde la interfaz de Claude, o usa git/CLI con las credenciales del entorno si están disponibles y autorizadas. **No pidas al usuario pegar un token personal en el chat.** Si careces realmente de capacidad de escritura, crea un ZIP de código listo para importar, explica el bloqueo y no afirmes que has hecho un push.

---

# 08. VERCEL: CONECTATE, VINCULA EL REPO Y PUBLICA URL MOVIL

El despliegue debe ser una **web estática jugable**, no un binario nativo.

### Procedimiento preferido

1. Comprueba si **Vercel esta conectado** al entorno de Claude (integración/MCP autorizada) y que tienes permiso sobre el team correcto.
2. Crea un **proyecto Vercel nuevo** llamado `crowd-control-game`, separado de los proyectos ya existentes.
3. Selecciona **Import Git Repository** y vincula `paulider/crowd-control-game` con la integración GitHub autorizada. Si el repositorio privado no aparece, revisa los permisos de instalación de GitHub para Vercel.
4. Configura Vercel para el stack real. Si se usa Vite:
   - Framework Preset: **Vite**.
   - Install Command: `npm ci` (si hay `package-lock.json` actualizado).
   - Build Command: `npm run build`.
   - Output Directory: `dist`.
   - Root Directory: `./` si la app esta en la raiz; adapta si se organiza en subcarpeta.
   - Production Branch: **`main`**.
5. Comprueba que la integración Git genera **Preview deployments** en ramas/PR y **Production** desde `main`.
6. Ejecuta el primer despliegue. Verifica que termina en estado **READY** y toma la URL exacta proporcionada por Vercel.
7. Abre la URL publicada y verifica respuesta HTTP, carga real de CSS/JS/fondos/sprites y ausencia de errores evidentes de runtime.
8. Comprueba que el proyecto **no exige login** para jugar desde iPhone. Si Deployment Protection esta activada, revisa el ajuste de acceso de la URL de prueba sin exponer secretos.
9. Entrega al usuario un **enlace HTTPS real y clicable**. Debe abrir directamente la pantalla del juego; un enlace a GitHub, Vercel Dashboard o a un preview privado **no satisface** el objetivo.
10. Tras cambios aprobados: push a GitHub -> build automatico Vercel -> validación del deployment -> enlace actualizado.

### Verificacion mínima obligatoria

```text
Repositorio: <owner/repo>
Rama: main
Commit: <SHA real>
Vercel project: <nombre real>
Deployment: <ID real>
Estado: READY | ERROR | BUILDING
URL pública: https://<url-verificada>
Pruebas: build / runtime / assets / controles / simulación
Pendiente: pruebas en Safari iPhone físico, si aún no hay evidencia
```

**No inventes una URL ni declares probado Safari físico** si solo has verificado HTTP, Playwright de escritorio o logs.

### Fallback si no tienes integración Vercel

- Si puedes construir el proyecto pero no desplegar con integración, prepara el repo completo y proporciona el **único paso humano imprescindible**: abrir Vercel, importar el repo de GitHub y autorizar la vinculacion.
- Si se requiere una autorización, pide solo esa autorización especifica. No pedir contraseñas o tokens en el chat.
- **Evita de entrada GitHub Actions para desplegar**: la integración GitHub -> Vercel es más simple para este proyecto. Configura CI adicional solo para tests si aporta valor.

### No tocar los prototipos históricos

Los antiguos `paulider/crowdtest`, su versión HTML y `https://crowdtest-tau.vercel.app` **deben permanecer intactos**. No reconfigurar ni sobrescribir sus proyectos, aliases o deploys.

---

# 09. ORDEN DE CONSTRUCCION: ENTREGAS REALES

**No esperes a crear un juego completo para entregar la primera URL.** Publica una versión simple pero funcional y ampliala.

| Hito | Alcance | Resultado tangible |
| --- | --- | --- |
| **M0 — Setup** | Elegir stack, GitHub nuevo, Vercel nuevo, deploy inicial | URL con pantalla inicial + arte de prueba |
| **M1 — Plaza jugable** | 4 salidas, personas, oleadas, score, botones, collision data | Primera ronda completa desde iPhone |
| **M2 — Herramientas** | Barreras arrastrables, flechas de influencia, borrar, recomputar rutas | El jugador cambia de verdad el flujo |
| **M3 — Arte 01** | Environment limpio basado en la imagen, sprites animados, HUD final, efectos | La demo se reconoce visualmente como estilo 01 |
| **M4 — Robustez** | Anti-stuck, simulación reproducible, rendimiento, pruebas táctiles | Plaza validada; errores y métricas documentados |
| **M5 — Otros mapas** | Estacion, Aeropuerto y Museo, data-driven | Selector con 4 escenas navegables |
| **M6 — Progresion** | Tutorial corto, guardado local, resultados, balance y polish | MVP de juego casual |

**Prioridad:** hacer que la Plaza sea *realmente divertida y navegable*, no sumar escenas que parezcan bonitas pero no funcionen.

En cada hito entrega:

- URL de preview o producción **real**;
- commit y estado del build;
- funcionalidades que si funcionan;
- pruebas ejecutadas;
- limites observados;
- siguiente paso dentro del alcance.

---

# 10. PRUEBAS Y CRITERIOS DE ACEPTACION

## 10.1. Pruebas de navegación

- Verifica que desde cada spawn existe una ruta hacia las cuatro salidas operativas.
- Verifica que las zonas de aproximacion a puertas son libres, y que las puertas tienen hitboxes reales.
- Simula **400 agentes** con semilla fija y sin herramientas; todos deben avanzar hacia salidas alcanzables.
- Repite con barreras: deben recalcular la ruta y no atravesar la colisión.
- Prueba flechas en al menos ocho orientaciones; su influencia sobre la distribucion de salidas debe ser medible.
- Monitoriza `stuck>2s`, `stuck>5s`, recuperaciones y agentes que nunca terminan.
- Prohibido resolver fallos visibles con teletransportes regulares.
- Verifica que diez rondas de Retry no acumulan agentes, timers, animaciones ni memory leaks.

## 10.2. QA mobile

- iPhone Safari: orientación, safe área, tamaño de botones, no scroll al arrastrar, precision de gestos, cambio de herramienta.
- Mantener aspect ratio; ningún elemento 3D ficticio debe bloquear una ruta aparentemente libre.
- Indicadores de puerta legibles sin saturar la pantalla.
- Comprobar visualmente que las flechas/barreras se dibujan **bajo o sobre los sprites** donde corresponda, sin romper la profundidad.
- Cargar con red móvil y cache vacia; comprobar assets y tiempos de carga.
- HUD visible sin tapar campo de juego ni partes esenciales.

## 10.3. Objetivos de calidad

- 60 fps deseables / 30 fps estables aceptables durante los picos en un iPhone moderno, a medir en dispositivo.
- Una ronda jugable de entre 1 y 4 minutos.
- Ningun agente atrapado permanentemente por fallos de ruta.
- Puntuacion correcta y sin dobles conteos.
- Escenario limpio con cuatro accesos, espacio amplio y decisiones tacticas comprensibles.
- La apariencia se parece **claramente al estilo de la imagen 01**.

---

# 11. ENTREGABLES A GUARDAR EN GITHUB

```text
crowd-control-game/
  docs/
    references/
      CROWD_CONTROL_ESTILO_01_REFERENCIA.png
    GAME_DESIGN.md
    ART_DIRECTION_STYLE_01.md
    TECH_ARCHITECTURE.md
    LEVEL_SPEC.md
    QA_RESULTS.md
  public/
    assets/
      levels/plaza-01/
      characters/
      tools/
      ui/
  src/
    core/
    simulation/
    navigation/
    movement/
    tools/
    levels/
    render/
    ui/
    debug/
  tests/
  package.json
  package-lock.json
  vite.config.ts
  tsconfig.json
  index.html
  README.md
```

Contenido mínimo de los documentos:

- `GAME_DESIGN.md`: bucle jugable, 4 puertas, scoring, herramientas, tutorial, balance.
- `ART_DIRECTION_STYLE_01.md`: despiece de la imagen elegida, paleta, profundidad, sprites, sombras, puertas, iconos y convenciones.
- `TECH_ARCHITECTURE.md`: stack, estructura, loop, navegación, colisiones, decisiones y rendering.
- `LEVEL_SPEC.md`: JSON de niveles, geometría, spawns, salidas y condiciones de navegabilidad.
- `QA_RESULTS.md`: resultados verificables con seed, número de agentes, bloqueos, duracion, fps y limitaciones.
- `README.md`: como ejecutar, construir, probar y desplegar; no asumir que el usuario dispone de Mac ni configuración local.

---

# 12. COMPORTAMIENTO QUE ESPERO DE CLAUDE

- **Se autonomo** en decisiones técnicas menores. Documenta los tradeoffs y avanza con un prototipo funcional.
- **Respeta literalmente el estilo 01 escogido**, no crees nuevos estilos alternativos salvo solicitud posterior.
- **Conectate realmente** a GitHub y Vercel mediante herramientas autorizadas y verifica permisos antes de escribir.
- **Crea una web jugable**, no una imagen que finja ser un juego.
- **No confundas render gráfico con navegación jugable.** El nivel necesita datos de colisión y agentes reales.
- Si falla un build o un deploy, diagnostica el error, corrige la causa y repite los tests.
- Evita crear una arquitectura sobredimensionada: sin backend, logins, multiplayer ni monetizacion para este primer alcance.
- Comunica resultados con hechos: nombre de repo, SHA de commit, estado de Vercel, URL comprobada y pruebas reales.
- El desarrollo puede continuar por iteraciones pero **cada respuesta debe dejar entregables verificables**; no prometas trabajo en segundo plano.

---

# 13. PRIMERA ORDEN: EMPIEZA AHORA

**No crees otras propuestas gráficas. ESTILO 01 APROBADO.**

1. Abre y analiza la imagen de referencia incluida en `referencias/CROWD_CONTROL_ESTILO_01_REFERENCIA.png`.
2. Resume en un máximo de una pagina tu interpretacion visual y tu decisión técnica: PixiJS + Vite u otra alternativa justificada.
3. Verifica las conexiones disponibles con **GitHub** y **Vercel** y el owner/team autorizados.
4. Crea y configura el nuevo proyecto en un repositorio independiente; conserva el prototipo anterior intacto.
5. Publica **M0** en Vercel y entrega el primer enlace accesible desde el móvil.
6. Continua con **M1**: la Plaza con 4 puertas, agentes, oleadas, score y controles reales.
7. Compara las capturas del juego con la imagen elegida; ajusta el lenguaje visual sin perder legibilidad.
8. Tras cada build, reporta exactamente que esta operativo y que falta.

**Resultado esperado:** un **CROWD CONTROL** real, navegable, atractivo, de estilo 01 y disponible mediante una URL de Vercel que pueda abrirse en un iPhone.

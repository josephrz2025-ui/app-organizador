# Organizador personal

App web para organizar el día a día: **rutinas, tareas, metas con fecha límite, inventario y notas**, todo en un solo lugar.
Hecha solo con **HTML, CSS y JavaScript** (sin frameworks ni servidor). Funciona en celular y PC, tiene modo claro y oscuro, y guarda los datos en el navegador.

**Demo en vivo:** [josephrz2025-ui.github.io/app-organizador](https://josephrz2025-ui.github.io/app-organizador/)

![Inicio en PC](capturas/escritorio-inicio.png)

<p>
  <img src="capturas/movil-inicio.png" alt="Inicio en celular" width="250">
  <img src="capturas/movil-rutinas.png" alt="Rutinas en celular" width="250">
  <img src="capturas/movil-tareas-oscuro.png" alt="Tareas en modo oscuro" width="250">
</p>

![Metas en modo oscuro](capturas/escritorio-metas-oscuro.png)

## Qué hace

- **Inicio:** saludo, fecha de hoy y un resumen con las rutinas de hoy, las tareas para hoy o vencidas, las metas más cercanas y lo que se está acabando.
- **Rutinas:** hábitos diarios o de algunos días de la semana. Se marcan como hechas cada día, muestran la racha (veces seguidas) y los últimos 7 días.
- **Tareas:** con proyecto, prioridad (alta, media, baja) y fecha. Se filtran por proyecto y por estado, y las vencidas salen en rojo.
- **Metas:** con fecha límite, porcentaje de avance y días que faltan. La app compara tu avance con el tiempo que ya pasó y te dice si vas **a buen ritmo** o **atrasada**.
- **Inventario:** artículos con cantidad, unidad y un mínimo. Cuando llegan al mínimo salen en "Por acabarse".
- **Notas:** texto libre con buscador.
- **Ajustes:** exportar e importar los datos en un archivo JSON, cargar datos de ejemplo o borrar todo.

## Tecnologías

| Archivo      | Para qué sirve                                                       |
|--------------|----------------------------------------------------------------------|
| `index.html` | La estructura: menú, secciones, ventana para agregar y editar         |
| `styles.css` | El diseño, los colores (claro y oscuro) y la versión para celular     |
| `app.js`     | Toda la lógica: guardar, calcular rachas y metas, dibujar cada sección |
| `capturas/`  | Imágenes para este README                                             |

Algunos detalles técnicos que puedes explicar en una entrevista:

- **localStorage** para guardar los datos sin servidor, con validación al cargar y al importar.
- **Delegación de eventos**: un solo `addEventListener` maneja los clics de toda la página.
- **Formularios generados desde una configuración** (`FORMULARIOS` en `app.js`): agregar un campo nuevo es agregar una línea.
- **Navegación con `#hash`** (`#tareas`, `#metas`...), así funcionan el botón de atrás y recargar la página.
- **Seguridad**: todo texto del usuario pasa por la función `esc()` antes de mostrarse, para que nadie pueda meter código con un archivo importado.
- **Fechas en hora local** (no UTC), para que "hoy" sea hoy también en Venezuela.
- **Diseño adaptable**: menú lateral en PC y barra inferior en celular, con CSS Grid y Flexbox.
- **Accesible**: se puede usar con teclado y tiene etiquetas para lectores de pantalla.

## Verla en tu computadora

Haz doble clic en `index.html` y se abre en el navegador. La primera vez muestra datos de ejemplo; puedes borrarlos en **Ajustes → Borrar todo**.

## Publicarla gratis en GitHub Pages

1. En GitHub, toca **+ → New repository**. Nombre: `app-organizador`. Déjalo **Public** y toca **Create repository**.
2. Toca **uploading an existing file** (o **Add file → Upload files**).
3. Arrastra `index.html`, `styles.css`, `app.js`, `README.md` y la carpeta `capturas`. Toca **Commit changes**.
4. Ve a **Settings → Pages**. En **Branch** elige `main` y la carpeta `/ (root)`. Toca **Save**.
5. Espera 1 o 2 minutos y abre `https://josephrz2025-ui.github.io/app-organizador/`.
6. En la página principal del repositorio, toca el engranaje de **About**, pega ese enlace en **Website** y escribe una descripción corta, por ejemplo: *Organizador de rutinas, tareas y metas con fecha límite. HTML, CSS y JavaScript.*

Luego agrega la tarjeta del proyecto en tu portafolio con el enlace a la demo y al repositorio.

## Ideas para próximas versiones

- **Asistente con IA** que cree o cambie tareas y rutinas cuando se lo pidas, como un "Jarvis" personal.
- Recordatorios con notificaciones.
- Instalarla en el celular como app (PWA) y que funcione sin internet.
- Sincronizar entre dispositivos con una cuenta.
- Estadísticas de rutinas por mes.

## Autor

**Jose Rodríguez**, estudiante de Informática en la UBV.

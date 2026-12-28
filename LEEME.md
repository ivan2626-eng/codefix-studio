# CodeFix Studio

Editor de código estilo Visual Studio Code que detecta fallos y ofrece correcciones con un clic, sugerencias de escritura en el panel derecho y exportación a tu IA favorita.

## Cómo abrirlo como aplicación de escritorio

Haz doble clic en el acceso directo **`CodeFix Studio`** que se creó en tu **Escritorio**.
Se abre una ventana de aplicación independiente (sin barra de direcciones ni pestañas), con icono propio, servidor local propio y guardado automático. Al cerrar la ventana se detiene el servidor.

También puedes usar `Abrir CodeFix Studio.bat` dentro de esta carpeta, o abrir `index.html` directamente en el navegador.

### Archivos de la aplicación
- `index.html`, `styles.css`, `app.js`: la interfaz y la lógica.
- `CodeFixStudio.py`: lanzador de escritorio (servidor local + ventana de app).
- `icon.ico`, `icon.png`, `make_icon.py`: icono de la aplicación.
- `Abrir CodeFix Studio.bat`: lanzador alternativo sin consola.
- Acceso directo en el Escritorio: `CodeFix Studio.lnk`.

## Funciones

- **Editor con pestañas y resaltado de sintaxis** para JavaScript, TypeScript, Python, HTML, CSS y JSON.
- **Detección de fallos** (Analizar): errores de sintaxis, llaves/paréntesis sin cerrar, JSON inválido, comparaciones `==`/`!=`, `var`, `console.log`, `print` sin paréntesis, imágenes sin `alt`, metadatos HTML faltantes, etc.
- **Correcciones rápidas**: cada fallo con solución automática aparece en el panel derecho (`Arreglar`) y puedes saltar a la línea del problema.
- **Panel derecho con dos pestañas**:
  - *Sugerencias*: correcciones rápidas y sugerencias de escritura contextuales según el lenguaje y lo que estás escribiendo; haz clic para insertarlas en el cursor.
  - *Vista previa* (también con el botón **Vista previa** de la barra superior): ventana que muestra **lo que se ha creado con el código** en vivo. HTML se renderiza tal cual; CSS se aplica a una página de ejemplo; JavaScript/TypeScript muestran los elementos que crean (canvas, DOM) y la consola; Python muestra la salida de ejecución **y las imágenes/videos que guarde tu código** (detecta archivos PNG/JPG/GIF/WEBP/SVG/MP4 creados durante la ejecución, tanto en la carpeta temporal como en la ruta que imprimas o en la variable de entorno `CF_MEDIA_DIR`); JSON se muestra formateado. Al generar una imagen o un video por texto también se muestran aquí y no son sobrescritos al seguir escribiendo en Python.
- **Botón Ejecutar** (`Ctrl+Enter`): corre el código del editor y muestra la salida en el panel inferior (*Salida*).
  - JavaScript y TypeScript: se ejecutan aislados en el navegador capturando `console.log` y errores.
  - Python: se ejecuta en el equipo mediante el servidor local de la app de escritorio (máximo 8 s).
  - HTML y CSS: se muestra una **vista previa** en vivo.
  - JSON: se valida y muestra un resumen formateado.
- **Escribe y convierte a código** (pestaña del panel inferior): introduce en el mismo cuadro lo que quieres y pulsa:
  - **Convertir a código** (`Ctrl+Enter`): genera código en el lenguaje activo (*«imprimir los pares del 1 al 10»*, *«crear una función que sume dos números»*); puedes insertarlo, reemplazar el editor o enviar la descripción a tu IA favorita.
  - **Generar imagen**: genera una imagen con tu descripción, la muestra en la vista previa derecha y **abre automáticamente un visor ampliado del archivo**. Desde el visor puedes pulsar **Abrir archivo en Windows** (Fotos o aplicación predeterminada), **Abrir en pestaña**, **Descargar** o cerrar; también está el botón **Copiar ruta** en el panel inferior.
  - **Generar video**: genera un video animado, lo reproduce en la vista previa derecha y abre el visor del archivo con las mismas opciones.
  - También hay ejemplos rápidos con el tipo de resultado (código, imagen, video). Si el servicio en línea falla, se genera una versión local sin conexión (imagen procedural y video animado con ffmpeg). Los archivos quedan en `%LOCALAPPDATA%\CodeFixStudio\generated`.
- **Exportar a tu IA favorita**: ChatGPT, Claude, Gemini o GitHub Copilot. Genera un paquete con tu instrucción, nombre/lenguaje del archivo, lista de fallos y el código; lo copia al portapapeles y abre la plataforma.
- **Tema oscuro / claro** con un botón en la barra superior.
- **Búsqueda dual**: en el código del archivo actual (con lista de coincidencias y salto a línea) o en el navegador (Google) desde la barra superior.
- **Atajos**: `Ctrl+Enter` ejecuta el código, `Ctrl+F` busca en el archivo, `Ctrl+S` guarda en el navegador, `Tab` inserta 2 espacios, `Esc` cierra ventanas.
- **Configuración rápida**: tamaño de fuente, ajuste de línea, análisis automático y visibilidad de sugerencias.

Todo se guarda automáticamente en `localStorage` del navegador.

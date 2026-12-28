# CodeFix Studio

Editor de código estilo Visual Studio Code que **detecta fallos y te ofrece opciones para arreglarlos**, ejecuta tu código, convierte descripciones en español a código, **genera imágenes y videos desde el mismo cuadro de texto** y exporta tu trabajo a tu IA favorita. Funciona dentro de una ventana de aplicación de escritorio en Windows, sin instalaciones complejas.

> **Descarga pública y gratuita:** cualquier persona puede descargarlo desde este repositorio, sin cuenta de GitHub ni conocimientos de programación.

## ↓ Cómo descargarlo (para todo el mundo)

1. Entra a **https://github.com/ivan2626-eng/codefix-studio**
2. Pulsa el botón verde **`<> Code`** → **Download ZIP**.
   - También puedes descargar directamente: [codefix-studio-main.zip](https://github.com/ivan2626-eng/codefix-studio/archive/refs/heads/main.zip)
   - O descargar el paquete listo para usar desde la pestaña **[Releases](https://github.com/ivan2626-eng/codefix-studio/releases)**.
3. Descomprime la carpeta en cualquier lugar (por ejemplo tu Escritorio).
4. Abre la carpeta y haz doble clic en **`Abrir CodeFix Studio.bat`** (o en `index.html` para usar el navegador).

> En Windows, si prefieres acceso directo con icono propio: crea un acceso directo a `Abrir CodeFix Studio.bat` y asígnale `icon.ico`.

### Requisitos
- Windows 10/11 con **Microsoft Edge** (incluido en Windows).
- **Python 3** con Pillow (`pip install pillow`) para ejecutar Python, generar imágenes y videos.
- **ffmpeg** (opcional): si está instalado, crea videos animados en local cuando el servicio en línea no esté disponible; si no, la app intentará generar el video con el servicio en línea.

## ✨ Funciones

- **Analizar**: detecta errores de sintaxis, llaves/paréntesis sin cerrar, JSON inválido, comparaciones `==` en vez de `===`, `var`, `console.log`, `print` sin paréntesis, imágenes sin `alt`, metadatos HTML faltantes y más.
- **Correcciones rápidas**: cada fallo con solución automática aparece en el panel derecho con el botón **Arreglar** o **Ir a la línea**.
- **Sugerencias de escritura** (panel derecho, pestaña *Sugerencias*): fragmentos de código contextuales que se insertan con un clic en el cursor.
- **Ventana de vista previa** (panel derecho, pestaña *Vista previa* o botón **Vista previa** de la barra superior): muestra **lo que crea tu código** en vivo mientras escribes o al pulsar *Ejecutar* — páginas HTML, estilos CSS, resultados visuales y consola de JavaScript/TypeScript, salida de Python y JSON formateado. **Si tu código Python guarda una imagen o un video** (con Pillow, matplotlib, etc.), la app lo detecta, lo conserva, lo muestra en la vista previa y abre el visor del archivo. También aparecen aquí las imágenes y los videos generados por texto, sin que la vista previa de Python los sobrescriba.
- **Ejecutar** (`Ctrl+Enter`): corre el código y muestra la salida en el panel inferior. JavaScript/TypeScript se ejecutan aislados en el navegador; Python se ejecuta en tu equipo; HTML y CSS muestran vista previa en vivo; JSON se valida y formatea.
- **Escribe y convierte a código** (pestaña inferior): escribe en español lo que quieres en un único cuadro y elige qué hacer:
  - **Convertir a código** (`Ctrl+Enter`): genera código en el lenguaje activo (*«imprimir los pares del 1 al 10»*, *«crear una función que sume dos números»*...), listo para insertar o reemplazar.
  - **Generar imagen**: crea una imagen a partir de tu descripción (*«un gato astronauta en el espacio»*) y **abre automáticamente el archivo en un visor ampliado**, además de mostrarlo en la vista previa derecha. Puedes abrirlo con la aplicación predeterminada de Windows, en una pestaña, descargarlo o copiar su ruta.
  - **Generar video**: crea un video animado a partir de tu descripción (*«una ciudad futurista de noche con luces neón»*) y lo abre en el mismo visor con reproductor, descarga y apertura en Windows.
  - Si el servicio en línea no está disponible, la app genera arte y videos animados localmente sin conexión. Los archivos se guardan en `%LOCALAPPDATA%\CodeFixStudio\generated`.
- **Exportar a tu IA favorita**: ChatGPT, Claude, Gemini o GitHub Copilot, con prompt, nombre de archivo, lista de fallos y código incluidos.
- **Varios lenguajes**: JavaScript, TypeScript, Python, HTML, CSS y JSON, con resaltado de sintaxis y pestañas de archivos.
- **Tema oscuro / claro**, búsqueda en el código y en el navegador, guardado automático en el navegador y configuración rápida.

## ⌨️ Atajos
| Atajo | Acción |
| --- | --- |
| `Ctrl+Enter` | Ejecutar código |
| `Ctrl+F` | Buscar en el archivo |
| `Ctrl+S` | Guardar en el navegador |
| `Tab` | Insertar 2 espacios |
| `Esc` | Cerrar ventanas |

## ❤️ Donaciones

Si CodeFix Studio te ha resultado útil, puedes apoyar el proyecto con una donación escaneando este código QR (Bitcoin):

![Código QR de donaciones Bitcoin](donate-qr-bitcoin.png)

¡Gracias por apoyar el desarrollo!

---

*Licencia: libre para uso personal y educativo.*

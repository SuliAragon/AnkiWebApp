# Mazo

Generador de tarjetas básicas para Anki. Crea, previsualiza y edita preguntas y respuestas, añade etiquetas y descarga el mazo para Anki o en PDF. La web guarda los borradores y las tarjetas en el navegador.

## Desarrollo local

Puedes abrir `index.html` directamente para probar la web. Para trabajar con una URL local y usar el almacenamiento del navegador de forma consistente, sirve la carpeta con Python 3 y abre http://127.0.0.1:8000.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

## GitHub Pages

1. Sube el contenido de esta carpeta, incluido `.nojekyll`, a la rama `main` de tu repositorio.
2. Abre **Settings → Pages** y elige **Deploy from a branch**.
3. Selecciona **main** y **/(root)** y guarda. GitHub mostrará la URL cuando termine el despliegue.

La web usa rutas relativas y puede publicarse en una URL como `https://usuario.github.io/repositorio/`.

## Importar el mazo

1. Pulsa **Descargar para Anki**.
2. En Anki de escritorio, abre **Archivo → Importar** y selecciona el `.txt` descargado.
3. Selecciona el tipo de nota **Básica** y revisa que **Pregunta** y **Respuesta** queden asignadas a **Anverso** y **Reverso**.
4. Revisa la previsualización y pulsa **Importar**.

El archivo es texto UTF-8 con campos separados por tabulaciones y cabeceras que Anki reconoce a partir de la versión 2.1.54. Incluye el nombre del mazo y las etiquetas. Anki usa el primer campo para detectar duplicados, así que conviene revisar esa opción de importación si varias tarjetas comparten la misma pregunta o si vuelves a importar el archivo.

[Manual de importación de Anki](https://docs.ankiweb.net/manual/importing/text-files)

## Guardar el mazo en PDF

Pulsa **Descargar PDF** para guardar las preguntas, respuestas y etiquetas de todas las tarjetas del mazo. El PDF se genera en el navegador y tiene páginas A4. Las páginas se guardan como imágenes para usar las fuentes del navegador.

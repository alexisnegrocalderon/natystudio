# Plan: Aula online del curso (pendiente de iniciar)

Estado: **análisis y decisiones**. No hay código todavía.

## Material actual (Drive: "Material para alumnas")

| Carpeta | Contenido | Destino en la plataforma |
|---|---|---|
| ✨ Práctica de pulso · Suelta tu mano | PDFs de ejercicios | Taller práctico con rutina guiada por días |
| 1 · Manual del curso | PDF | Lecciones web por capítulo + PDF descargable |
| 2 · Documentos clínicos para imprimir | PDFs | "Kit profesional": cada documento con explicación de cuándo usarlo |
| 3 · Videos demostrativos | 8–10 videos | Insertados en la lección que corresponde, reproductor protegido |
| 4 · Examen final | Google Form | Examen integrado en el aula |

## Decisiones tomadas

- **Recorrido:** configurable por Naty desde el admin (ruta guiada / híbrido / biblioteca libre). Valor inicial: híbrido.
- **Manual:** lecciones web por capítulo + PDF como descarga.
- **Práctica de pulso:** rutina guiada por días (hoja del día, temporizador, checklist).
  Opciones extra que decide Naty (activables en admin): trazado interactivo en pantalla, foto con feedback.
- **Cierre:** examen integrado + certificado PDF con QR verificable + insignia para redes + certificado físico (opcional, configurable).

## Principio

Toda decisión que sea de Naty queda como **ajuste en su panel**, no en el código:
modo de recorrido, módulos extra de pulso, nota mínima del examen, certificado físico on/off y su costo.

## Acceso solo para compradoras

1. Compra con Mercado Pago (ya integrado) → webhook de pago aprobado.
2. Se crea la inscripción (`enrollment`) y se envía correo con enlace mágico.
3. Portal `/aula`: sólo muestra cursos con inscripción activa.
4. Videos en Mux o Bunny Stream con URLs firmadas + marca de agua con el correo de la alumna.
5. PDFs en bucket privado con enlaces firmados temporales.
6. Límite de 2–3 dispositivos por alumna.

## Experiencia "de lujo"

- Video de bienvenida de Naty al entrar.
- Portada fotográfica por módulo, estética rosa de la marca.
- Lecciones cortas con un objetivo claro, barra de progreso.
- Preguntas dentro del video y mini evaluación al cierre de cada módulo.
- Cierre tipo ceremonia: examen → certificado → insignia para compartir.
- Perfecto en iPhone.

## Decisión: hosting de video

**Bunny Stream.** Costo estimado: ~US$1/mes con pocas alumnas (mínimo mensual) y ~US$0,10–0,20 por alumna que vea el curso completo (entrega a Sudamérica ~US$0,045/GB). Estimación con supuestos (≈10 videos de 10 min, 720p); verificar tarifas en bunny.net/pricing/stream.
El aula usa un reproductor propio, así que cambiar de proveedor después es sencillo.

## Pendiente de definir

- Duración del acceso (12 meses / de por vida).
- Cómo se entrega el material: conector de Drive, links por archivo o subir los archivos.
- Al terminar la migración: **desactivar el link público de Drive**.

## Fases

1. **Mínimo vendible:** compra → inscripción → enlace mágico → `/aula` con lecciones, videos protegidos y progreso.
2. **Práctica y cierre:** rutina de pulso, kit profesional, examen, certificado QR, insignia.
3. **Extras:** trazado interactivo, foto con feedback, certificado físico, sesiones en vivo.

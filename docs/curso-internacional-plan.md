# Plan: venta del curso en EE.UU. (Miami) y fuera de Chile

Estado: **etapa 1 hecha** (precio por país). **Por ahora sólo se ofrece el curso online** (US$397
fuera de Chile). La práctica presencial en Miami queda **en pausa**: faltan muchos detalles
(lugar, licencia, visa, impuestos) antes de ofrecerla. El diseño de abajo se conserva para retomarlo.

## Idea

Vender el curso principalmente en EE.UU. (foco Miami, FL) en dólares, sin dejar de venderlo en
Chile en pesos. La página detecta desde qué país entra la visita y muestra la oferta que
corresponde.

## Qué ve cada visita

| Entra desde | Ofertas | Moneda | Medio de pago |
|---|---|---|---|
| Chile | Curso online (precio actual) | CLP | Mercado Pago (ya integrado) |
| EE.UU. | Curso online **US$397** · Online + práctica presencial en Miami **US$999** | USD | Por definir (ver abajo) |
| Otros países | Curso online **US$397** | USD | Por definir |

- País: cabecera `x-vercel-ip-country` de Vercel (gratis, sin servicios extra).
- **Sin selector manual**: la región sale sólo del país detectado, para que nadie vea la oferta de otro país.
- Anti-VPN: el precio final lo decide el **país de la tarjeta** al pagar, no sólo la IP.
  Una tarjeta extranjera no puede comprar al precio de Chile.
- Todos los precios son **ajustes de Naty en el panel**, no valores en el código.

## Público en EE.UU.

**Sólo profesionales de la salud.** Al inscribirse declaran profesión, número de licencia y
estado que la emite. Naty puede revisar y rechazar (con reembolso) desde el panel.

Motivo: en Florida, la regla 61G5-18.00015 F.A.C. prohíbe a cosmetólogas perforar la piel;
retirar lunares/acrocordones se considera procedimiento médico en varios estados.

## Práctica presencial en Miami (US$999)

- Incluye: curso online completo + **1 día** de práctica presencial con Naty.
- Acceso al aula online desde la compra, para estudiar la teoría antes del viaje.
- **Reserva del 50% (US$500)** al inscribirse; **saldo (US$499)** se cobra cuando se alcanza el
  cupo mínimo, antes de comprar pasajes.
- Frecuencia: cada 3 meses. Cada fecha es una "edición" con cupo mínimo y máximo.
- Si a 30 días de la fecha no se llega al mínimo: devolución de la reserva o traspaso a la
  siguiente edición (elige la alumna).

### Números por viaje

Costo de cada viaje todo incluido: **US$3.000**. Ingreso neto por alumna ≈ US$944
(US$999 menos ~5,5% de comisión de pago).

| Alumnas | Ganancia por viaje |
|---|---|
| 8 | ≈ US$4.550 |
| **11 (cupo mínimo)** | ≈ US$7.380 |
| 12 | ≈ US$8.330 |
| **14 (meta)** | ≈ US$10.220 |
| 16 (cupo máximo) | ≈ US$12.100 |

4 viajes al año: entre ~US$29.500 y ~US$41.000, antes de impuestos en Chile.
Las ventas del curso online de US$397 son adicionales.

## Lo que se construye

1. **Detección de país** y precio en la portada y en `/curso` (CLP o USD).
2. **Precios en USD por curso** en el panel (online y presencial).
3. **Ediciones presenciales**: fecha, ciudad, lugar, cupo mín./máx., contador "quedan X cupos",
   estado (abierta, confirmada, cancelada, realizada).
4. **Inscripción con datos de licencia** y revisión de Naty en el panel.
5. **Pago en USD**: reserva 50%, cobro del saldo y reembolsos.
6. **Correos** de reserva, cupo confirmado, cobro del saldo, recordatorio del viaje.
7. **Página en inglés** (opcional, fase posterior). El curso sigue en español.

## Pendiente de decidir

- **Medio de pago en dólares.** Mercado Pago Chile cobra sólo en CLP. Opciones:
  - **PayPal**: funciona desde Chile sin empresa en EE.UU. Lo más rápido para empezar.
  - **Stripe con LLC en EE.UU.** (Stripe Atlas u otro): mejor experiencia y costos, requiere
    crear y mantener la empresa. Útil si la operación en Miami crece.
  - Lemon Squeezy / Paddle: buenos para el curso online, pero probablemente no aceptan
    eventos presenciales; habría que verificarlo.
- **Lugar en Miami**: idealmente una clínica o med spa con director médico de Florida como socio,
  para que la práctica en pacientes sea legal.
- **Visa**: Chile entra con ESTA, pero cobrar por enseñar en EE.UU. puede no estar permitido.
  Consultar con abogado de inmigración (alternativa: que la clínica de Miami sea la organizadora).
- **Impuestos en Chile** por ingresos en USD: revisar con el contador.
- Fecha de la primera edición.

## Idea futura: rediseño "más Miami" y más comercial

Por ahora la página de USA se ve bien. Más adelante se quiere cambiar la interfaz para que sea
más atractiva para el público de Miami (gente que busca ganar más dinero) y se vea más comercial.
Aún no se planifica ni se implementa. Preguntas para decidir ese día:

- **Estilo**: qué tan "Miami" (colores, fotos, tipografía) y si se mantiene la marca rosada de Natalia.
- **Enfoque comercial**: mensaje de ganancias (por ejemplo, cuánto se puede cobrar por sesión),
  testimonios, resultados y garantías.
- **Idioma**: hoy la página de USA está en español. Decidir si va en inglés, en español o en ambos.
- **Alcance**: si el cambio es sólo para visitantes de USA o también para Chile.

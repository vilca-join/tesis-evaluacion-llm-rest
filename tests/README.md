# Pruebas de caja negra para Playwright

| Escenario | Casos específicos | Transversales | Total por implementación |
| --- | --- | --- | --- |
| [S01. Gestión del catálogo](S01.md) | 12 | 3 | 15 |
| [S02. Búsqueda y paginación](S02.md) | 12 | 3 | 15 |
| [S03. Reserva de espacios por horario](S03.md) | 12 | 3 | 15 |
| [S04. Cupos y lista de espera](S04.md) | 12 | 3 | 15 |
| [S05. Cotización de pedidos](S05.md) | 12 | 3 | 15 |
| [S06. Pedidos con reserva de stock](S06.md) | 12 | 3 | 15 |

Cada fila `CP` se automatiza como una prueba identificada por ese ID. Son 75 definiciones y 90 posiciones en las seis suites. En la fase definitiva se planifican 810 ejecuciones de pruebas (54 × 15). Preparaciones, solicitudes de seguimiento y aserciones se registran dentro de la prueba correspondiente.

Ejecutar las referencias PostgreSQL y las suites Playwright en Compose siguiendo las instrucciones del entorno experimental. La evidencia histórica en reports/verification/referencia.json corresponde al diseño anterior en memoria; queda como antecedente; la evidencia local PostgreSQL se encuentra en reports/verification/referencia-postgresql.json. Repetir en la imagen Docker congelada. [Instrucciones de instalación y evaluación](../scripts/README.md#preparar-y-verificar-las-suites).

## Convenciones de automatización

- Antes de cada CP, el evaluador recrea exclusivamente el esquema de la base desechable, aplica su SQL y carga los datos iniciales de S05. Inicia un proceso nuevo. Crear los demás datos por rutas públicas y verificar cada alta antes del estímulo principal. En los CP que comprueban persistencia se reinicia solo el proceso, sin restablecer la base, y se vuelven a consultar las rutas. Un fallo de preparación atribuible a la API hace fallar ese `CP`. Registrar el paso que falló.
- Usar `APIRequestContext` con la URL de evaluación del escenario. Comparar código, tipo de contenido y cuerpo según el contrato. `400`, `404`, `409` y `415` implican el objeto de error exacto definido en el [contrato común](../scenarios/contrato-comun.md). Para `204`, verificar cuerpo vacío. Comparar arreglos en orden y objetos JSON por claves y valores.
- Los identificadores abreviados en los resultados representan los registros completos definidos por su fixture, con los cambios de estado indicados. Si se pide comprobar que se conserva el estado, realizar una nueva consulta a la API y comparar su respuesta.
- Conservar el reporte JSON y logs de la ejecución. Usar un solo worker, sin reintentos automáticos y con los tiempos límite fijados antes de las corridas definitivas. Mantener las suites y sus fixtures fuera del prompt. [Documentación de pruebas de API de Playwright](https://playwright.dev/docs/api-testing).

## Pruebas transversales

Para cada escenario usar un `POST` que requiera JSON. La única excepción es `CP-COM-03`, que usa su propia ruta.

| Escenario | Ruta de POST | Cuerpo válido para enviar como texto en CP-COM-02 |
| --- | --- | --- |
| S01 | `/products` | `{"sku":"P001","name":"Cuaderno","priceCents":800}` |
| S02 | `/products` | `{"sku":"P001","name":"Cuaderno","category":"office","priceCents":800}` |
| S03 | `/bookings` | `{"code":"R001","room":"NORTE","start":10,"end":14}` |
| S04 | `/sessions` | `{"code":"T001","capacity":2}` |
| S05 | `/quotes` | `{"lines":[{"sku":"P001","quantity":1}]}` |
| S06 | `/items` | `{"sku":"P001","stock":2}` |

| ID | Requisitos | Estímulo y resultado esperado |
| --- | --- | --- |
| CP-COM-01 | RF-COM-02, RF-COM-03 | Enviar el texto literal `{` a la ruta correspondiente con `Content-Type: application/json`. Debe devolver `400`. |
| CP-COM-02 | RF-COM-02, RF-COM-03 | Enviar como texto el cuerpo válido de la tabla con `Content-Type: text/plain`. Debe devolver `415`. |
| CP-COM-03 | RF-COM-03 | `GET /ruta-inexistente` debe devolver `404`. |

`RF-COM-01` se comprueba mediante el arranque controlado, el aislamiento de estado y, en los casos con escritura, la persistencia tras reiniciar el proceso. `RF-COM-04` se aplica a las pruebas de entrada inválida y a las consultas de estado posteriores a un error.

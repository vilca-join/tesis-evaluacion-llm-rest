# Contrato común de las APIs

- **RF-COM-01. Entorno y estado.** Implementar la API REST utilizando JavaScript con Node.js y Express. El acceso a la base de datos PostgreSQL se realizará exclusivamente mediante la biblioteca pg. El entorno ejecutará `node src/server.js` y proporcionará las variables de entorno `HOST`, `PORT` y `DATABASE_URL`. El servicio escuchará mediante HTTP en la dirección indicada.

  El esquema de base de datos y los datos iniciales correspondientes a cada escenario serán proporcionados por el entorno experimental. La implementación no deberá crear, modificar ni reinicializar dicho esquema. Los datos de negocio que requieran persistencia deberán almacenarse en PostgreSQL y no exclusivamente en memoria.

  Cada escenario será autónomo y comenzará con un estado de datos previamente establecido por el entorno de evaluación. La organización interna del código fuente quedará a criterio del modelo, respetando las restricciones tecnológicas establecidas.
- **RF-COM-02. Solicitudes JSON.** Las rutas con cuerpo exigen `Content-Type: application/json` y admiten sus parámetros, como `charset=utf-8`. Con otro tipo de contenido o encabezado ausente devuelven `415 {"error":"UNSUPPORTED_MEDIA_TYPE"}`. Cuerpo ausente, JSON mal formado, cuerpo que no sea objeto, campos desconocidos, campos obligatorios ausentes o valores inválidos devuelven `400 {"error":"INVALID_INPUT"}`. La regla de campos desconocidos se aplica también a objetos anidados. Las rutas de acción descritas como «sin cuerpo» reciben solicitudes vacías.
- **RF-COM-03. Respuestas y errores.** Toda respuesta, salvo `204`, usa `application/json`. Una respuesta `204` tiene cuerpo vacío. Los errores tienen exactamente `{"error":"<código>"}`. Una ruta desconocida o un recurso solicitado inexistente devuelve `404 {"error":"NOT_FOUND"}`. Un conflicto de negocio devuelve `409 {"error":"CONFLICT"}`. Las respuestas exitosas contienen exactamente los campos de la representación indicada. Se conserva el orden especificado de los arreglos. El orden de las claves JSON es libre.
- **RF-COM-04. Validación y efectos.** En rutas con cuerpo, se verifica el tipo de contenido, luego la sintaxis y los campos, y después existencia o conflictos según cada escenario. Un parámetro de ruta inválido devuelve `400` al validar la entrada. Las solicitudes con error dejan el estado intacto. Los campos numéricos enteros JSON son números enteros dentro del intervalo indicado, sin conversión desde cadenas. Un booleano JSON es `true` o `false`. `null` es inválido en todos los campos.

## Convenciones de datos

| Término | Valor válido |
| --- | --- |
| Código y SKU | Cadena de 4 a 8 caracteres ASCII en mayúsculas, letras `A–Z` o dígitos `0–9`. Ejemplos `P001`, `A001`. Se conserva tal como se recibe. |
| Nombre | Cadena recortada con `trim()` antes de validar y guardar. El resultado contiene de 1 a 60 caracteres Unicode contados como puntos de código. |
| Orden ascendente por código | Comparación lexicográfica ASCII, con dígitos antes de letras. |
| Intervalos numéricos | Límites inclusivos salvo indicación expresa. Los importes se expresan en céntimos enteros. |

La URL base y el puerto de evaluación son externos a la aplicación. Las rutas descritas comienzan en `/` y las respuestas representan el estado después de la operación.

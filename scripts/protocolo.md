# Protocolo de preparación y ejecución

## 1. Preparar el banco de pruebas

1. Instalar las dependencias y verificar el evaluador de Playwright en `tests/`. El runner recrea el esquema PostgreSQL antes de cada CP y carga los datos iniciales de S05. Inicia una API limpia por test, espera que el proceso atienda, usa un único worker, guarda la salida de Playwright y termina el proceso incluso si la prueba falla. [Preparación del entorno](README.md) · [Casos de prueba](../tests/README.md).
2. Preparar una misma imagen o entorno de ejecución para todas las APIs, con Node.js, Express, PostgreSQL y pg fijados a versiones exactas y dependencias bloqueadas. El evaluador aporta los esquemas SQL y dependencias; los modelos deciden la estructura interna y la lógica de negocio. Publicar la API solo dentro del entorno de evaluación. Ejecutar el código de los modelos aislado, con límites registrados de recursos y tiempo, sin claves de proveedores ni acceso a red externa, en una red interna con una base desechable. Este laboratorio limita recursos y separa los datos del trabajo real, pero no es un sandbox de seguridad endurecido. El servicio se alcanza desde Playwright mediante un proxy HTTPS local, común a todas las corridas y con un certificado local de prueba de confianza para Playwright. El proxy y su configuración quedan fuera de `src/`.
3. Preparar SonarQube Community Build y su scanner. Activar modo MQR, configurar un perfil JavaScript común y verificar las métricas con una muestra de código desechable. Crear un proyecto por corrida.
4. Configurar M1 (OpenAI), M2 (Anthropic) y M3 (Google) por disponibilidad, capacidad de generar código y acceso a un identificador de versión trazable. Completar la plantilla modelos.json; no seleccionar versiones ni lanzar solicitudes reales hasta aprobar la configuración. Registrar proveedor, ID de API, versión, ruta de acceso y rango temporal. Usar parámetros equivalentes cuando los tres modelos los admitan, incluidos el límite de salida y los controles de muestreo expuestos, como temperatura y `top_p`. Registrar valores efectivos, nivel de razonamiento si existe y diferencias inevitables. Usar solicitudes individuales sin historial ni herramientas. Dejar al proveedor elegir la semilla, con la misma política para las tres repeticiones. Registrar el límite de salida en las unidades de cada proveedor.

## 2. Piloto

Empezar con una generación por modelo para S01, S04 y S06 (9 corridas piloto). Esta selección cubre un escenario de cada caso de negocio y somete el protocolo a CRUD, transiciones y cambios de estado de varios recursos. Además, verificar los seis contratos con implementaciones de referencia de uso interno y al menos una respuesta deliberadamente incorrecta por suite. Guardar el piloto por separado con prefijo `PIL-`.

| Verificación | Evidencia para cerrar el piloto |
| --- | --- |
| Oráculos de Playwright | 15 IDs esperados por escenario, correspondencia RF → CP, respuestas de referencia y detección de los fallos deliberados. |
| Entorno | Arranque repetible, estado inicial de PostgreSQL por prueba (catálogo precargado en S05 y vacío en los demás), persistencia tras reinicio, HTTPS operativo, límites y versiones registrados. |
| Generación | Formato extraíble en una sola respuesta, identificación del modelo y reglas uniformes de tratamiento de rechazos y truncamientos. Registrar tasas observadas y revisar el límite común ante truncamientos sistemáticos. |
| SonarQube | Una extracción comprobada para PM, NCLOC y CC, un alcance de fuentes verificable y evidencia JSON asociada al análisis correcto. |
| Datos | Unión por `corrida_id` de F01, F02 y F03. Probado el registro de fallos, infraestructura caída y métricas ausentes. |

Si un contrato u oráculo cambia a partir del piloto, registrar el cambio y revalidar la suite afectada. Congelar en una revisión Git los contratos, prompts, suites, versiones, perfil y configuración, modelos, orden de corridas y reglas de análisis. Identificar esa revisión en las fichas. Los datos analíticos de la muestra proceden de las corridas definitivas posteriores a la congelación.

## 3. Generar una implementación por corrida

1. Guardar la matriz de 54 IDs con `python scripts/preparar.py plan --salida data/matriz-corridas.csv`. Cada combinación escenario–repetición enumera los tres modelos en uno de seis órdenes preestablecidos. Cada orden aparece tres veces y cada modelo ocupa cada posición seis veces. Ejecutar el orden guardado y documentar desvíos.
2. Componer y guardar el texto con `python scripts/preparar.py prompt S01 --salida prompts/S01.txt` para S01, y repetir con el identificador de cada escenario. Conservar el texto exacto y su SHA-256. Enviar ese texto como único mensaje de usuario para todas las corridas del mismo escenario. Los modelos reciben los contratos, DDL y condiciones de entorno; no reciben las pruebas, referencias ni filas de catálogo. Usar scripts/generar.py en modo simulación antes de ejecutar las solicitudes individuales por API.
3. Registrar cuerpo de solicitud y respuesta completos del proveedor sin credenciales, salida textual íntegra, ID de solicitud del proveedor cuando exista, fecha UTC, configuración y motivo de finalización. Guardar la salida original en `data/raw/<fase>/<corrida_id>/respuesta-original.txt`. Conservar los archivos que se puedan extraer del bloque de respuesta en `generated/<fase>/<corrida_id>/src/`. Aceptar solo rutas `.js` únicas y relativas a `src/`. Verificar la presencia de `src/server.js` y registrar el SHA-256 por archivo.
4. Evaluar la primera respuesta recibida del modelo para ese ID. Archivar rechazos y truncamientos con sus metadatos. No corregir, pedir continuación ni regenerar por defectos, rechazos, formato o truncamiento. El extractor registra texto adicional y evalúa el código inequívoco sin modificarlo. Ante un fallo de transporte, la automatización conserva el intento, registra dato ausente y se detiene; no reintenta automáticamente. Solo si se verifica que no se recibió respuesta y se autoriza una recuperación conforme al protocolo, documentar ambos intentos y mantener la evidencia anterior separada. Una discrepancia de versión o su ausencia detiene la ejecución; resolver el alcance del bloque antes de mezclar datos.

## 4. Evaluar y registrar

1. Ejecutar los 15 CP de la implementación contra la API por HTTPS, utilizando PostgreSQL desechable y el mismo esquema por escenario. Guardar el reporte por CP y los logs de arranque en `reports/<fase>/<corrida_id>/playwright/`. Si hay un incidente de infraestructura confirmado, conservar el intento y repetir la evaluación del mismo artefacto una vez recuperado el entorno.
2. Analizar con SonarQube el código JavaScript extraíble de producción, aunque la API no arranque o falle funcionalmente. Esperar el procesamiento exitoso del análisis y guardar las medidas y el inventario de fuentes en `reports/<fase>/<corrida_id>/sonarqube/`.
3. Completar F01, F02 y F03 en `data/raw/<fase>/<corrida_id>/`. Validar totales, hashes y presencia de fuentes antes de consolidar en `data/processed/<fase>/`. [Convenciones de registro](../data/README.md) · [Reglas de puntuación y datos ausentes](../analysis/medicion-y-analisis.md).

## Trabajo de implementación pendiente

- [x] Preparar el runner, el proxy y las suites con 72 CP específicos y 3 CP transversales reutilizables.
- [x] Verificar las aserciones con PostgreSQL frente a las seis APIs de referencia, con un control negativo por escenario; 90 CP de Playwright aprobados en validación local.
- [x] Implementar la generación por API (validación sin llamadas de pago), el registro de respuestas, la importación de reportes y el procesamiento estadístico en Python.
- [ ] Repetir los 90 CP en el entorno Docker Compose que se congelará para el experimento. Registrar las versiones efectivas y los identificadores de imágenes.
- [ ] Fijar y confirmar versiones exactas de los modelos y parámetros de generación.
- [ ] Fijar versiones y perfil de SonarQube. Verificar la exportación de PM, NCLOC y CC en la instancia del estudio.
- [ ] Ejecutar el piloto, resolver desviaciones y congelar la revisión definitiva.
- [ ] Generar y evaluar las 54 implementaciones planificadas. Consolidar los datos del capítulo IV.

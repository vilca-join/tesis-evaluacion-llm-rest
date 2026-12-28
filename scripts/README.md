# Ejecución del experimento

Ejecutar desde la raíz del repositorio. Los ejemplos usan PowerShell y la corrida piloto `PIL-S01-M1-R01`. Se requiere Python 3.10+, Docker con Compose y una instancia de SonarQube para la evaluación estática.

## Preparar y verificar las suites

```powershell
python scripts/preparar.py validar
python scripts/verificar_protocolo.py
docker compose up -d db
docker compose build evaluator
docker compose run --rm --entrypoint node evaluator reference/verificar.cjs
docker compose run --rm evaluator
```

La comprobación de referencia usa Node.js y PostgreSQL; el segundo comando de ejecución usa Playwright con el certificado HTTPS interno. Deben aprobar los 90 CP de las seis suites y detectarse los seis controles negativos. El entorno fija Node.js 24.13.1, Express 5.1.0, pg 8.16.3, PostgreSQL 17.7 y Playwright 1.57.0. En el piloto confirmar las versiones con los contenedores e identificar las imágenes exactas antes de congelar el protocolo.

El entorno de evaluación no tiene salida a Internet, no publica puertos y usa una base exclusiva desechable. No usar bases reales ni montar credenciales, el directorio personal o el socket Docker. No ejecutar simultáneamente varias corridas en una misma base: el runner restablece el esquema antes de cada CP. El proceso de la API recibe DATABASE_URL del rol de aplicación. El laboratorio no constituye un sandbox endurecido para código deliberadamente hostil; ejecutar en un equipo/VM desechable sin información sensible.

## Generar mediante API

Copiar la plantilla y completar los IDs y versiones exactas aprobados, el límite de salida en tokens y los parámetros admitidos por cada proveedor. No usar alias de versión móvil. Las claves se establecen como variables de entorno únicamente en el proceso de generación (no en Docker ni en el repositorio).

```powershell
Copy-Item data/templates/modelos.json configuracion-modelos.local.json
python scripts/generar.py --fase piloto --config configuracion-modelos.local.json
```

El comando anterior solo valida y lista nueve IDs; la plantilla vacía se debe completar antes de validarla. Sin --config se puede listar el plan sin configurar los modelos. `--fase definitivo` lista 54 IDs. Confirmar que el protocolo esté en una revisión Git limpia y las variables OPENAI_API_KEY, ANTHROPIC_API_KEY y GEMINI_API_KEY estén disponibles. Solo después de aprobar el presupuesto y configuración, ejecutar:

```powershell
python scripts/generar.py --fase piloto --config configuracion-modelos.local.json --ejecutar
```

Para una corrida concreta, añadir `--corrida PIL-S01-M1-R01`. Conservar el orden balanceado; no repetir una corrida por su resultado. Cada solicitud contiene un solo mensaje de usuario, sin herramientas, y devuelve un candidato. Se archivan el prompt, cuerpo de solicitud y respuesta original, ID del proveedor, motivo de finalización, modelo reportado y tokens. El runner se detiene si ocurre un error de transporte o si la versión reportada no coincide/no se puede verificar; no lanza reintentos automáticos ni sobrescribe evidencia anterior. Para continuar, revisar el incidente y seleccionar el siguiente ID pendiente en el orden planificado; si se autorizó una recuperación de transporte verificable, conservar los intentos por separado y documentarlos en F01. No corregir ni regenerar por fallas del código.

[OpenAI Chat Completions](https://platform.openai.com/docs/api-reference/chat/create) · [Anthropic Messages](https://docs.anthropic.com/en/api/messages) · [Gemini generateContent](https://ai.google.dev/api/generate-content). Confirmar en el piloto que la versión de cada modelo admite sus parámetros y endpoint.

## Registrar una respuesta previamente conservada

El generador registra automáticamente F01. Si se importa evidencia ya obtenida por API, preparar sus metadatos y conservar la solicitud y respuesta exactas. No usar como vía para corregir respuestas.

```powershell
python scripts/corrida.py registrar PIL-S01-M1-R01 --respuesta respuesta.txt --metadatos generacion.json
```

El comando guarda F01 y la respuesta en `data/raw/piloto/PIL-S01-M1-R01/`; los archivos inequívocos quedan en `generated/piloto/PIL-S01-M1-R01/src/`. Si hay texto externo a los bloques se conserva como incidente de formato. Para fallo de transporte sin respuesta usar `--sin-respuesta`; para registrar otro prompt previo indicar el archivo exacto con `--prompt`. [Plantilla](../data/templates/generacion.json).

## Evaluar la corrección funcional

Asegurar que Docker Compose está preparado y que F01 existe. Usar una carpeta diferente para cada intento. El código se monta en modo lectura y el DB se restablece por CP.

```powershell
$fuentesTesis = (Resolve-Path generated/piloto/PIL-S01-M1-R01).Path
New-Item -ItemType Directory -Force reports/piloto/PIL-S01-M1-R01/intento-01 | Out-Null
$salidaTesis = (Resolve-Path reports/piloto/PIL-S01-M1-R01/intento-01).Path
docker compose run --rm -e TESIS_ESCENARIO=S01 -e TESIS_FUENTE=/sample -e TESIS_REPORTE=/evidence/playwright.json `
  -v "${fuentesTesis}:/sample:ro" -v "${salidaTesis}:/evidence" evaluator
python scripts/corrida.py funcional PIL-S01-M1-R01 --reporte "$salidaTesis/playwright.json" `
  --version-node 24.13.1 --version-express 5.1.0 --version-playwright 1.57.0 `
  --version-pg 8.16.3 --version-postgresql 17.7 --entorno tesis-rest-eval --revision (git rev-parse HEAD)
```

El reporte JSON incluye resultados y salidas adjuntas. Un código de salida distinto de cero de Playwright puede significar pruebas funcionales fallidas; conservar el reporte y comprobar si el origen fue el artefacto o la infraestructura. Para una salida no materializable, ejecutar `funcional` sin `--reporte`. Ante una causa externa, usar `--incidente` para registrar el motivo y dejar PFS sin medición. Usar `--confirmar-fallo-arranque` únicamente si el control de referencia confirma que el arranque falló por el código de la corrida. [Reglas de puntuación](../analysis/medicion-y-analisis.md#puntuación-y-datos-ausentes).

## Evaluar la mantenibilidad

Configurar una instancia SonarQube Community Build en modo MQR, asignar el perfil JavaScript fijado al proyecto de la corrida y definir `SONAR_HOST_URL` y `SONAR_TOKEN` en el entorno. Ejecutar SonarScanner desde `generated/piloto/PIL-S01-M1-R01/` con el proyecto único de la corrida. [Documentación de la API de SonarQube](https://docs.sonarsource.com/sonarqube-community-build/extension-guide/web-api).

```powershell
sonar-scanner '-Dsonar.projectKey=PIL-S01-M1-R01' '-Dsonar.sources=src' '-Dsonar.inclusions=src/**/*.js'
```

Si no hay fuentes inequívocas o no se puede medir después de recuperar el entorno, registrar F03 sin medición mediante `python scripts/corrida.py sonar PIL-S01-M1-R01 --incidente "Motivo documentado"`.

Desde la raíz, exportar la tarea del scanner e importar las métricas. Completar el perfil y las versiones en `sonar-config.json` siguiendo la plantilla. [Plantilla de configuración SonarQube](../data/templates/sonar.json).

```powershell
python scripts/sonar_export.py --tarea generated/piloto/PIL-S01-M1-R01/.scannerwork/report-task.txt `
  --configuracion sonar-config.json --salida reports/piloto/PIL-S01-M1-R01/exportacion
python scripts/corrida.py sonar PIL-S01-M1-R01 `
  --medidas reports/piloto/PIL-S01-M1-R01/exportacion/medidas.json `
  --metadatos reports/piloto/PIL-S01-M1-R01/exportacion/metadatos.json
```

## Consolidar por fase

```powershell
python analysis/analizar.py --fase piloto
python analysis/analizar.py --fase definitivo
```

Los archivos de salida se guardan en `data/processed/<fase>/`. [Protocolo completo](protocolo.md) · [Plan estadístico](../analysis/medicion-y-analisis.md).

Al cerrar todas las evaluaciones, detener el entorno experimental con `docker compose down`. El volumen es desechable; `docker compose down -v` lo elimina únicamente si se desea reiniciar todo el laboratorio.

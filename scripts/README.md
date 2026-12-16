# Ejecución del experimento

Los comandos se ejecutan desde la raíz del repositorio. El ejemplo usa la corrida `PIL-S01-M1-R01`.

## Preparar y verificar las suites

```powershell
python scripts/preparar.py validar
node tests/reference/verificar.cjs
npm.cmd --prefix tests install --ignore-scripts
npm.cmd --prefix tests test
```

El último comando ejecuta las seis suites de Playwright contra las referencias locales. En Linux se usa `npm`. Conservar `tests/package-lock.json` al congelar las dependencias. Para probar las implementaciones generadas, compilar la imagen con `docker build -f scripts/Dockerfile -t tesis-rest-eval .`. La imagen incluye el proxy HTTPS y el certificado local de evaluación.

## Registrar una generación

Preparar los metadatos del proveedor a partir de la plantilla, guardar la respuesta original y registrar la corrida. Si se envió una versión distinta del prompt de `prompts/`, indicar el archivo exacto con `--prompt`. [Plantilla de generación](../data/templates/generacion.json).

```powershell
python scripts/corrida.py registrar PIL-S01-M1-R01 --respuesta respuesta.txt --metadatos generacion.json
```

El comando guarda F01 y la respuesta en `data/raw/piloto/PIL-S01-M1-R01/`. Los bloques de código extraíbles quedan en `generated/piloto/PIL-S01-M1-R01/src/`. Para un fallo de transporte sin respuesta, usar `--sin-respuesta` con los metadatos de los intentos.

## Evaluar la corrección funcional

Ejecutar la suite del escenario dentro del contenedor de evaluación. El reporte se escribe en una carpeta local de trabajo. Usar una carpeta distinta por intento y guardar los metadatos asociados al importarlo.

```powershell
$fuentesTesis = (Resolve-Path generated/piloto/PIL-S01-M1-R01).Path
New-Item -ItemType Directory -Force reports/piloto/PIL-S01-M1-R01/intento-01 | Out-Null
$salidaTesis = (Resolve-Path reports/piloto/PIL-S01-M1-R01/intento-01).Path
docker run --rm --network none --read-only --tmpfs /tmp --cap-drop ALL --memory 512m --cpus 1 `
  -e TESIS_ESCENARIO=S01 -e TESIS_FUENTE=/sample `
  --mount "type=bind,source=$fuentesTesis,target=/sample,readonly" `
  --mount "type=bind,source=$salidaTesis,target=/evidence" tesis-rest-eval
python scripts/corrida.py funcional PIL-S01-M1-R01 --reporte "$salidaTesis/playwright.json" `
  --version-node 24.13.1 --version-express 5.1.0 --version-playwright 1.57.0 --entorno tesis-rest-eval
```

Para una salida no materializable, ejecutar `funcional` sin `--reporte`. Ante una causa externa, usar `--incidente` para conservar el motivo y dejar PFS sin medición. Usar `--confirmar-fallo-arranque` al importar si el control de referencia confirma que el arranque falló por el código de la corrida. [Reglas de puntuación](../analysis/medicion-y-analisis.md#puntuación-y-datos-ausentes).

## Evaluar la mantenibilidad

Configurar una instancia SonarQube Community Build en modo MQR, asignar el perfil JavaScript fijado al proyecto de la corrida y definir `SONAR_HOST_URL` y `SONAR_TOKEN` en el entorno. Ejecutar SonarScanner desde `generated/piloto/PIL-S01-M1-R01/` con el proyecto único de la corrida. [Documentación de la API de SonarQube](https://docs.sonarsource.com/sonarqube-community-build/extension-guide/web-api).

```powershell
sonar-scanner '-Dsonar.projectKey=PIL-S01-M1-R01' '-Dsonar.sources=src' '-Dsonar.inclusions=src/**/*.js'
```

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

# tesis-evaluacion-llm-rest

**Evaluación comparativa de la corrección funcional y mantenibilidad de APIs REST generadas por modelos de inteligencia artificial generativa, 2027**

La unidad de análisis es **una implementación de API REST** generada para un escenario en una solicitud independiente. Los tres modelos reciben los mismos seis escenarios y generan tres implementaciones por escenario. La muestra planificada es de **54 implementaciones**, sujeta al piloto.

## Los tres casos que implementará cada modelo

| Caso de negocio | Escenario A | Escenario B | Qué se evalúa |
| --- | --- | --- | --- |
| C01. Catálogo de productos | [S01. Gestión del catálogo](scenarios/S01.md) | [S02. Búsqueda y paginación](scenarios/S02.md) | Operaciones CRUD, validación, filtrado combinado y orden estable |
| C02. Reservas | [S03. Reserva de espacios por horario](scenarios/S03.md) | [S04. Cupos y lista de espera](scenarios/S04.md) | Solapamientos, capacidad, prioridad y cancelación |
| C03. Pedidos de tienda | [S05. Cotización de pedidos](scenarios/S05.md) | [S06. Pedidos con reserva de stock](scenarios/S06.md) | Cálculo exacto, transiciones y consistencia entre recursos |

Cada escenario es una API autónoma. Por ejemplo, M1 implementará S03 tres veces, en las corridas `S03-M1-R01`, `S03-M1-R02` y `S03-M1-R03`. Los modelos M2 y M3 tendrán las mismas tres repeticiones para S03. Cada modelo aporta 18 implementaciones.

## Orden de trabajo

1. Revisar el diseño experimental, el contrato común y los seis contratos de la tabla. [Objetivos e hipótesis](analysis/diseno-experimental.md) · [Contrato común](scenarios/contrato-comun.md).
2. Implementar en Playwright 12 pruebas específicas y 3 transversales por escenario. El denominador previsto es de 15 pruebas por implementación. [Catálogo de pruebas](tests/README.md).
3. Preparar el entorno, los prompts y las fichas. Hacer el piloto antes de congelar los instrumentos y generar la muestra definitiva. [Protocolo de ejecución](scripts/protocolo.md).
4. Evaluar las implementaciones y consolidar la evidencia. [Plan de medición y análisis](analysis/medicion-y-analisis.md).

## Estructura del repositorio

| Ruta | Contenido |
| --- | --- |
| [`scenarios/`](scenarios/contrato-comun.md) | Contrato común, seis especificaciones y requisitos funcionales de las APIs. |
| [`prompts/`](prompts/README.md) | Instrucción base y seis prompts completos, uno por escenario. |
| [`generated/`](generated/README.md) | Destino del código fuente generado por los modelos. |
| [`tests/`](tests/README.md) | Suites de Playwright, casos documentados y APIs de referencia para verificar sus oráculos. |
| [`scripts/`](scripts/README.md) | Preparación, registro de respuestas, importación de resultados y exportación de SonarQube. |
| [`reports/`](reports/README.md) | Destino de reportes y logs de Playwright y SonarQube. |
| [`data/`](data/README.md) | Matriz de 54 corridas, plantillas F01–F03 y convenciones de datos originales y consolidados. |
| [`analysis/`](analysis/README.md) | Diseño y script de consolidación, descriptivos, contraste de Friedman y ajuste de Holm. |

Ejecutar desde la raíz para verificar los insumos, probar los oráculos de referencia y consolidar las fichas registradas.

```powershell
python scripts/preparar.py validar
node tests/reference/verificar.cjs
python analysis/analizar.py --fase piloto
```

La verificación de referencia cuenta 90 casos aprobados y seis controles negativos detectados por HTTP con Node.js. El piloto experimental requiere configurar los modelos, instalar las dependencias de Playwright y habilitar SonarQube. [Evidencia de verificación](reports/verification/referencia.json) · [Instrucciones de ejecución](scripts/README.md).

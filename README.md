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
| [`prompts/`](prompts/base.md) | Instrucción base y destino de los prompts por escenario. |
| [`generated/`](generated/README.md) | Destino del código fuente generado por los modelos. |
| [`tests/`](tests/README.md) | Casos de Playwright documentados con datos, resultados esperados y requisitos asociados. |
| [`scripts/`](scripts/protocolo.md) | Protocolo experimental y automatización para validar, planificar y componer prompts. |
| [`reports/`](reports/README.md) | Destino de reportes y logs de Playwright y SonarQube. |
| [`data/`](data/README.md) | Datos originales, datos consolidados y plantillas de las fichas F01, F02 y F03. |
| [`analysis/`](analysis/README.md) | Objetivos, diseño y plan para el análisis estadístico en Python. |

Ejecutar estos comandos con Python 3 desde la raíz del repositorio.

```powershell
python scripts/preparar.py validar
python scripts/preparar.py plan --salida data/matriz-corridas.csv
python scripts/preparar.py prompt S01 --salida prompts/S01.txt
```

**Estado actual.** Fase documental con el script de preparación disponible. La automatización de las pruebas de Playwright y del análisis estadístico, la selección de versiones, el piloto y las mediciones corresponden a la fase de ejecución.

# Diseño experimental de la tesis

**Evaluación comparativa de la corrección funcional y mantenibilidad de APIs REST generadas por modelos de inteligencia artificial generativa, 2027**

La unidad de análisis es **una implementación de API REST** generada para un escenario en una solicitud independiente. Los tres modelos reciben los mismos seis escenarios y generan tres implementaciones por escenario. La muestra planificada es de **54 implementaciones**, sujeta al piloto.

## Los tres casos que implementará cada modelo

| Caso de negocio | Escenario A | Escenario B | Qué se evalúa |
| --- | --- | --- | --- |
| C01. Catálogo de productos | [S01. Gestión del catálogo](escenarios/S01.md) | [S02. Búsqueda y paginación](escenarios/S02.md) | Operaciones CRUD, validación, filtrado combinado y orden estable |
| C02. Reservas | [S03. Reserva de espacios por horario](escenarios/S03.md) | [S04. Cupos y lista de espera](escenarios/S04.md) | Solapamientos, capacidad, prioridad y cancelación |
| C03. Pedidos de tienda | [S05. Cotización de pedidos](escenarios/S05.md) | [S06. Pedidos con reserva de stock](escenarios/S06.md) | Cálculo exacto, transiciones y consistencia entre recursos |

Cada escenario es una API autónoma. Por ejemplo, M1 implementará S03 tres veces, en las corridas `S03-M1-R01`, `S03-M1-R02` y `S03-M1-R03`. Los modelos M2 y M3 tendrán las mismas tres repeticiones para S03. Cada modelo aporta 18 implementaciones.

## Orden de trabajo

1. Revisar el [diseño experimental](docs/diseno-experimental.md), el [contrato común](escenarios/contrato-comun.md) y los seis contratos de escenario de la tabla.
2. Implementar en Playwright las pruebas del [catálogo de caja negra](pruebas/README.md). Cada escenario tiene 12 pruebas específicas y usa 3 pruebas transversales. El denominador previsto es de 15 pruebas por implementación.
3. Preparar y validar el entorno, los prompts y las fichas según el [protocolo de ejecución](docs/protocolo.md). Hacer el piloto antes de congelar los instrumentos y generar la muestra definitiva.
4. Evaluar las implementaciones y consolidar la evidencia según el [plan de medición y análisis](docs/medicion-y-analisis.md).

## Estructura del repositorio

| Ruta | Contenido |
| --- | --- |
| [`docs/`](docs/diseno-experimental.md) | Objetivos, diseño, procedimiento experimental y análisis. |
| [`escenarios/`](escenarios/contrato-comun.md) | Contrato común y seis especificaciones con requisitos `RF`. |
| [`pruebas/`](pruebas/README.md) | Procedimientos, datos ficticios, resultados esperados e IDs `CP` trazables a los requisitos. |
| [`prompts/`](prompts/base.md) | Instrucción base para solicitar cada implementación. |
| [`instrumentos/`](instrumentos/README.md) | Fichas F01 de generación, F02 de pruebas y F03 de SonarQube. |
| [`herramientas/`](herramientas/preparar.py) | Utilidad sin dependencias para verificar la documentación, componer un prompt y listar corridas. |
| [`evidencia/`](evidencia/README.md) | Convención de almacenamiento por corrida para el piloto y la muestra definitiva. |

Desde la raíz, con Python 3:

```powershell
python herramientas/preparar.py validar
python herramientas/preparar.py plan
python herramientas/preparar.py prompt S01
```

**Estado actual.** Primera fase documental. Los contratos y oráculos quedan listos para revisión y automatización. Las versiones de los modelos y herramientas, las suites ejecutables, el piloto y las mediciones corresponden a la fase de ejecución.

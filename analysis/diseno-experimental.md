# Diseño experimental

## 1. Objetivos e hipótesis

**Objetivo general.** Evaluar comparativamente la corrección funcional y los indicadores de mantenibilidad de las APIs REST generadas por tres modelos de inteligencia artificial generativa durante 2027, mediante pruebas automatizadas y análisis estático del código fuente.

| Objetivo específico | Indicador primario | Hipótesis alternativa |
| --- | --- | --- |
| OE1. Determinar las diferencias en la corrección funcional de las APIs generadas. | Porcentaje de pruebas funcionales superadas (PFS, %) | HE1. Al menos un modelo difiere en PFS dentro del diseño por escenarios. |
| OE2. Cuantificar y comparar la densidad de problemas de mantenibilidad en el código fuente. | Densidad de problemas de mantenibilidad (DPM, incidencias por KLOC) | HE2. Al menos un modelo difiere en DPM dentro del diseño por escenarios. |
| OE3. Analizar las diferencias en la complejidad cognitiva del código fuente generado. | Complejidad cognitiva total (CC, puntos) | HE3. Al menos un modelo difiere en CC dentro del diseño por escenarios. |

La hipótesis nula de cada indicador establece que, bajo las condiciones del estudio, los resultados resumidos por escenario son intercambiables entre modelos. La hipótesis general se evaluará mediante los tres contrastes específicos, con el control de multiplicidad indicado en el [plan de análisis](medicion-y-analisis.md).

## 2. Diseño y muestra

Estudio cuantitativo aplicado, de alcance comparativo, con control de condiciones y comparación bloqueada por escenario. El factor de comparación es el **modelo de IA generativa** (M1, M2 y M3). La variable de resultado es la calidad de la API, operacionalizada mediante corrección funcional y dos indicadores parciales de mantenibilidad. La unidad de análisis es la API generada y la unidad de bloqueo para el contraste principal es el escenario.

| Nivel | Definición | Cantidad |
| --- | --- | --- |
| Caso de negocio | Familia de tareas. Describe qué problema se pide resolver. | 3 |
| Escenario | Especificación completa de una API, idéntica para todos los modelos. | 6, dos por caso |
| Modelo | OpenAI (M1), Anthropic (M2) y Google (M3); IDs, versiones exactas y parámetros por fijar antes del piloto y confirmar en la fase definitiva. | 3 |
| Repetición | Una nueva solicitud con el mismo prompt del escenario y la misma configuración del modelo. | 3 por combinación escenario–modelo |
| Implementación | Respuesta materializada y evaluada de forma individual. | 54 planificadas |

La selección de escenarios es intencional. C01 cubre manejo de recursos y consultas. C02 introduce restricciones entre reservas y orden de atención. C03 incorpora reglas cuantitativas y cambios de estado con actualización de inventario. Los escenarios tienen contratos y esquemas propios y se ejecutan de forma autónoma: S05 inicia con un catálogo fijo de productos; los otros cinco, sin registros. Se prevé un piloto separado de 9 implementaciones (una por modelo en S01, S04 y S06). Se mantienen 3 repeticiones para observar variabilidad entre respuestas a la misma especificación.

## 3. Controles

| Se mantiene fijo | Aplicación |
| --- | --- |
| Especificación y estrategia de generación | Un mismo prompt por escenario en español y una solicitud nueva por repetición, sin ejemplos de solución ni retroalimentación. |
| Tecnología | JavaScript, Node.js, Express, PostgreSQL y pg; dependencias, configuración y límites comunes. La arquitectura interna y la lógica de negocio son decisión del modelo. |
| Estado inicial y evaluación | Esquema SQL fijo por escenario, reinicializado antes de cada CP. Los CP de persistencia reinician solo el proceso y conservan la base. Mismas pruebas HTTP(S), datos iniciales, orden y criterios de aceptación por escenario. |
| Evaluación estática | Una versión de SonarQube Community Build en modo MQR, un perfil JavaScript y la misma selección de fuentes. |
| Trazabilidad | ID de corrida, hashes de insumos y código, configuración, logs, reportes y motivos de los datos ausentes. |

La selección de versiones y parámetros concretos se documentará antes de las corridas definitivas. El protocolo propone HTTP en el proceso Node.js y HTTPS en el punto de entrada de evaluación para mantener el uso de HTTPS previsto en la matriz con una configuración de TLS común. La base de datos, el entorno y los instrumentos son aportados por los investigadores; el código fuente generado no se corrige. Los seis órdenes de modelos se usan de manera balanceada y se conservan en la matriz de corridas.

## 4. Correspondencia con el capítulo III

| Sección de tesis | Material del repositorio |
| --- | --- |
| 3.1 Método y 3.2 Tipo y nivel | Objetivos, hipótesis y diseño de este documento. |
| 3.3 Diseño y 3.4 Población y muestra | Unidad de análisis, selección de escenarios, factor, controles y 54 corridas planificadas. |
| 3.5 Técnicas e instrumentos | Requisitos en los contratos, pruebas de caja negra y fichas F01, F02 y F03. |
| 3.6 Procedimiento experimental | [Protocolo de preparación, piloto, generación y evaluación](../scripts/protocolo.md). |
| 3.7 Procesamiento y análisis | [Cálculo de indicadores, descriptivos y contraste bloqueado](medicion-y-analisis.md). |

# Medición y análisis

## Indicadores por implementación

| Indicador | Cálculo | Evidencia |
| --- | --- | --- |
| PFS (%) | `100 × PS / TP`, con `PS` igual al número de IDs CP aprobados y `TP = 15` pruebas planificadas por implementación en este diseño. Un PFS mayor indica más pruebas aprobadas. | F02 y reporte Playwright. |
| DPM (incidencias por KLOC) | `1000 × PM / NCLOC`, con `PM` igual a incidencias de mantenibilidad en modo MQR. Un DPM menor indica menos incidencias medidas por unidad de tamaño. | F03 y respuesta de SonarQube. |
| CC (puntos) | Valor total de `cognitive_complexity` del proyecto. Se interpreta dentro del escenario, junto con NCLOC. | F03 y respuesta de SonarQube. |

La fórmula de la matriz de operacionalización y el marco teórico debe coincidir: `PFS=100×PS/TP`; por ejemplo, `12/15` equivale a `80 %`.

## Obtención de medidas estáticas

En el alcance de análisis entran exclusivamente los archivos JavaScript de producción generados bajo `src/`, incluido el punto de entrada si existe. Fijar `sonar.sources=src` y limitar las inclusiones a `src/**/*.js`, verificando el inventario efectivo en el piloto. El entorno, proxy, fixtures, dependencias y pruebas del investigador quedan fuera de ese directorio. Registrar servidor, scanner, analizador JavaScript, perfil de calidad, modo MQR y análisis por proyecto.

Exportar `software_quality_maintainability_issues` (PM), `ncloc` (NCLOC) y `cognitive_complexity` (CC) del proyecto. Consultar las medidas del análisis completado mediante la Web API de la versión congelada. Confirmar en el piloto el significado de valores omitidos para esa versión. Conservar los valores originales y el inventario de archivos. [Definiciones de métricas de SonarQube](https://docs.sonarsource.com/sonarqube-community-build/user-guide/code-metrics/metrics-definition) · [Web API de SonarQube](https://docs.sonarsource.com/sonarqube-community-build/extension-guide/web-api).

## Puntuación y datos ausentes

| Situación | Registro funcional | Registro estático |
| --- | --- | --- |
| La API atiende y se evalúa | Cada ID tiene resultado `aprobada` o `fallida`. Cuentan como fallidas las preparaciones o solicitudes que fallan por causa de la API. El numerador cuenta solo aprobadas. | Analizar el código generado. |
| El modelo devuelve un rechazo, salida no materializable o una API que no arranca por un defecto propio verificado | Mantener `TP=15`, `PS=0` y `PFS=0 %`. Registrar los 15 IDs como `no_ejecutada_por_artefacto` con la evidencia del fallo. | Analizar las fuentes extraíbles inequívocas si son suficientes para obtener medidas válidas. Una ruta duplicada ambigua impide materializar la respuesta. Registrar las métricas no disponibles como nulas. |
| Falta la respuesta del proveedor, falla la infraestructura o el reporte queda incompleto por causas ajenas a la API | Registrar el intento y aplicar el protocolo de recuperación. Si sigue sin poder medirse la suite completa, dejar PFS nulo y registrar los IDs afectados. | Ejecutar o recuperar el análisis si hay código. Si permanece inválido, dejar las métricas afectadas como nulas. |
| NCLOC igual a cero o no disponible | Conservar el resultado funcional según corresponda. | DPM nulo. Conservar CC solo si procede de un análisis válido de código fuente. |

El texto adicional fuera de bloques completos se registra como incidencia de formato: si existe un artefacto inequívoco con punto de entrada, se evalúa normalmente, sin penalización independiente. El código se conserva sin correcciones. Las desviaciones de versión o una versión no verificable quedan marcadas y los bloques afectados se excluyen del contraste primario hasta que se resuelva la desviación.

La decisión sobre la causa del fallo se basa en los logs y en una comprobación del entorno con el mismo evaluador sobre una referencia. Consolidar para cada indicador el número de corridas planificadas, válidas y ausentes, desglosado por modelo y escenario. Un nulo representa ausencia de medida. Conservar la precisión completa en los cálculos y redondear solo al presentar tablas.

## Descriptivos y contraste por escenario

1. Construir en Python una tabla con una fila por corrida a partir de las fichas de `data/raw/<fase>/`. Guardarla en `data/processed/<fase>/corridas.csv` e incluir `corrida_id`, modelo, escenario, repetición, PFS, PM, NCLOC, DPM, CC y los estados de medición. Mostrar las tres repeticiones por modelo y escenario, su mediana y rango observado. Mostrar las diferencias de medianas entre pares por escenario en unidades originales.
2. Para cada indicador, resumir las tres repeticiones de cada combinación modelo–escenario con su mediana. Un bloque es elegible en el contraste primario si están disponibles las tres repeticiones de cada uno de los tres modelos para ese indicador. Reportar los bloques usados. Los bloques incompletos siguen visibles en los descriptivos. Con menos de dos bloques completos, presentar solo el análisis descriptivo.
3. Por indicador, usar la estadística de Friedman con rangos medios para empates. Obtener el valor p enumerando las seis permutaciones de las etiquetas de modelo dentro de cada bloque completo. Con los seis escenarios hay `6^6 = 46 656` combinaciones. Usar la proporción de permutaciones con estadística igual o superior a la observada. Si la estadística es degenerada porque los tres valores empatan en todos los bloques, registrar `p=1` y ausencia de diferencias observadas. La documentación de SciPy especifica las limitaciones de la aproximación por chi cuadrado en muestras pequeñas. [Friedman en SciPy](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.friedmanchisquare.html).
4. Ajustar los tres valores p primarios juntos con Holm y usar `α=0,05`. Para conservar los tres contrastes en la corrección cuando uno resulte no evaluable, usar `p=1` solo como marcador de ajuste, y reportar ese objetivo como no evaluable. Informar estadística, bloques, p crudo, p ajustado, medianas y diferencias. Considerar respaldada la hipótesis general si al menos un contraste primario supera el criterio de significación después del ajuste. Los resúmenes por pares describen la dirección y magnitud de las diferencias.
5. Como sensibilidad descriptiva, resumir el orden de los tres modelos dentro de cada uno de los tres casos de negocio promediando los rangos de sus dos escenarios si ambos están completos. Mostrar si el orden observado depende de una sola familia. Los contrastes suponen intercambiabilidad dentro de bloques bajo la hipótesis nula y autonomía de los bloques. Interpretar los resultados para estos escenarios, elegidos intencionalmente, teniendo en cuenta la afinidad entre escenarios de un mismo caso y el número reducido de bloques.

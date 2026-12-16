# Fichas de registro

Copiar las tres plantillas JSON a `data/raw/<fase>/<corrida_id>/`. `null` indica un campo pendiente o una observación ausente, con motivo en el campo correspondiente. El valor `0` representa una observación igual a cero. Usar fecha y hora UTC en ISO 8601, hashes SHA-256 en hexadecimal y rutas relativas a la raíz del repositorio. [Evidencia por corrida](../README.md).

| Ficha | Uso | Reglas de completitud |
| --- | --- | --- |
| [F01. Generación](F01.json) | Identifica condiciones, insumos, salida y versiones. | Registrar el modelo exacto, hash del prompt, archivos y hashes extraídos, y cada intento de transporte. |
| [F02. Pruebas](F02.json) | Conserva el estado funcional y el resultado por CP. | Registrar los 15 IDs aplicables. Los estados por CP son `aprobada`, `fallida`, `no_ejecutada_por_artefacto` y `sin_medicion`. `pruebas_aprobadas` cuenta solo aprobadas. Ante una causa externa que invalida la suite, PFS queda nulo. |
| [F03. Análisis estático](F03.json) | Registra configuración y medidas de SonarQube. | Guardar valores originales, proyecto, identificador de análisis, estado de tarea, inventario de fuentes y resultado derivado de DPM. |

En `resultados` de F02, cada entrada contiene `cp_id`, `estado`, `duracion_ms`, `detalle` y `ruta_evidencia`. En `archivos_generados` de F01, cada entrada contiene `ruta` y `sha256`. Para un incidente, registrar alcance, causa, evidencias y resolución dentro de la ficha afectada.

Para crear las fichas con los scripts, usar `generacion.json` como plantilla de metadatos de la respuesta y `sonar.json` para registrar la configuración del análisis estático. [Instrucciones](../../scripts/README.md).

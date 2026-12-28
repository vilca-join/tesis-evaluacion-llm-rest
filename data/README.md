# Datos del experimento

Usar `piloto` o `definitivo` como nombre de fase. El piloto lleva IDs con prefijo `PIL-`, como `PIL-S01-M1-R01`. Los archivos se enlazan mediante el mismo `corrida_id`. Esta es la ubicación prevista para los datos de la primera repetición definitiva de S03 con M1.

```text
data/
├── templates/
├── matriz-corridas.csv
├── raw/definitivo/S03-M1-R01/
│   ├── F01.json
│   ├── F02.json
│   ├── F03.json
│   ├── prompt.txt
│   └── respuesta-original.txt
└── processed/definitivo/
    └── corridas.csv
```

El script de corridas guarda las fichas y el prompt enviado con rutas relativas a la raíz del repositorio. Los JSON de solicitud y respuesta de proveedor se guardan en reports/<fase>/<corrida_id>/generacion/ con sus hashes y rutas en F01. El código y los reportes del ejemplo se guardan en `generated/definitivo/S03-M1-R01/src/` y `reports/definitivo/S03-M1-R01/`. [Instrucciones](../scripts/README.md) · [Plantillas](templates/README.md).

La matriz de 54 corridas está disponible para planificar el estudio. El consolidado registra una fila por corrida y mantiene en blanco las métricas pendientes de medición. Conservar una copia de trabajo de los datos, fuentes, reportes y hashes. Git excluye las carpetas de ejecución locales. [Matriz de corridas](matriz-corridas.csv) · [Plan de medición y análisis](../analysis/medicion-y-analisis.md).

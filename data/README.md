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
│   └── respuesta-original.txt
└── processed/definitivo/
    └── corridas.csv
```

Copiar las tres plantillas a `data/raw/<fase>/<corrida_id>/` y registrar rutas relativas a la raíz del repositorio en las fichas. El prompt, el código y los reportes del ejemplo se enlazan desde `prompts/S03.txt`, `generated/definitivo/S03-M1-R01/src/` y `reports/definitivo/S03-M1-R01/`, respectivamente. [Plantillas de registro](templates/README.md).

La matriz se puede exportar con `python scripts/preparar.py plan --salida data/matriz-corridas.csv`. El consolidado registra una fila por corrida según el plan de medición. Conservar una copia de trabajo de los datos, fuentes, reportes y hashes. Git excluye las carpetas de datos de ejecución locales. [Plan de medición y análisis](../analysis/medicion-y-analisis.md).

# Análisis del experimento

- El diseño experimental documenta los objetivos, hipótesis, variables, controles y muestra planificada. [Diseño experimental](diseno-experimental.md).
- El plan de medición define los indicadores, el tratamiento de datos ausentes y el contraste por escenario. [Medición y análisis](medicion-y-analisis.md).

Ejecutar el análisis con Python 3 desde la raíz del repositorio.

```powershell
python analysis/analizar.py --fase piloto
python analysis/analizar.py --fase definitivo
```

El script genera `corridas.csv` y `resumen.json` en `data/processed/<fase>/`. Cruza la matriz con las fichas disponibles, conserva las observaciones ausentes y calcula descriptivos. Los contrastes se calculan en la fase definitiva con los bloques completos de cada indicador. [Datos del experimento](../data/README.md).

"""Consolida las fichas del experimento y calcula los contrastes por escenario."""

import argparse
import csv
import json
from collections import Counter
from itertools import combinations, permutations, product
from pathlib import Path
from statistics import median


RAIZ = Path(__file__).resolve().parents[1]
MODELOS = ("M1", "M2", "M3")
INDICADORES = ("pfs_pct", "dpm_por_kloc", "cognitive_complexity")


def ficha(ruta, identificador):
    if not ruta.is_file():
        return {}
    datos = json.loads(ruta.read_text(encoding="utf-8-sig"))
    if datos["corrida_id"] != identificador:
        raise ValueError(f"ID de ficha incorrecto en {ruta}.")
    return datos


def consolidar(raiz, fase):
    filas = []
    with (raiz / "data" / "matriz-corridas.csv").open(encoding="utf-8-sig", newline="") as archivo:
        matriz = list(csv.DictReader(archivo))
    if fase == "piloto":
        matriz = [fila for fila in matriz if fila["repeticion"] == "R01" and fila["escenario_id"] in {"S01", "S04", "S06"}]
        for fila in matriz:
            fila["corrida_id"] = "PIL-" + fila["corrida_id"]

    for fila in matriz:
        identificador = fila["corrida_id"]
        carpeta = raiz / "data" / "raw" / fase / identificador
        f01, f02, f03 = (ficha(carpeta / f"F{numero:02d}.json", identificador) for numero in range(1, 4))
        pm = f03.get("software_quality_maintainability_issues")
        ncloc = f03.get("ncloc")
        pfs = f02.get("pfs_pct")
        if pfs is not None:
            aprobadas = f02["pruebas_aprobadas"]
            total = f02["pruebas_planificadas"]
            if total != 15 or not 0 <= aprobadas <= total or pfs != 100 * aprobadas / total:
                raise ValueError(f"PFS inconsistente en {identificador}.")
        filas.append({
            **fila,
            "modelo_id_api": f01.get("modelo_id_api"),
            "modelo_version": f01.get("modelo_version"),
            "estado_generacion": f01.get("estado_generacion"),
            "estado_formato": f01.get("estado_formato"),
            "desviacion_version": f01.get("desviacion_version"),
            "estado_evaluacion": f02.get("estado_evaluacion"),
            "estado_analisis": f03.get("estado_analisis"),
            "pfs_pct": pfs,
            "pm": pm,
            "ncloc": ncloc,
            "dpm_por_kloc": 1000 * pm / ncloc if pm is not None and ncloc else None,
            "cognitive_complexity": f03.get("cognitive_complexity"),
        })
    return filas


def rangos_dobles(valores):
    ordenados = sorted(valores)
    return tuple(2 * sum(otro < valor for otro in ordenados) + ordenados.count(valor) + 1 for valor in valores)


def friedman_exacto(bloques):
    """Enumera permutaciones intrabloque con la estadística de Friedman."""
    if len(bloques) < 2:
        return {"estadistica": None, "p": None, "permutaciones": 0}
    rangos = [rangos_dobles(bloque) for bloque in bloques]
    desempate = sum(frecuencia**3 - frecuencia for bloque in rangos for frecuencia in Counter(bloque).values())
    coeficiente = 1 - desempate / (len(bloques) * 24)
    total = 6 ** len(bloques)
    if not coeficiente:
        return {"estadistica": 0.0, "p": 1.0, "permutaciones": total}

    def suma_cuadrados(filas):
        return sum(sum(columna) ** 2 for columna in zip(*filas))

    observado = suma_cuadrados(rangos)
    extremos = sum(suma_cuadrados(orden) >= observado for orden in product(*(permutations(bloque) for bloque in rangos)))
    estadistica = (observado / (4 * len(bloques)) - 12 * len(bloques)) / coeficiente
    return {"estadistica": estadistica, "p": extremos / total, "permutaciones": total}


def resumen_indicador(filas, indicador, fase):
    escenarios = sorted({fila["escenario_id"] for fila in filas})
    observaciones = {}
    medianas = {}
    bloques = {}
    diferencia = {}
    reps = 3 if fase == "definitivo" else 1
    ordenar = -1 if indicador == "pfs_pct" else 1
    rangos = {}
    for escenario in escenarios:
        observaciones[escenario] = {}
        medianas[escenario] = {}
        for modelo in MODELOS:
            registros = [fila for fila in filas if fila["escenario_id"] == escenario and fila["modelo_id"] == modelo]
            valores = {fila["repeticion"]: fila[indicador] for fila in registros}
            medidos = [valor for valor in valores.values() if valor is not None]
            mediana = median(medidos) if medidos else None
            observaciones[escenario][modelo] = {
                "repeticiones": valores, "n_valido": len(medidos), "n_ausente": reps - len(medidos),
                "mediana": mediana, "rango": [min(medidos), max(medidos)] if medidos else None,
            }
            if len(medidos) == reps and not any(fila.get("desviacion_version") for fila in registros):
                medianas[escenario][modelo] = mediana
        actuales = medianas[escenario]
        diferencia[escenario] = {f"{a}-{b}": actuales[a] - actuales[b] for a, b in combinations(MODELOS, 2)
                                 if a in actuales and b in actuales}
        if len(actuales) == len(MODELOS):
            bloques[escenario] = tuple(actuales[modelo] for modelo in MODELOS)
            rangos[escenario] = rangos_dobles([ordenar * valor for valor in bloques[escenario]])

    sensibilidad = {}
    casos = sorted({fila["caso_id"] for fila in filas})
    for caso in casos:
        asociados = sorted({fila["escenario_id"] for fila in filas if fila["caso_id"] == caso})
        if len(asociados) == 2 and all(escenario in rangos for escenario in asociados):
            sensibilidad[caso] = {modelo: sum(rangos[e][i] for e in asociados) / 4 for i, modelo in enumerate(MODELOS)}

    contraste = friedman_exacto(list(bloques.values()) if fase == "definitivo" else [])
    contraste["escenarios_elegibles"] = list(bloques) if fase == "definitivo" else []
    return {"por_escenario": observaciones, "diferencias_de_medianas": diferencia, "friedman": contraste,
            "sensibilidad_rango_medio_por_caso": sensibilidad}


def ajustar_holm(resultados):
    orden = sorted(resultados, key=lambda indicador: resultados[indicador]["friedman"]["p"]
                   if resultados[indicador]["friedman"]["p"] is not None else 1)
    anterior = 0
    for indice, indicador in enumerate(orden):
        contraste = resultados[indicador]["friedman"]
        p = contraste["p"]
        if p is None:
            contraste.update(p_holm=None, significativo=None)
            continue
        anterior = max(anterior, min(1, (len(orden) - indice) * p))
        contraste.update(p_holm=anterior, significativo=anterior <= 0.05)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raiz", type=Path, default=RAIZ)
    parser.add_argument("--fase", choices=("piloto", "definitivo"), default="definitivo")
    parser.add_argument("--salida", type=Path)
    args = parser.parse_args()
    try:
        filas = consolidar(args.raiz, args.fase)
        indicadores = {indicador: resumen_indicador(filas, indicador, args.fase) for indicador in INDICADORES}
        ajustar_holm(indicadores)
        salida = args.salida or args.raiz / "data" / "processed" / args.fase
        salida.mkdir(parents=True, exist_ok=True)
        with (salida / "corridas.csv").open("w", encoding="utf-8", newline="") as archivo:
            tabla = csv.DictWriter(archivo, fieldnames=list(filas[0]), lineterminator="\n")
            tabla.writeheader()
            tabla.writerows(filas)
        evaluables = [item["friedman"]["significativo"] for item in indicadores.values()
                     if item["friedman"]["significativo"] is not None]
        resumen = {"fase": args.fase, "corridas_planificadas": len(filas), "indicadores": indicadores,
                   "hipotesis_general_respaldada": any(evaluables) if evaluables else None}
        (salida / "resumen.json").write_text(json.dumps(resumen, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{len(filas)} corridas planificadas en {salida}")
    except (OSError, ValueError, TypeError, KeyError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()

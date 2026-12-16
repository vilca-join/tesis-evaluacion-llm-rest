"""Descarga las medidas y el inventario de archivos de una tarea de SonarQube."""

import argparse
import json
import os
import time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from corrida import METRICAS, guardar_json, leer_json, utc


def consultar(servidor, token, ruta, parametros=None):
    url = servidor.rstrip('/') + '/' + ruta
    if parametros:
        url += '?' + urlencode(parametros)
    solicitud = Request(url)
    solicitud.add_unredirected_header("Authorization", f"Bearer {token}")
    with urlopen(solicitud, timeout=10) as respuesta:
        return respuesta.read().decode("utf-8")


def exportar(consultar_api, tarea_id, configuracion, limite_espera=180):
    limite = time.monotonic() + limite_espera
    while True:
        tarea = json.loads(consultar_api("api/ce/task", {"id": tarea_id}))["task"]
        if tarea["status"] == "SUCCESS":
            break
        if tarea["status"] not in {"PENDING", "IN_PROGRESS"} or time.monotonic() >= limite:
            raise ValueError(f"Tarea de SonarQube sin resultado: {tarea['status']}.")
        time.sleep(2)

    proyecto = tarea["componentKey"]
    parametros = {"component": proyecto, "metricKeys": ",".join(METRICAS)}
    medidas = json.loads(consultar_api("api/measures/component", parametros))
    arbol = json.loads(consultar_api("api/components/tree", {"component": proyecto, "qualifiers": "FIL", "ps": 500}))
    if arbol["paging"]["total"] != len(arbol["components"]):
        raise ValueError("El inventario de fuentes de SonarQube quedó incompleto.")
    fuentes = sorted(fuente["path"] for fuente in arbol["components"])
    if any(not fuente.startswith("src/") or not fuente.endswith(".js") for fuente in fuentes):
        raise ValueError("SonarQube analizó archivos ajenos al alcance JavaScript bajo src/.")
    metadatos = {
        **configuracion,
        "proyecto_sonar": proyecto,
        "tarea_sonar_id": tarea_id,
        "analisis_sonar_id": tarea["analysisId"],
        "version_sonarqube": consultar_api("api/server/version").strip(),
        "fin_utc": utc(),
        "fuentes_analizadas": fuentes,
    }
    return medidas, metadatos


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tarea", type=Path, required=True, help="Archivo report-task.txt del scanner.")
    parser.add_argument("--configuracion", type=Path, required=True)
    parser.add_argument("--salida", type=Path, required=True)
    args = parser.parse_args()
    servidor = os.environ.get("SONAR_HOST_URL")
    token = os.environ.get("SONAR_TOKEN")
    if not servidor or not token:
        parser.error("Definir SONAR_HOST_URL y SONAR_TOKEN en el entorno del evaluador.")
    try:
        propiedades = dict(linea.split('=', 1) for linea in args.tarea.read_text(encoding="utf-8").splitlines() if '=' in linea)
        configuracion = leer_json(args.configuracion)
        if configuracion.get("modo") != "MQR" or not configuracion.get("perfil_javascript_id"):
            raise ValueError("Registrar el modo MQR y el perfil JavaScript usado por el proyecto.")

        def consultar_api(ruta, parametros=None):
            return consultar(servidor, token, ruta, parametros)

        medidas, metadatos = exportar(consultar_api, propiedades["ceTaskId"], configuracion)
        guardar_json(args.salida / "medidas.json", medidas)
        guardar_json(args.salida / "metadatos.json", metadatos)
    except (OSError, ValueError, KeyError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()

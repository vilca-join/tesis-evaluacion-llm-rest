"""Registra una respuesta del modelo e importa evidencia de una corrida."""

import argparse
import hashlib
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path, PurePosixPath
from shutil import copyfile
from tempfile import NamedTemporaryFile

from preparar import RAIZ


ID_CORRIDA = re.compile(r"(?:(PIL)-)?(S0[1-6])-(M[1-3])-(R0[1-3])")
BLOQUE = re.compile(r"^<<<FILE ([^\r\n]+)>>>\r?\n(.*?)^<<<END FILE>>>\r?$", re.M | re.S)
ARCHIVO_JS = re.compile(r"src/(?:[\w-]+/)*[\w.-]+\.js", re.ASCII)
FALLOS_ARTEFACTO = {"sin_fuentes", "sin_entrada", "extraccion_ambigua"}
METRICAS = ("software_quality_maintainability_issues", "ncloc", "cognitive_complexity")


def utc():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def sha(datos):
    return hashlib.sha256(datos).hexdigest()


def leer_json(ruta):
    return json.loads(ruta.read_text(encoding="utf-8-sig"))


def guardar_json(ruta, datos):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    contenido = json.dumps(datos, ensure_ascii=False, indent=2) + "\n"
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=ruta.parent, delete=False) as archivo:
        temporal = Path(archivo.name)
        archivo.write(contenido)
    try:
        temporal.replace(ruta)
    finally:
        temporal.unlink(missing_ok=True)


def plantilla(ficha):
    return leer_json(RAIZ / "data" / "templates" / f"{ficha}.json")


def copiar_evidencia(origen, destino, prefijo):
    destino.mkdir(parents=True, exist_ok=True)
    evidencia = destino / f"{prefijo}-{sha(origen.read_bytes())[:16]}{origen.suffix}"
    if origen.resolve() != evidencia.resolve():
        copyfile(origen, evidencia)
    return evidencia


def extraer(texto):
    archivos = {}
    nombres = set()
    incidencias = []
    for bloque in BLOQUE.finditer(texto):
        nombre, contenido = bloque.groups()
        clave = nombre.casefold()
        partes = PurePosixPath(nombre).parts
        if (not ARCHIVO_JS.fullmatch(nombre) or '..' in partes
                or any(re.fullmatch(r"(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])", parte.split('.')[0], re.I) for parte in partes)
                or re.search(r'^<<<FILE ', contenido, re.M)):
            incidencias.append(f"Bloque descartado: {nombre!r}.")
            continue
        if clave in nombres:
            incidencias.append(f"Ruta duplicada ambigua: {nombre!r}.")
            continue
        archivos[nombre] = contenido.encode("utf-8")
        nombres.add(clave)
    if BLOQUE.sub('', texto).strip():
        incidencias.append("La respuesta contiene texto fuera de bloques completos.")
    return archivos, incidencias


def registrar(args, raw, generado, raiz, fase, escenario, modelo, repeticion):
    if raw.exists() or generado.exists():
        raise ValueError("La corrida ya tiene un directorio. Conservar la evidencia existente.")
    f01 = plantilla("F01")
    metadatos = leer_json(args.metadatos)
    for campo in ("proveedor", "modelo_id_api", "modelo_version"):
        if not metadatos.get(campo):
            raise ValueError(f"Falta {campo} en los metadatos de generación.")
    for campo in (plantilla("generacion").keys() & f01.keys()):
        if campo in metadatos:
            f01[campo] = metadatos[campo]

    prompt_original = (args.prompt or RAIZ / "prompts" / f"{escenario}.txt").read_bytes()
    original = args.respuesta.read_bytes() if args.respuesta else None
    archivos, incidencias = extraer(original.decode("utf-8")) if original is not None else ({}, [])
    if original is None:
        estado = "sin_respuesta"
    elif any(i.startswith("Ruta duplicada ambigua:") for i in incidencias):
        estado = "extraccion_ambigua"
        archivos = {}
    elif "src/server.js" not in archivos:
        estado = "sin_entrada" if archivos else "sin_fuentes"
    else:
        estado = "materializada"

    f01["estado_formato"] = ("sin_respuesta" if original is None else "con_incidencias" if incidencias or not archivos else "conforme")
    raw.mkdir(parents=True, exist_ok=False)
    prompt_ruta = raw / "prompt.txt"
    prompt_ruta.write_bytes(prompt_original)
    f01.update(corrida_id=args.corrida_id, fase=fase, escenario_id=escenario, modelo_id_estudio=modelo,
               repeticion=repeticion, prompt_ruta=prompt_ruta.relative_to(raiz).as_posix(),
               prompt_sha256=sha(prompt_original), estado_generacion=estado, incidentes=incidencias)
    if original is not None:
        respuesta = raw / "respuesta-original.txt"
        respuesta.write_bytes(original)
        f01.update(respuesta_original_ruta=respuesta.relative_to(raiz).as_posix(), respuesta_original_sha256=sha(original))
    for nombre, contenido in archivos.items():
        destino = generado / nombre
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(contenido)
        f01["archivos_generados"].append({"ruta": destino.relative_to(raiz).as_posix(), "sha256": sha(contenido)})
    guardar_json(raw / "F01.json", f01)
    return f01["estado_generacion"]


def resultados_reportados(suites):
    for suite in suites:
        yield from resultados_reportados(suite.get("suites", []))
        for spec in suite.get("specs", []):
            for test in spec["tests"]:
                yield spec["title"], test, test["results"]


def importar_funcional(args, raw, reportes, raiz, escenario, generacion):
    ids = [f"CP-{escenario}-{numero:02d}" for numero in range(1, 13)] + [f"CP-COM-{n:02d}" for n in range(1, 4)]
    f02 = plantilla("F02")
    f02.update(corrida_id=args.corrida_id, version_playwright=args.version_playwright,
               version_node=args.version_node, version_express=args.version_express,
               entorno_id=args.entorno, revision_git_suite=args.revision, version_postgresql=args.version_postgresql,
               version_pg=args.version_pg, esquema_sha256=sha((RAIZ / "database" / f"{escenario}.sql").read_bytes()),
               seed_sha256=sha((RAIZ / "database" / "S05.seed.sql").read_bytes()) if escenario == "S05" else None)
    observado = {}
    evidencia = None
    fallo_generado = generacion in FALLOS_ARTEFACTO
    incidente = args.incidente
    if generacion == "sin_respuesta":
        incidente = incidente or "No se recibió una respuesta válida del proveedor."
    if args.reporte and fallo_generado:
        raise ValueError("Un artefacto no materializable no debe ejecutarse.")
    if args.reporte and generacion == "sin_respuesta":
        raise ValueError("No existe una respuesta que evaluar.")
    if args.reporte:
        reporte = leer_json(args.reporte)
        evidencia = copiar_evidencia(args.reporte, reportes / "playwright", "reporte")
        estadisticas = reporte.get("stats", {})
        if estadisticas.get("startTime"):
            inicio = datetime.fromisoformat(estadisticas["startTime"])
            f02["inicio_utc"] = inicio.isoformat()
            if estadisticas.get("duration") is not None:
                f02["fin_utc"] = (inicio + timedelta(milliseconds=estadisticas["duration"])).isoformat()
        if reporte.get("errors") and not incidente:
            incidente = "Playwright registró errores generales."
        for identificador, prueba, intentos in resultados_reportados(reporte["suites"]):
            if identificador not in ids or identificador in observado or len(intentos) > 1:
                raise ValueError(f"Inventario de pruebas inválido: {identificador}.")
            intento = intentos[0] if intentos else {}
            anotaciones = prueba.get("annotations", []) + intento.get("annotations", [])
            if any(a.get("description") == "infraestructura" for a in anotaciones):
                incidente = incidente or "Fallo de infraestructura del evaluador."
            arranque_fallido = any(a.get("description") == "arranque_api" for a in anotaciones)
            observado[identificador] = intento, arranque_fallido
        if set(observado) == set(ids) and all(arranque for _, arranque in observado.values()):
            fallo_generado = args.confirmar_fallo_arranque
            if not fallo_generado and not incidente:
                incidente = "Confirmar la causa del fallo de arranque mediante el control de referencia."
    elif not fallo_generado and not incidente:
        raise ValueError("Indicar un reporte de Playwright o describir el incidente que impidió la medición.")

    if incidente:
        f02["incidentes"].append(incidente)
    ruta = evidencia.relative_to(raiz).as_posix() if evidencia else None
    f02["reporte_playwright_ruta"] = ruta
    f02["logs_arranque_ruta"] = ruta
    for identificador in ids:
        intento, _ = observado.get(identificador, ({}, False))
        estado = {"passed": "aprobada", "failed": "fallida", "timedOut": "fallida"}.get(intento.get("status"), "sin_medicion")
        if fallo_generado and not incidente:
            estado = "no_ejecutada_por_artefacto"
        error = intento.get("error") or {}
        f02["resultados"].append({"cp_id": identificador, "estado": estado, "duracion_ms": intento.get("duration"),
                                 "detalle": error.get("message"), "ruta_evidencia": ruta})
    completo = all(resultado["estado"] != "sin_medicion" for resultado in f02["resultados"])
    if completo and not incidente:
        aprobadas = sum(resultado["estado"] == "aprobada" for resultado in f02["resultados"])
        f02.update(pruebas_aprobadas=aprobadas, pfs_pct=100 * aprobadas / len(ids),
                   estado_evaluacion="fallo_artefacto" if fallo_generado else "evaluada")
    else:
        f02["estado_evaluacion"] = "sin_medicion"
    guardar_json(raw / "F02.json", f02)
    return f02["estado_evaluacion"]


def importar_sonar(args, raw, reportes, raiz):
    f03 = plantilla("F03")
    metadatos = leer_json(args.metadatos)
    if metadatos.get("modo") != "MQR":
        raise ValueError("Confirmar en los metadatos que el servidor se usó en modo MQR.")
    for campo in ("proyecto_sonar", "analisis_sonar_id", "tarea_sonar_id", "perfil_javascript_id", "fuentes_analizadas"):
        if not metadatos.get(campo):
            raise ValueError(f"Falta {campo} en los metadatos del análisis completado.")
    campos_derivados = {*METRICAS, "corrida_id", "dpm_por_kloc", "medidas_originales_ruta", "logs_scanner_ruta"}
    for campo in (f03.keys() & metadatos.keys()) - campos_derivados:
        f03[campo] = metadatos[campo]
    componente = leer_json(args.medidas)["component"]
    if f03["proyecto_sonar"] != componente["key"]:
        raise ValueError("El proyecto del reporte no coincide con los metadatos.")
    medidas = {medida["metric"]: medida.get("value") for medida in componente["measures"]}
    for clave in METRICAS:
        if medidas.get(clave) is not None:
            if not re.fullmatch(r"[0-9]+", str(medidas[clave])):
                raise ValueError(f"Medida fuera de formato entero no negativo: {clave}.")
            f03[clave] = int(medidas[clave])
    pm, ncloc, cc = (f03[clave] for clave in METRICAS)
    if pm is not None and ncloc:
        f03["dpm_por_kloc"] = 1000 * pm / ncloc
    destino = reportes / "sonarqube"
    medidas_originales = copiar_evidencia(args.medidas, destino, "medidas")
    f03.update(corrida_id=args.corrida_id, medidas_originales_ruta=medidas_originales.relative_to(raiz).as_posix(),
               estado_analisis="completo" if None not in (pm, ncloc, cc) and ncloc else "parcial")
    if args.log:
        f03["logs_scanner_ruta"] = copiar_evidencia(args.log, destino, "scanner").relative_to(raiz).as_posix()
    guardar_json(raw / "F03.json", f03)
    return f03["estado_analisis"]


def verificar_fuentes(raiz, generado, f01):
    esperados = {a["ruta"]: a["sha256"] for a in f01["archivos_generados"]}
    if not generado.exists():
        if esperados:
            raise ValueError("No existe el directorio de las fuentes registradas.")
        return
    reales = {p.relative_to(raiz).as_posix(): sha(p.read_bytes())
               for p in (generado / "src").rglob("*.js") if p.is_file() and not p.is_symlink()}
    if reales != esperados:
        raise ValueError("El inventario o hash de las fuentes difiere de F01.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raiz", type=Path, default=RAIZ, help="Directorio de salida de la evidencia.")
    comandos = parser.add_subparsers(dest="accion", required=True)
    registro = comandos.add_parser("registrar")
    origen = registro.add_mutually_exclusive_group(required=True)
    origen.add_argument("--respuesta", type=Path)
    origen.add_argument("--sin-respuesta", action="store_true")
    registro.add_argument("--metadatos", type=Path, required=True)
    registro.add_argument("--prompt", type=Path)
    funcional = comandos.add_parser("funcional")
    funcional.add_argument("--reporte", type=Path)
    funcional.add_argument("--incidente")
    funcional.add_argument("--confirmar-fallo-arranque", action="store_true")
    for opcion in ("version-playwright", "version-node", "version-express", "version-postgresql", "version-pg", "entorno", "revision"):
        funcional.add_argument(f"--{opcion}")
    sonar = comandos.add_parser("sonar")
    origen_sonar = sonar.add_mutually_exclusive_group(required=True)
    origen_sonar.add_argument("--medidas", type=Path)
    origen_sonar.add_argument("--incidente")
    sonar.add_argument("--metadatos", type=Path)
    sonar.add_argument("--log", type=Path)
    for comando in (registro, funcional, sonar):
        comando.add_argument("corrida_id")
    args = parser.parse_args()
    partes = ID_CORRIDA.fullmatch(args.corrida_id)
    if not partes:
        parser.error("ID esperado: S01-M1-R01 o PIL-S01-M1-R01.")
    piloto, escenario, modelo, repeticion = partes.groups()
    fase = "piloto" if piloto else "definitivo"
    raiz = args.raiz.resolve()
    raw = raiz / "data" / "raw" / fase / args.corrida_id
    generado = raiz / "generated" / fase / args.corrida_id
    reportes = raiz / "reports" / fase / args.corrida_id
    try:
        if args.accion == "registrar":
            estado = registrar(args, raw, generado, raiz, fase, escenario, modelo, repeticion)
        else:
            f01 = leer_json(raw / "F01.json")
            verificar_fuentes(raiz, generado, f01)
            if args.accion == "funcional":
                estado = importar_funcional(args, raw, reportes, raiz, escenario, f01["estado_generacion"])
            elif args.incidente:
                f03 = plantilla("F03")
                f03.update(corrida_id=args.corrida_id, estado_analisis="sin_medicion",
                           incidentes=[args.incidente])
                guardar_json(raw / "F03.json", f03)
                estado = "sin_medicion"
            else:
                if not args.metadatos:
                    raise ValueError("Indicar --metadatos para importar medidas.")
                meta = leer_json(args.metadatos)
                prefijo = generado.relative_to(raiz).as_posix() + "/"
                fuentes_esperadas = sorted(a["ruta"].removeprefix(prefijo) for a in f01["archivos_generados"])
                if sorted(meta.get("fuentes_analizadas", [])) != fuentes_esperadas:
                    raise ValueError("SonarQube no incluyó exactamente el inventario de F01.")
                estado = importar_sonar(args, raw, reportes, raiz)
        print(f"{args.corrida_id}: {estado}")
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()

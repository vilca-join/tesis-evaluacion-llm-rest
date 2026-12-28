"""Ejecuta el plan de solicitudes independientes y conserva evidencia íntegra."""
import argparse
import csv
import json
import os
import re
import subprocess
from pathlib import Path
from urllib import error, parse, request

import corrida
from preparar import RAIZ

class SinRedirecciones(request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


PROVEEDORES = {
    "M1": ("openai", "OPENAI_API_KEY", {"temperature", "top_p", "reasoning_effort"}),
    "M2": ("anthropic", "ANTHROPIC_API_KEY", {"temperature", "top_p", "top_k", "thinking"}),
    "M3": ("google", "GEMINI_API_KEY", {"temperature", "topP", "topK", "thinkingConfig"}),
}


def plan(fase, corrida_id=None):
    with (RAIZ / "data/matriz-corridas.csv").open(encoding="utf-8-sig", newline="") as archivo:
        filas = list(csv.DictReader(archivo))
    if fase == "piloto":
        filas = [f for f in filas if f["escenario_id"] in {"S01", "S04", "S06"} and f["repeticion"] == "R01"]
        for f in filas:
            f["corrida_id"] = "PIL-" + f["corrida_id"]
    if corrida_id:
        filas = [f for f in filas if f["corrida_id"] == corrida_id]
    if not filas:
        raise ValueError("No hay corridas seleccionadas para esa fase.")
    return filas


def validar_configuracion(config):
    if set(config) != set(PROVEEDORES):
        raise ValueError("Se requieren M1, M2 y M3.")
    for modelo, (proveedor, _, permitidos) in PROVEEDORES.items():
        entrada = config[modelo]
        if set(entrada) != {"proveedor", "modelo_id_api", "modelo_version_prevista", "max_tokens", "parametros"}:
            raise ValueError(f"{modelo}: campos de configuración inválidos.")
        if entrada["proveedor"] != proveedor:
            raise ValueError(f"{modelo}: proveedor incorrecto.")
        for campo in ("modelo_id_api", "modelo_version_prevista"):
            valor = entrada[campo]
            if not isinstance(valor, str) or not re.fullmatch(r"[a-zA-Z0-9._:-]+", valor):
                raise ValueError(f"{modelo}: completar {campo} con el identificador exacto.")
        if type(entrada["max_tokens"]) is not int or entrada["max_tokens"] <= 0:
            raise ValueError(f"{modelo}: max_tokens debe ser un entero positivo.")
        parametros = entrada["parametros"]
        if not isinstance(parametros, dict) or set(parametros) - permitidos:
            raise ValueError(f"{modelo}: parámetros no permitidos.")


def construir(entrada, prompt, token):
    proveedor, modelo, maximo, params = (entrada[k] for k in ("proveedor", "modelo_id_api", "max_tokens", "parametros"))
    cabeceras = {"Content-Type": "application/json"}
    if proveedor == "openai":
        url = "https://api.openai.com/v1/chat/completions"
        cuerpo = {"model": modelo, "messages": [{"role": "user", "content": prompt}],
                  "max_completion_tokens": maximo, "n": 1, **params}
        cabeceras["Authorization"] = f"Bearer {token}"
    elif proveedor == "anthropic":
        url = "https://api.anthropic.com/v1/messages"
        cuerpo = {"model": modelo, "messages": [{"role": "user", "content": prompt}], "max_tokens": maximo, **params}
        cabeceras.update({"x-api-key": token, "anthropic-version": "2023-06-01"})
    else:
        url = "https://generativelanguage.googleapis.com/v1beta/models/" + parse.quote(modelo, safe="") + ":generateContent"
        cuerpo = {"contents": [{"role": "user", "parts": [{"text": prompt}]}],
                  "generationConfig": {"maxOutputTokens": maximo, "candidateCount": 1, **params}}
        cabeceras["x-goog-api-key"] = token
    return url, cuerpo, cabeceras


def interpretar(proveedor, respuesta):
    """Extrae texto visible, sin convertir razonamiento interno en código."""
    if not isinstance(respuesta, dict) or "error" in respuesta:
        raise ValueError("Respuesta de proveedor no válida.")
    if proveedor == "openai":
        candidato = respuesta["choices"][0]
        mensaje = candidato["message"]
        texto = mensaje.get("content") or ""
        fin = candidato.get("finish_reason") or ("refusal" if mensaje.get("refusal") else None)
        version = respuesta.get("model")
        identificador = respuesta.get("id")
        uso = respuesta.get("usage")
    elif proveedor == "anthropic":
        texto = "".join(b["text"] for b in respuesta["content"] if b.get("type") == "text")
        fin = respuesta.get("stop_reason")
        version, identificador, uso = (respuesta.get(k) for k in ("model", "id", "usage"))
    else:
        candidatos = respuesta.get("candidates", [])
        if not candidatos and not respuesta.get("promptFeedback"):
            raise ValueError("Gemini no devolvió candidato ni información de bloqueo.")
        candidato = candidatos[0] if candidatos else {}
        texto = "".join(p.get("text", "") for p in candidato.get("content", {}).get("parts", []) if not p.get("thought"))
        fin = candidato.get("finishReason") or respuesta.get("promptFeedback", {}).get("blockReason")
        version, identificador, uso = (respuesta.get(k) for k in ("modelVersion", "responseId", "usageMetadata"))
    if not isinstance(texto, str):
        raise ValueError("El proveedor no entregó texto.")
    return texto, fin, version, identificador, uso


def solicitar(fila, config, fase, revision, timeout):
    cid = fila["corrida_id"]
    modelo, escenario, repeticion = (fila[k] for k in ("modelo_id", "escenario_id", "repeticion"))
    entrada = config[modelo]
    proveedor, clave_env, _ = PROVEEDORES[modelo]
    raw = RAIZ / "data/raw" / fase / cid
    generado = RAIZ / "generated" / fase / cid
    evidencia = RAIZ / "reports" / fase / cid / "generacion"
    if raw.exists() or generado.exists() or evidencia.exists():
        raise ValueError(f"{cid} ya tiene evidencia o un intento pendiente. No se repetirá automáticamente.")
    prompt_path = RAIZ / "prompts" / f"{escenario}.txt"
    prompt = prompt_path.read_bytes().decode("utf-8")
    url, cuerpo, headers = construir(entrada, prompt, os.environ[clave_env])
    evidencia.mkdir(parents=True, exist_ok=False)
    req = evidencia / "solicitud.json"
    req.write_bytes(json.dumps(cuerpo, ensure_ascii=False, indent=2).encode("utf-8"))
    meta = corrida.plantilla("generacion")
    meta.update(proveedor=proveedor, modelo_id_api=entrada["modelo_id_api"],
                modelo_version=entrada["modelo_version_prevista"], modelo_version_prevista=entrada["modelo_version_prevista"],
                revision_git_protocolo=revision, inicio_utc=corrida.utc(), endpoint_proveedor=url,
                configuracion_efectiva={**entrada, "api_revision": headers.get("anthropic-version")},
                solicitud_proveedor_ruta=req.relative_to(RAIZ).as_posix(), solicitud_proveedor_sha256=corrida.sha(req.read_bytes()))
    meta_path = evidencia / "metadatos.json"
    corrida.guardar_json(meta_path, meta)
    original, datos, status, id_solicitud, causa = None, None, None, None, None
    try:
        solicitud = request.Request(url, data=req.read_bytes(), headers=headers, method="POST")
        with request.build_opener(SinRedirecciones()).open(solicitud, timeout=timeout) as respuesta:
            status = respuesta.status
            id_solicitud = respuesta.headers.get("x-request-id") or respuesta.headers.get("request-id")
            datos = respuesta.read()
    except error.HTTPError as e:
        status = e.code
        id_solicitud = e.headers.get("x-request-id") or e.headers.get("request-id")
        datos = e.read()
        causa = f"HTTP {status}"
    except (OSError, error.URLError) as e:
        # No conservar secretos ni cabeceras de autenticación en logs.
        causa = type(e).__name__
    if datos is not None:
        respuesta_path = evidencia / "respuesta-proveedor.json"
        respuesta_path.write_bytes(datos)
        meta.update(respuesta_proveedor_ruta=respuesta_path.relative_to(RAIZ).as_posix(),
                    respuesta_proveedor_sha256=corrida.sha(datos))
        if causa is None:
            try:
                texto, fin, version, identificador, uso = interpretar(proveedor, json.loads(datos))
                original = evidencia / "respuesta-original.txt"
                original.write_bytes(texto.encode("utf-8"))
                meta.update(motivo_fin_proveedor=fin, modelo_version_reportada=version,
                            id_respuesta_proveedor=identificador, uso_tokens=uso,
                            modelo_version=version or entrada["modelo_version_prevista"],
                            desviacion_version=version != entrada["modelo_version_prevista"])
            except (ValueError, KeyError, IndexError, TypeError, AttributeError):
                causa = "Respuesta de proveedor no interpretable."
    meta.update(fin_utc=corrida.utc(), id_solicitud_proveedor=id_solicitud,
                intentos_transporte=[{"inicio_utc": meta["inicio_utc"], "fin_utc": corrida.utc(),
                                      "http": status, "incidente": causa}])
    corrida.guardar_json(meta_path, meta)
    args = argparse.Namespace(corrida_id=cid, metadatos=meta_path, prompt=prompt_path, respuesta=original)
    estado = corrida.registrar(args, raw, generado, RAIZ, fase, escenario, modelo, repeticion)
    print(f"{cid}: {estado}", flush=True)
    if causa or meta["desviacion_version"] or not meta["modelo_version_reportada"]:
        raise ValueError(f"{cid}: generación detenida; revisar transporte/versión en la evidencia antes de continuar.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--fase", choices=["piloto", "definitivo"], required=True)
    parser.add_argument("--config", type=Path, help="Copia local completada de data/templates/modelos.json")
    parser.add_argument("--corrida", help="Una sola corrida del plan")
    parser.add_argument("--ejecutar", action="store_true", help="Autoriza solicitudes reales de pago.")
    parser.add_argument("--timeout", type=int, default=300)
    args = parser.parse_args()
    try:
        filas = plan(args.fase, args.corrida)
        print("\n".join(f["corrida_id"] for f in filas))
        print(f"{len(filas)} corridas seleccionadas.")
        if not args.ejecutar:
            if args.config:
                validar_configuracion(corrida.leer_json(args.config))
            print("Simulación: no se enviaron solicitudes.")
            return
        if not args.config or args.timeout <= 0:
            raise ValueError("Indicar --config y un timeout positivo.")
        config = corrida.leer_json(args.config)
        validar_configuracion(config)
        revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=RAIZ, text=True).strip()
        if subprocess.check_output(["git", "status", "--porcelain"], cwd=RAIZ, text=True).strip():
            raise ValueError("Congelar los cambios del protocolo en Git antes de ejecutar.")
        for fila in filas:
            cid = fila["corrida_id"]
            if not os.environ.get(PROVEEDORES[fila["modelo_id"]][1]):
                raise ValueError(f"Falta la variable de entorno del proveedor de {cid}.")
            if any((RAIZ / base / args.fase / cid).exists() for base in ("data/raw", "generated", "reports")):
                raise ValueError(f"{cid}: ya tiene datos. Seleccionar la siguiente corrida pendiente con --corrida.")
        congelada = RAIZ / "reports" / args.fase / "configuracion-congelada.json"
        configuracion = {"revision_git_protocolo": revision, "modelos": config, "timeout_segundos": args.timeout}
        if congelada.exists():
            if corrida.leer_json(congelada) != configuracion:
                raise ValueError("La configuración o revisión de esta fase difiere de la congelada. Documentar la desviación.")
        else:
            corrida.guardar_json(congelada, configuracion)
        for fila in filas:
            solicitar(fila, config, args.fase, revision, args.timeout)
    except (ValueError, OSError, subprocess.CalledProcessError) as e:
        parser.exit(1, f"{e}\n")


if __name__ == "__main__":
    main()

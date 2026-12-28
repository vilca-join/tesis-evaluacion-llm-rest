"""Valida el diseño documental y prepara los insumos de generación."""

import argparse
import csv
import io
import re
import sys
from itertools import permutations
from pathlib import Path


RAIZ = Path(__file__).resolve().parents[1]
ESCENARIOS = {
    "S01": "C01",
    "S02": "C01",
    "S03": "C02",
    "S04": "C02",
    "S05": "C03",
    "S06": "C03",
}
MODELOS = ("M1", "M2", "M3")
REPETICIONES = ("R01", "R02", "R03")


def plan():
    """Devuelve los IDs en un orden balanceado por posición de modelo."""
    ordenes = tuple(permutations(MODELOS))
    salida = io.StringIO()
    tabla = csv.writer(salida, lineterminator="\n")
    tabla.writerow(("corrida_id", "caso_id", "escenario_id", "modelo_id", "repeticion"))
    for indice, (escenario, caso) in enumerate(ESCENARIOS.items()):
        for desplazamiento, repeticion in enumerate(REPETICIONES):
            orden = ordenes[(indice + desplazamiento) % len(ordenes)]
            for modelo in orden:
                corrida = f"{escenario}-{modelo}-{repeticion}"
                tabla.writerow((corrida, caso, escenario, modelo, repeticion))
    return salida.getvalue()


def prompt(escenario):
    archivos = (
        RAIZ / "prompts" / "base.md",
        RAIZ / "scenarios" / "contrato-comun.md",
        RAIZ / "scenarios" / f"{escenario}.md",
    )
    base = "\n\n".join(archivo.read_text(encoding="utf-8").strip() for archivo in archivos)
    esquema = (RAIZ / "database" / f"{escenario}.sql").read_text(encoding="utf-8").strip()
    return base + "\n\n## Esquema PostgreSQL proporcionado (solo estructura)\n\n```sql\n" + esquema + "\n```\n"


def validar():
    comun = (RAIZ / "scenarios" / "contrato-comun.md").read_text(encoding="utf-8")
    requisitos_comunes = set(re.findall(r"\*\*(RF-COM-\d{2})\.", comun))
    errores = []
    for etiqueta in ("COM", *ESCENARIOS):
        requisitos = set()
        if etiqueta == "COM":
            archivo_pruebas = RAIZ / "tests" / "README.md"
            cantidad = 3
        else:
            archivo_pruebas = RAIZ / "tests" / f"{etiqueta}.md"
            especificacion = RAIZ / "scenarios" / f"{etiqueta}.md"
            requisitos = set(re.findall(
                rf"^\| (RF-{etiqueta}-\d{{2}}) \|", especificacion.read_text(encoding="utf-8"), re.M
            ))
            cantidad = 12

        pruebas = re.findall(
            rf"^\| (CP-{etiqueta}-\d{{2}}) \| ([^|]+) \|",
            archivo_pruebas.read_text(encoding="utf-8"),
            re.M,
        )
        ids = [identificador for identificador, _ in pruebas]
        esperados = [f"CP-{etiqueta}-{numero:02d}" for numero in range(1, cantidad + 1)]
        if ids != esperados:
            errores.append(f"{etiqueta}: inventario de pruebas distinto del esperado.")
        cubiertos = set()
        for identificador, columna in pruebas:
            referencias = set(columna.strip().split(", "))
            invalidos = sorted(referencias - requisitos - requisitos_comunes)
            if invalidos:
                errores.append(f"{identificador}: requisitos desconocidos {', '.join(invalidos)}.")
            if etiqueta != "COM" and referencias.isdisjoint(requisitos):
                errores.append(f"{identificador}: falta un requisito del escenario.")
            cubiertos.update(referencias)
        if requisitos - cubiertos:
            errores.append(f"{etiqueta}: requisitos sin prueba {', '.join(sorted(requisitos - cubiertos))}.")

    if errores:
        raise ValueError("\n".join(errores))
    return "Trazabilidad correcta. 6 escenarios, 72 pruebas específicas y 3 transversales.\n"


def main():
    argumentos = argparse.ArgumentParser(description=__doc__)
    comandos = argumentos.add_subparsers(dest="comando", required=True)
    comandos.add_parser("validar", help="Comprueba IDs y cobertura de requisitos documentados.")
    comando_plan = comandos.add_parser("plan", help="Emite la matriz CSV de corridas.")
    comando_prompt = comandos.add_parser("prompt", help="Compone el texto de un escenario.")
    comando_prompt.add_argument("escenario", choices=ESCENARIOS)
    for comando in (comando_plan, comando_prompt):
        comando.add_argument("--salida", type=Path, help="Guarda el resultado como UTF-8 con líneas LF.")

    opciones = argumentos.parse_args()
    try:
        if opciones.comando == "validar":
            contenido = validar()
        elif opciones.comando == "plan":
            contenido = plan()
        else:
            contenido = prompt(opciones.escenario)

        datos = contenido.encode("utf-8")
        salida = getattr(opciones, "salida", None)
        if salida is None:
            sys.stdout.buffer.write(datos)
        else:
            salida.write_bytes(datos)
    except (OSError, ValueError) as error:
        argumentos.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()

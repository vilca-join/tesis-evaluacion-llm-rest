"""Pruebas locales del protocolo sin solicitudes de pago ni datos del experimento."""
import argparse
import json
import tempfile
import unittest
from collections import Counter
from pathlib import Path

import corrida
import generar
import preparar


class Protocolo(unittest.TestCase):
    def test_plan(self):
        definitivo = generar.plan("definitivo")
        piloto = generar.plan("piloto")
        self.assertEqual(len(definitivo), 54)
        self.assertEqual(len(piloto), 9)
        self.assertEqual(len({f["corrida_id"] for f in definitivo}), 54)
        self.assertEqual(set(f["escenario_id"] for f in piloto), {"S01", "S04", "S06"})
        ordenes = Counter(tuple(f["modelo_id"] for f in definitivo[i:i+3]) for i in range(0, 54, 3))
        self.assertEqual(len(ordenes), 6)
        self.assertTrue(all(n == 3 for n in ordenes.values()))
        self.assertEqual(preparar.plan(), (preparar.RAIZ / "data/matriz-corridas.csv").read_bytes().decode("utf-8"))

    def test_prompts(self):
        for escenario in preparar.ESCENARIOS:
            self.assertEqual(preparar.prompt(escenario), (preparar.RAIZ / "prompts" / f"{escenario}.txt").read_bytes().decode("utf-8"))

    def test_proveedores(self):
        config = corrida.leer_json(preparar.RAIZ / "data/templates/modelos.json")
        with self.assertRaises(ValueError):
            generar.validar_configuracion(config)
        for entrada in config.values():
            entrada.update(modelo_id_api="modelo-prueba", modelo_version_prevista="version-ficticia", max_tokens=100)
        generar.validar_configuracion(config)
        for entrada in config.values():
            _, cuerpo, headers = generar.construir(entrada, "prompt ficticio", "clave-ficticia")
            self.assertNotIn("clave-ficticia", json.dumps(cuerpo))
            self.assertIn("prompt ficticio", json.dumps(cuerpo))
            self.assertIn("Content-Type", headers)
        self.assertEqual(generar.interpretar("openai", {"choices": [{"message": {"content": "texto"}, "finish_reason":"stop"}]})[0], "texto")
        self.assertEqual(generar.interpretar("anthropic", {"content":[{"type":"thinking","thinking":"no"},{"type":"text","text":"sí"}]})[0], "sí")
        self.assertEqual(generar.interpretar("google", {"candidates":[{"content":{"parts":[{"text":"no","thought":True},{"text":"sí"}]}}]})[0], "sí")
        self.assertEqual(generar.interpretar("google", {"promptFeedback":{"blockReason":"SAFETY"}})[0], "")
        with self.assertRaises(ValueError):
            generar.interpretar("google", {})

    def test_registro_y_medidas(self):
        bloque = "<<<FILE src/server.js>>>\nconsole.log(1);\n<<<END FILE>>>\n"
        for texto, esperado, formato, pfs in (
            (bloque, "materializada", "conforme", None),
            ("Explicación\n" + bloque, "materializada", "con_incidencias", None),
            (bloque + bloque, "extraccion_ambigua", "con_incidencias", 0),
            ("", "sin_fuentes", "con_incidencias", 0),
            (None, "sin_respuesta", "sin_respuesta", None),
        ):
            with tempfile.TemporaryDirectory() as temporal:
                raiz = Path(temporal)
                raw = raiz / "data/raw/piloto/PIL-S01-M1-R01"
                generado = raiz / "generated/piloto/PIL-S01-M1-R01"
                meta = raiz / "meta.json"
                meta.write_text(json.dumps({"proveedor":"openai", "modelo_id_api":"ficticio", "modelo_version":"ficticio"}))
                respuesta = raiz / "respuesta.txt" if texto is not None else None
                if respuesta:
                    respuesta.write_bytes(texto.encode())
                args = argparse.Namespace(corrida_id="PIL-S01-M1-R01", metadatos=meta, prompt=None, respuesta=respuesta)
                estado = corrida.registrar(args, raw, generado, raiz, "piloto", "S01", "M1", "R01")
                self.assertEqual(estado, esperado)
                f01 = corrida.leer_json(raw / "F01.json")
                self.assertEqual(f01["estado_formato"], formato)
                corrida.verificar_fuentes(raiz, generado, f01)
                if estado == "extraccion_ambigua":
                    self.assertFalse(f01["archivos_generados"])
                if estado != "materializada":
                    args = argparse.Namespace(corrida_id=args.corrida_id, reporte=None, incidente=None,
                                               confirmar_fallo_arranque=False, version_playwright=None, version_node=None,
                                               version_express=None, version_postgresql=None, version_pg=None,
                                               entorno=None, revision=None)
                    corrida.importar_funcional(args, raw, raiz / "reports", raiz, "S01", estado)
                    f02 = corrida.leer_json(raw / "F02.json")
                    self.assertEqual(f02["pfs_pct"], pfs)
                    self.assertEqual(len(f02["resultados"]), 15)


if __name__ == "__main__":
    unittest.main()

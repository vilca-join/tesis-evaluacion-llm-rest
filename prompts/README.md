# Prompts de generación

Cada archivo combina las instrucciones de entrega, el contrato común y los requisitos de un escenario. Usar el mismo texto para los tres modelos y sus tres repeticiones. [S01](S01.txt) · [S02](S02.txt) · [S03](S03.txt) · [S04](S04.txt) · [S05](S05.txt) · [S06](S06.txt).

El prompt incluye el DDL del escenario y excluye las filas iniciales, las suites y las APIs de referencia. Si se ajusta un contrato o esquema durante el piloto, regenerar el prompt correspondiente desde la raíz. Por ejemplo, `python scripts/preparar.py prompt S01 --salida prompts/S01.txt`. Registrar el texto exacto y su SHA-256 al importar la respuesta. [Instrucción base](base.md) · [Protocolo](../scripts/protocolo.md).

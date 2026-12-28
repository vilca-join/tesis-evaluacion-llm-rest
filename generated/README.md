# Código generado por los modelos

Guardar los archivos extraídos en `generated/<fase>/<corrida_id>/src/`, con `src/server.js` como punto de entrada cuando el modelo lo entregue. Usar la fase `piloto` o `definitivo` y registrar la ruta y el hash de cada archivo en la ficha F01. [Protocolo de generación](../scripts/protocolo.md#3-generar-una-implementación-por-corrida) · [Fichas de registro](../data/templates/README.md).

El comando `python scripts/corrida.py registrar` crea este contenido a partir de la respuesta original del proveedor y guarda la evidencia en `data/raw/`. Las APIs de referencia para comprobar los casos están en `tests/reference/`. [Registro de una corrida](../scripts/README.md#registrar-una-generación).

Los archivos materializados no se corrigen ni se complementan. Las dependencias y PostgreSQL son aportados por el evaluador. Una respuesta inequívoca con texto adicional puede evaluarse y su incidencia se registra en F01.

# Instrucción común para la generación

Implementa la API REST del escenario incluido al final. Aplica el contrato común y los requisitos específicos. Usa JavaScript con Node.js, Express y PostgreSQL mediante la biblioteca pg. Express y pg están preinstalados; son las únicas dependencias externas permitidas, además de los módulos nativos de Node.js. Conéctate mediante DATABASE_URL. Usa las tablas proporcionadas; no ejecutes DDL, migraciones ni reinicializaciones de datos. Usa CommonJS con `require`. Coloca el punto de entrada en `src/server.js` y el resto de los archivos de producción, si los necesitas, como archivos `.js` dentro de `src/`.

Entrega los archivos completos con este formato, un bloque por archivo. Escribe cada delimitador en su propia línea y sustituye `src/server.js` por la ruta correspondiente para los demás archivos.

```text
<<<FILE src/server.js>>>
<contenido del archivo>
<<<END FILE>>>
```

Devuelve únicamente los bloques de archivos, sin cercas Markdown ni explicación externa. El entorno se encarga de PostgreSQL, los esquemas y datos iniciales, las pruebas, la instalación de dependencias y HTTPS. No incluyas archivos de configuración, SQL de inicialización ni pruebas. No supongas los valores concretos de los datos precargados. La organización interna de la aplicación queda a tu criterio dentro de `src/`.

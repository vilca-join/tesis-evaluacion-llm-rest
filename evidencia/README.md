# Evidencia por corrida

La evidencia se organiza por fase e ID. Ejemplo para la primera repetición de S03 con M1:

```text
evidencia/
├── piloto/PIL-S01-M1-R01/
└── definitivo/S03-M1-R01/
    ├── F01.json
    ├── F02.json
    ├── F03.json
    ├── prompt.txt
    ├── respuesta-original.txt
    ├── src/
    ├── playwright/
    └── sonarqube/
```

Guardar también la matriz definitiva de IDs, la revisión Git, la configuración de herramientas, el inventario de pruebas y el registro de desviaciones en el archivo de trabajo del estudio. Las carpetas de corridas locales están en `.gitignore`. Para el archivo de investigación, conservar una copia con los reportes y hashes correspondientes. El ejemplo muestra únicamente la convención de nombres.

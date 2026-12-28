FROM node:24.13.1-bookworm

WORKDIR /bench/tests
COPY tests/package.json tests/package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund

COPY tests/playwright.config.cjs tests/contratos.spec.cjs ./
COPY tests/cases ./cases
COPY tests/support ./support
COPY tests/reference ./reference
COPY database /bench/database

RUN mkdir /tls && openssl req -x509 -newkey rsa:2048 -sha256 -nodes -days 3650 \
    -subj '/CN=tesis-evaluacion-rest' -addext 'subjectAltName=IP:127.0.0.1' \
    -keyout /tls/loopback.key -out /tls/loopback.pem && chown -R node:node /tls

ENV TESIS_TLS_CERT=/tls/loopback.pem \
    TESIS_TLS_KEY=/tls/loopback.key \
    NODE_EXTRA_CA_CERTS=/tls/loopback.pem \
    TESIS_OUTPUT_DIR=/tmp/tesis-test-results \
    TESIS_REPORTE=/tmp/tesis-playwright.json
USER node
ENTRYPOINT ["node", "node_modules/@playwright/test/cli.js", "test"]

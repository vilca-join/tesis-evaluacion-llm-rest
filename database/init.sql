-- Exclusivamente para el clúster desechable de Docker Compose.
CREATE ROLE tesis_app LOGIN PASSWORD 'tesis_app_local' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
REVOKE ALL ON DATABASE tesis_eval FROM PUBLIC;
GRANT CONNECT ON DATABASE tesis_eval TO tesis_app;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO tesis_app;

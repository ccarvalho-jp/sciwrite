-- Cria o banco isolado usado pelos testes de integração.
-- O script roda apenas na primeira inicialização do volume.
SELECT 'CREATE DATABASE sciwrite_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'sciwrite_test')\gexec

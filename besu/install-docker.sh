#!/usr/bin/env bash
# Instala o Docker Engine + plugin Compose no Ubuntu (testado no 24.04 "Noble").
# Segue o repositorio APT oficial do Docker. Requer sudo (vai pedir sua senha).
#
# Uso:  bash besu/install-docker.sh
set -euo pipefail

echo "==> 1/5 Dependencias e chave GPG oficial do Docker"
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

echo "==> 2/5 Adicionando o repositorio do Docker ao APT"
echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "${VERSION_CODENAME}") stable" |
  sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
sudo apt-get update

echo "==> 3/5 Instalando Docker Engine, CLI, containerd e plugins"
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

echo "==> 4/5 Permitindo usar docker sem sudo (efetivo apos logout/login)"
sudo usermod -aG docker "$USER" || true

echo "==> 5/5 Versoes instaladas"
docker --version
docker compose version

echo
echo "OK! Faca logout/login (ou rode 'newgrp docker') para usar docker sem sudo."

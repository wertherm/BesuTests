# Subindo um node Hyperledger Besu

Você precisa de um node Besu rodando para implantar os contratos. Abaixo, duas
formas. As duas expõem o JSON-RPC em `http://127.0.0.1:8545`, que é o endereço
configurado na rede `besu` do `hardhat.config.js`.

> **Por que QBFT e não `--network=dev`?** O antigo modo dev dependia de
> mineração PoW, **removida a partir do Besu 25.12** (as flags
> `--miner-enabled`/`--miner-coinbase` deixaram de existir e o Clique também foi
> removido). Sem PoW, o `--network=dev` não produz blocos e o deploy trava para
> sempre. Por isso esta rede usa **QBFT** (Proof of Authority) com 1 validador,
> que produz um bloco a cada 2s. Os arquivos estão em `besu/qbft/` (veja a
> última seção sobre como regenerá-los).

## Opção A — Docker (mais simples)

### Instalar o Docker (Ubuntu 24.04 "Noble")

Há um script pronto que segue o repositório APT oficial do Docker. Ele usa
`sudo`, então vai pedir sua senha:

```bash
bash besu/install-docker.sh
```

> Depois de instalar, faça logout/login (ou rode `newgrp docker`) para usar o
> `docker` sem `sudo`.

Se preferir rodar manualmente, são os mesmos comandos do script:

```bash
# 1. Dependências + chave GPG oficial do Docker
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

# 2. Adicionar o repositório do Docker ao APT
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update

# 3. Instalar Docker Engine + Compose plugin
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# 4. (opcional) usar docker sem sudo
sudo usermod -aG docker $USER   # efetivo após logout/login

# 5. Verificar
docker --version
docker compose version
```

### Subir o node Besu

Pré-requisito: Docker instalado (`docker --version`).

```bash
# a partir da raiz do projeto
docker compose -f besu/docker-compose.yml up
# para parar (em outro terminal):
docker compose -f besu/docker-compose.yml down
```

## Opção B — Binário do Besu (requer Java 21+)

1. Instale o Java 21+ (`java -version`).
2. Baixe o Besu em https://github.com/hyperledger/besu/releases e descompacte.
3. Rode apontando para o genesis QBFT deste repositório (a partir da raiz do
   projeto):

```bash
besu \
  --genesis-file=besu/qbft/genesis.json \
  --node-private-key-file=besu/qbft/key \
  --min-gas-price=0 \
  --rpc-http-enabled \
  --rpc-http-host=0.0.0.0 \
  --rpc-http-cors-origins=all \
  --rpc-http-api=ETH,NET,WEB3,ADMIN,TXPOOL,DEBUG,QBFT \
  --host-allowlist="*"
```

## Conta de teste já financiada

- Endereço: `0xfe3b557e8fb62b89f4916b721be55ceb828dbd73`
- Chave privada: `0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63`

> ⚠️ Chave PÚBLICA de testes. Nunca use em produção / com fundos reais.

Essa conta vem pré-financiada no `besu/qbft/genesis.json` (campo `alloc`) e é a
que o `hardhat.config.js` usa para assinar os deploys.

## Verificar se o node está no ar

```bash
curl -s -X POST http://127.0.0.1:8545 \
  -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'
```

## Os arquivos QBFT (`besu/qbft/`)

- `genesis.json` — configuração da chain (chainId 1337, `blockperiodseconds: 2`,
  `zeroBaseFee: true`, conta pré-financiada e o `extraData` que registra o
  validador).
- `key` — chave privada do único validador; o node assina os blocos com ela.
- `qbftConfigFile.json` — arquivo de entrada usado para **gerar** os dois acima.

Para regenerar do zero (por exemplo, para trocar a chave do validador):

```bash
cd besu/qbft
docker run --rm -v "$PWD":/qbft --entrypoint besu hyperledger/besu:latest \
  operator generate-blockchain-config \
  --config-file=/qbft/qbftConfigFile.json \
  --to=/qbft/networkFiles \
  --private-key-file-name=key
# copie networkFiles/genesis.json e networkFiles/keys/<addr>/key para besu/qbft/
```

> ⚠️ O `key` do validador está no repositório só por conveniência didática
> (rede local descartável), assim como a chave da conta dev. Nunca faça isso
> numa rede real.

## Saber mais sobre redes privadas

Para uma rede QBFT com **múltiplos** validadores, bootnodes e permissionamento,
veja a documentação oficial: https://besu.hyperledger.org/private-networks

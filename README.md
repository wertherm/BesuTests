# BesuTests — Aprendendo Smart Contracts no Hyperledger Besu

Projeto didático para **compilar, testar e implantar** smart contracts numa
blockchain **Hyperledger Besu**. Usa [Hardhat](https://hardhat.org) (framework de
desenvolvimento) + [ethers.js](https://docs.ethers.org) (biblioteca de interação).

## Estrutura

```
BesuTests/
├── contracts/            # contratos Solidity (com comentários passo a passo)
│   ├── SimpleStorage.sol # guarda/lê um número — conceitos básicos
│   └── SimpleToken.sol   # token estilo ERC-20 simplificado
├── scripts/
│   ├── deploy.js         # implanta os contratos na rede escolhida
│   └── interact.js       # lê e escreve num contrato já implantado
├── test/                 # testes (rodam numa EVM em memória, sem Besu ligado)
│   ├── SimpleStorage.test.js
│   └── SimpleToken.test.js
├── besu/                 # como subir o node Besu (Docker ou binário)
│   ├── docker-compose.yml
│   └── README.md
└── hardhat.config.js     # versão do Solidity + redes (hardhat / localhost / besu)
```

## Pré-requisitos

- **Node.js 18+** e **npm** (já presentes). Confira: `node --version`.
- Para rodar o Besu de verdade: **Docker** *ou* **Java 21+** (ver `besu/README.md`).

### Instalar o Docker (Ubuntu 24.04)

Script pronto (usa `sudo`, pede sua senha):

```bash
bash besu/install-docker.sh
```

Os comandos passo a passo (mesma coisa que o script faz) estão em
[`besu/README.md`](besu/README.md#instalar-o-docker-ubuntu-2404-noble).

## 1. Instalar dependências

```bash
npm install
```

## 2. Compilar os contratos

Gera o ABI + bytecode em `artifacts/`.

```bash
npm run compile
```

## 3. Testar (rápido, NÃO precisa do Besu)

Os testes rodam numa EVM em memória do Hardhat — ideal para validar a lógica
antes de implantar.

```bash
npm test
```

Saída esperada: `6 passing`.

## 4. Subir a blockchain Hyperledger Besu

Com Docker (mais simples):

```bash
docker compose -f besu/docker-compose.yml up
```

O node fica disponível em `http://127.0.0.1:8545`. Detalhes e a opção sem Docker
(binário + Java) estão em [`besu/README.md`](besu/README.md).

## 5. Implantar no Besu

Em outro terminal, com o node Besu rodando:

```bash
npm run deploy:besu
```

Anote os endereços impressos (ex.: `SimpleStorage implantado em: 0x...`).

## 6. Interagir com o contrato no Besu

```bash
CONTRACT=0xENDERECO_DO_SIMPLESTORAGE npm run interact:besu
```

Isso lê o valor atual, envia uma transação `set(42)` e lê de novo para comprovar
a mudança na chain.

## Solução de problemas

### `HH101: Hardhat was set to use chain id X, but connected to a chain with id Y`

O Hardhat compara o `chainId` definido em `hardhat.config.js` com o que o node
realmente retorna (via `eth_chainId`) e aborta se forem diferentes — é uma
proteção para você não enviar transações para a rede errada.

Descubra o chain id que o seu node está expondo:

```bash
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}'
```

O resultado vem em hexadecimal (ex.: `0x539` = `1337`). Ajuste o campo
`chainId` da rede `besu` em `hardhat.config.js` para esse mesmo valor. Esta
versão do `besu --network=dev` usa `chainId 1337`.

## Ciclo de aprendizado resumido

1. Escreve/edita o contrato em `contracts/`.
2. `npm test` — valida a lógica rapidamente (EVM em memória).
3. `docker compose -f besu/docker-compose.yml up` — sobe o Besu.
4. `npm run deploy:besu` — publica na blockchain Besu.
5. `npm run interact:besu` — interage com o contrato implantado.

## Conceitos cobertos nos contratos

- **Variável de estado** e armazenamento permanente (`SimpleStorage`).
- **Transação (escrita) vs. call (leitura `view`)** e custo de gas.
- **Eventos** (logs que DApps escutam).
- **mapping**, **constructor**, **require** e **msg.sender** (`SimpleToken`).

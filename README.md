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

## 7. Interagir via curl (JSON-RPC puro)

O `npm run interact:besu` é o caminho fácil, mas dá para falar direto com o node
via `curl`. O JSON-RPC não conhece nomes de função — ele fala em **selectors**
(os 4 primeiros bytes do `keccak256` da assinatura). Para o `SimpleStorage`:

| Função | Tipo | Selector / calldata |
|---|---|---|
| `get()` | leitura | `0x6d4ce63c` |
| `storedValue()` | leitura | `0x6d619daa` |
| `set(uint256)` | escrita | `0x60fe47b1` + valor em 32 bytes |

Nos exemplos, troque `$ADDR` pelo endereço impresso no deploy.

### Ler o valor — `get()` (curl puro)

Leitura é uma **call**: não cria transação nem gasta gás, vai direto via `eth_call`:

```bash
ADDR=0xSEU_ENDERECO_AQUI
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_call\",\"params\":[{\"to\":\"$ADDR\",\"data\":\"0x6d4ce63c\"},\"latest\"],\"id\":1}"
```

A resposta vem em hex (ex.: `"result":"0x...02a"`, onde `0x2a` = 42). Converta com:

```bash
printf "%d\n" 0x2a
```

> `storedValue()` (`0x6d619daa`) devolve o mesmo valor — é o getter automático da
> variável `public`.

### Escrever um valor — `set(42)` (transação assinada)

Escrever **altera o estado**, então exige uma **transação assinada**. O `curl`
sozinho não assina, e o Besu em dev mode **não guarda a chave privada** (logo
`eth_sendTransaction` não funciona). O caminho é gerar a transação assinada com
a chave dev e enviá-la via `eth_sendRawTransaction`.

O calldata de `set(42)` é o selector + o número em 32 bytes:

```
0x60fe47b1000000000000000000000000000000000000000000000000000000000000002a
```

Gere a transação assinada (busca nonce/gás do node automaticamente):

```bash
node -e '
const { ethers } = require("ethers");
(async () => {
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
  const wallet = new ethers.Wallet("0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63", provider);
  const tx = await wallet.populateTransaction({
    to: "0xSEU_ENDERECO_AQUI",
    data: "0x60fe47b1" + (42).toString(16).padStart(64, "0"),
  });
  console.log(await wallet.signTransaction(tx));
})();
'
```

Isso imprime um `0x...` longo (a transação assinada). Envie via curl:

```bash
RAW=0x_COLE_AQUI_A_TX_ASSINADA
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_sendRawTransaction\",\"params\":[\"$RAW\"],\"id\":1}"
```

A resposta é o **hash** da transação (ex.: `"result":"0x9f8c..."`).

### Exemplo de escrita ponta a ponta (executável de uma vez)

Para não precisar copiar e colar a tx assinada, dá para gerar e enviar tudo num
fluxo só. Defina o endereço e o valor, assine numa variável e mande via curl:

```bash
ADDR=0xSEU_ENDERECO_AQUI
VALOR=42

# 1) assina a transacao set(VALOR) e guarda na variavel RAW
RAW=$(node -e "
const { ethers } = require('ethers');
(async () => {
  const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');
  const wallet = new ethers.Wallet('0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63', provider);
  const tx = await wallet.populateTransaction({
    to: '$ADDR',
    data: '0x60fe47b1' + BigInt($VALOR).toString(16).padStart(64, '0'),
  });
  process.stdout.write(await wallet.signTransaction(tx));
})();
")

# 2) envia a transacao assinada (retorna o hash)
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_sendRawTransaction\",\"params\":[\"$RAW\"],\"id\":1}"
echo

# 3) le de volta com get() para confirmar (deve refletir o VALOR escrito)
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_call\",\"params\":[{\"to\":\"$ADDR\",\"data\":\"0x6d4ce63c\"},\"latest\"],\"id\":1}"
echo
```

O passo 3 deve retornar o valor escrito em hex (com `VALOR=42`, será `0x...2a`).
Para gravar outro número, basta mudar a variável `VALOR`.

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

### `Unknown options: '--miner-enabled', '--miner-coinbase=...'`

Se o container do Besu sai com `code 2` e essa mensagem, é porque o
**Proof-of-Work foi removido** das versões recentes do Besu — junto com as flags
`--miner-enabled` e `--miner-coinbase`. Não as use. O `--network=dev` **produz
blocos automaticamente**, sem nenhuma flag de minerador. O comando do
`docker-compose.yml` deve ficar enxuto:

```yaml
command:
  - --network=dev
  - --min-gas-price=0
  # + flags de RPC/host (ver besu/docker-compose.yml)
```

> ⚠️ Em um Besu pós-merge, `eth_mining` **sempre** retorna `false` (não existe
> mais mineração PoW), mesmo com os blocos sendo produzidos normalmente. Ou
> seja, `eth_mining: false` **não** indica problema.

### O deploy trava após mostrar o saldo e não imprime os endereços

Se `npm run deploy:besu` exibe a rede, a conta e o saldo, mas depois fica
parado sem imprimir `SimpleStorage implantado em: 0x...`, a transação de deploy
foi aceita no txpool mas **não entra em nenhum bloco**, e o `waitForDeployment()`
espera para sempre.

Diagnóstico (com o node rodando):

```bash
# Bloco atual — se ficar SEMPRE em 0x0, nenhum bloco está sendo produzido
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'

# Transações presas na fila (pending > 0 com o bloco parado confirma o problema)
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"txpool_status","params":[],"id":1}'

# Base fee do último bloco
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_getBlockByNumber","params":["latest",false],"id":1}'
```

Sintomas observados neste projeto: `eth_blockNumber` fica preso em `0x0`,
`txpool_status` mostra `pending` > 0 e a `baseFeePerGas` é `0x0` (gás **não** é o
problema — ver nota abaixo).

> ⚠️ **Não é EIP-1559 / base fee.** Uma hipótese inicial era a transação com
> `gasPrice: 0` não conseguir pagar a base fee. Foi descartada: a `baseFeePerGas`
> da dev network é `0x0`. O problema é mais profundo — **nenhum bloco é produzido**.

**Causa raiz:** o genesis do `--network=dev` é baseado em **Proof-of-Work
(ethash)** — dá para confirmar pelo bloco gênese, que traz `difficulty: 0x10000`
e `nonce: 0x...0042` (a assinatura clássica do dev mode PoW):

```bash
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_getBlockByNumber","params":["0x0",false],"id":1}'
```

Acontece que as versões recentes do Besu **removeram o selamento de blocos via
PoW**. Ou seja: o node aceita transações no txpool, mas **não tem mais o
mecanismo para fechar o bloco** — por isso tudo trava, sem erro, com o bloco
parado em 0.

Para confirmar em definitivo, olhe os logs do node (procure por avisos sobre PoW
removido ou espera por um cliente de consenso / Engine API):

```bash
sudo docker logs besu-dev --tail 80
```

**Correção:** trocar a dev network PoW por um consenso que esta versão do Besu
consiga produzir sozinha (ex.: **QBFT** ou **Clique**, proof-of-authority, que
selam blocos sem um cliente de consenso externo), ou usar uma imagem do Besu
anterior à remoção do PoW. *(Esta seção será atualizada com o passo a passo da
correção assim que o consenso de dev for ajustado neste projeto.)*

### `BAD_DATA` / `could not decode result data (value="0x", ...)` no interact

Se `npm run interact:besu` falha logo na leitura com `code=BAD_DATA` e
`value="0x"`, o endereço passado em `CONTRACT` **não tem código de contrato** —
quase sempre porque foi usado o endereço **errado**.

O engano mais comum é usar o endereço da **conta deployer**
(`0xFE3B557E...828dBd73`, a carteira que paga o deploy) no lugar do endereço do
**contrato**. São coisas diferentes:

| Endereço | O que é | Vai em `CONTRACT`? |
|---|---|---|
| Conta deployer (`0xFE3B557E...`) | carteira que assina/paga | ❌ não |
| `SimpleStorage implantado em: 0x...` | o contrato | ✅ sim |

Confirme se há código no endereço (uma conta normal devolve `0x`):

```bash
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_getCode","params":["0xSEU_ENDERECO","latest"],"id":1}'
```

Use o endereço impresso **após** `SimpleStorage implantado em:` no deploy. (E
lembre-se: só existe contrato implantado se o deploy tiver concluído — ver o
problema de produção de blocos acima.)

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

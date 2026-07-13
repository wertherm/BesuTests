# BesuTests — Aprendendo Smart Contracts no Hyperledger Besu

Projeto didático para **compilar, testar e implantar** smart contracts numa
blockchain **Hyperledger Besu**. Usa [Hardhat](https://hardhat.org) (framework de
desenvolvimento) + [ethers.js](https://docs.ethers.org) (biblioteca de interação).

> **Como a rede local funciona (e o que mudou):**
> - **Consenso QBFT, não mais `--network=dev`.** O modo dev dependia de mineração
>   PoW, removida no Besu 25.12+. Sem ela, `--network=dev` não produz blocos e o
>   deploy trava. Agora o node sobe uma rede **QBFT** de 1 validador
>   (`besu/qbft/`) que sela um bloco a cada 2s. Ver
>   [Entendendo a rede QBFT](#entendendo-a-rede-qbft-proof-of-authority).
> - **Deploy salva os endereços.** `npm run deploy:besu` grava os endereços em
>   `deployments/besu.json`.
> - **Interact acha o contrato sozinho.** `npm run interact:besu` lê esse arquivo
>   automaticamente — não precisa mais passar `CONTRACT=0x...` na mão.
> - **`.env` é carregado via `dotenv`.** Defina `CONTRACT` ali só se quiser forçar
>   um contrato específico.

## Estrutura

```
BesuTests/
├── contracts/            # contratos Solidity (com comentários passo a passo)
│   ├── SimpleStorage.sol # guarda/lê um número — conceitos básicos
│   └── SimpleToken.sol   # token estilo ERC-20 simplificado
├── scripts/
│   ├── deploy.js         # implanta os contratos e SALVA os endereços em deployments/
│   └── interact.js       # lê/escreve num contrato (descobre o endereço sozinho)
├── test/                 # testes (rodam numa EVM em memória, sem Besu ligado)
│   ├── SimpleStorage.test.js
│   └── SimpleToken.test.js
├── besu/                 # como subir o node Besu (Docker ou binário)
│   ├── docker-compose.yml
│   ├── qbft/             # rede QBFT: genesis.json + chave do validador
│   └── README.md
├── deployments/          # (gerado) endereços do último deploy, por rede — git-ignored
├── .env                  # (opcional) variáveis como CONTRACT — carregado via dotenv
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

Isso sobe uma rede **QBFT** de 1 validador (produz um bloco a cada 2s). O node
fica disponível em `http://127.0.0.1:8545`. Confira que os blocos avançam:

```bash
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'
```

Detalhes da rede QBFT e a opção sem Docker (binário + Java) estão em
[`besu/README.md`](besu/README.md).

## 5. Implantar no Besu

Em outro terminal, com o node Besu rodando:

```bash
npm run deploy:besu
```

Os endereços implantados são impressos (`SimpleStorage implantado em: 0x...`) e
**salvos automaticamente** em `deployments/besu.json`, para o `interact` usar em
seguida sem você precisar copiá-los.

## 6. Interagir com a rede: **Hardhat vs curl** (lado a lado)

Esta é a parte central para *testar* a rede. Há **três formas** de conversar com
o node Besu — todas apontam para o mesmo RPC (`http://127.0.0.1:8545`):

| Forma | Comando | Quando usar |
|---|---|---|
| **Script Hardhat** | `npx hardhat run scripts/xxx.js --network besu` | fluxos repetíveis (deploy, testes automatizados) |
| **Console Hardhat** | `npx hardhat console --network besu` | explorar de forma **interativa**, digitar comandos ao vivo |
| **curl (JSON-RPC puro)** | `curl -X POST http://127.0.0.1:8545 ...` | entender o que acontece "por baixo", sem framework |

O Hardhat/ethers fala em **nomes de função** (`contrato.get()`) e cuida de ABI,
assinatura e gás para você. O curl fala o protocolo cru: **JSON-RPC** com
**selectors** (os 4 primeiros bytes do `keccak256` da assinatura da função) e
argumentos codificados em blocos de 32 bytes.

### 6.0 O que dá para fazer com a rede (mapa de possibilidades)

| Possibilidade | Hardhat / ethers | Método JSON-RPC (curl) |
|---|---|---|
| Consultar o node (chainId, bloco, saldo) | `ethers.provider.getBalance(...)` | `eth_chainId`, `eth_blockNumber`, `eth_getBalance` |
| Listar contas disponíveis | `ethers.getSigners()` | `eth_accounts` |
| **Deployar** um contrato | `getContractFactory(...).deploy()` | `eth_sendRawTransaction` (tx sem `to`) |
| **Ler** estado (grátis, sem gás) | `contrato.get()` | `eth_call` |
| **Escrever** estado (transação, gasta gás) | `contrato.set(42)` | `eth_sendRawTransaction` |
| Ler metadados/saldos do token | `token.name()`, `token.balanceOf(a)` | `eth_call` |
| Transferir tokens | `token.transfer(dest, valor)` | `eth_sendRawTransaction` |
| Ver **eventos**/logs emitidos | `contrato.queryFilter(...)` | `eth_getLogs` |
| Inspecionar uma transação | `tx.wait()` / `provider.getTransactionReceipt` | `eth_getTransactionReceipt` |

Selectors usados nos exemplos de curl (confira você mesmo com
`ethers.id("get()").slice(0,10)` no console):

| Contrato | Função | Tipo | Selector |
|---|---|---|---|
| SimpleStorage | `get()` | leitura | `0x6d4ce63c` |
| SimpleStorage | `storedValue()` | leitura | `0x6d619daa` |
| SimpleStorage | `set(uint256)` | escrita | `0x60fe47b1` |
| SimpleToken | `name()` | leitura | `0x06fdde03` |
| SimpleToken | `symbol()` | leitura | `0x95d89b41` |
| SimpleToken | `decimals()` | leitura | `0x313ce567` |
| SimpleToken | `totalSupply()` | leitura | `0x18160ddd` |
| SimpleToken | `balanceOf(address)` | leitura | `0x70a08231` |
| SimpleToken | `transfer(address,uint256)` | escrita | `0xa9059cbb` |

> Nos exemplos, troque `$ADDR` pelo endereço impresso no deploy e
> `0xSEU_ENDERECO_AQUI` pelo endereço real do contrato.

---

### 6.1 Consultar o node (sem contrato nenhum)

Bom primeiro teste: confirmar que o node responde. Chain id, bloco atual e saldo
da conta dev.

**Opção A — Hardhat** (console interativo):

```bash
npx hardhat console --network besu
```
```js
> (await ethers.provider.getNetwork()).chainId      // 1337n
> await ethers.provider.getBlockNumber()            // ex.: 12
> const [conta] = await ethers.getSigners()
> ethers.formatEther(await ethers.provider.getBalance(conta.address)) + " ETH"
```

**Opção B — curl** (JSON-RPC puro):

```bash
# chain id (hex; 0x539 = 1337)
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}'

# numero do bloco atual
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'

# saldo da conta dev (resultado em wei, hex)
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_getBalance","params":["0xfe3b557e8fb62b89f4916b721be55ceb828dbd73","latest"],"id":1}'
```

---

### 6.2 Deployar os contratos

**Opção A — Hardhat** (o caminho recomendado):

```bash
npm run deploy:besu        # = npx hardhat run scripts/deploy.js --network besu
```

Os endereços impressos (`SimpleStorage implantado em: 0x...` e
`SimpleToken implantado em: 0x...`) são gravados em `deployments/besu.json`. O
script cuida de ABI, bytecode, assinatura e espera a confirmação.

**Opção B — curl:** o deploy é uma transação **assinada sem campo `to`**, cujo
`data` é o *bytecode* compilado. O `curl` não assina nem monta o bytecode, então
na prática se usa o ethers para preparar e o `eth_sendRawTransaction` para enviar:

```bash
# monta e assina a tx de criacao a partir do artifact compilado, depois envia via RPC
RAW=$(node -e "
const { ethers } = require('ethers');
const art = require('./artifacts/contracts/SimpleStorage.sol/SimpleStorage.json');
(async () => {
  const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');
  const wallet = new ethers.Wallet('0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63', provider);
  const tx = await wallet.populateTransaction({ data: art.bytecode }); // sem 'to' = criacao
  process.stdout.write(await wallet.signTransaction(tx));
})();
")
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_sendRawTransaction\",\"params\":[\"$RAW\"],\"id\":1}"
echo
# o endereco do contrato criado sai no campo "contractAddress" do recibo (ver 6.7)
```

> Fica claro por que o Hardhat é o padrão para deploy: ele já compila, monta o
> bytecode e devolve o endereço direto. O curl serve para *entender* que deploy
> nada mais é do que uma transação especial (sem destinatário).

---

### 6.3 Ler estado — `SimpleStorage.get()` (call, grátis)

Leitura é uma **call**: não cria transação, não gasta gás, roda via `eth_call`.

**Opção A — Hardhat:**

```bash
CONTRACT=0xSEU_ENDERECO_AQUI npx hardhat console --network besu
```
```js
> const s = await ethers.getContractAt("SimpleStorage", process.env.CONTRACT)
> (await s.get()).toString()          // ex.: "0"
> (await s.storedValue()).toString()  // getter automatico da variavel public
```

**Opção B — curl:**

```bash
ADDR=0xSEU_ENDERECO_AQUI
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_call\",\"params\":[{\"to\":\"$ADDR\",\"data\":\"0x6d4ce63c\"},\"latest\"],\"id\":1}"
```

A resposta vem em hex (ex.: `"result":"0x...02a"`). Converta para decimal:

```bash
printf "%d\n" 0x2a   # -> 42
```

---

### 6.4 Escrever estado — `SimpleStorage.set(42)` (transação)

Escrever **altera o estado**, então exige uma **transação assinada** (gasta gás,
mesmo que 0 nesta rede, graças a `zeroBaseFee`).

**Opção A — Hardhat** (script pronto: lê, escreve `set(42)` e lê de novo):

```bash
npm run interact:besu
```

O script descobre o endereço do `SimpleStorage` automaticamente a partir de
`deployments/besu.json` (gerado no deploy). Para forçar outro contrato, passe
`CONTRACT=0x... npm run interact:besu` ou defina `CONTRACT` no `.env`.

Ou ao vivo no console:

```js
> const tx = await s.set(42)
> await tx.wait()                    // aguarda o bloco
> (await s.get()).toString()         // "42"
```

**Opção B — curl:** o `curl` não assina, e o node **não guarda a chave**
(logo `eth_sendTransaction` não funciona). Gera-se a tx assinada com a chave dev
e envia-se via `eth_sendRawTransaction`. O calldata é o selector + o número em
32 bytes. Fluxo completo, ponta a ponta:

```bash
ADDR=0xSEU_ENDERECO_AQUI
VALOR=42

# 1) assina a tx set(VALOR) (busca nonce/gas do node) e guarda em RAW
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

# 2) envia a tx assinada -> retorna o HASH da transacao
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_sendRawTransaction\",\"params\":[\"$RAW\"],\"id\":1}"
echo

# 3) le de volta com get() para confirmar (deve refletir o VALOR escrito)
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_call\",\"params\":[{\"to\":\"$ADDR\",\"data\":\"0x6d4ce63c\"},\"latest\"],\"id\":1}"
echo
```

O passo 3 retorna o valor escrito em hex (com `VALOR=42`, `0x...2a`). Mude
`VALOR` para gravar outro número.

---

### 6.5 Ler o token — `SimpleToken` (metadados e saldos)

Todas leituras (`eth_call`), usando o **endereço do SimpleToken**.

**Opção A — Hardhat:**

```bash
CONTRACT=0xENDERECO_DO_TOKEN npx hardhat console --network besu
```
```js
> const t = await ethers.getContractAt("SimpleToken", process.env.CONTRACT)
> await t.name()                                   // "Besu Coin"
> await t.symbol()                                 // "BESU"
> await t.decimals()                               // 18n
> ethers.formatUnits(await t.totalSupply(), 18)    // "1000000.0"
> const [dono] = await ethers.getSigners()
> ethers.formatUnits(await t.balanceOf(dono.address), 18)  // "1000000.0"
```

**Opção B — curl** (números são fáceis; strings vêm ABI-encodadas):

```bash
ADDR=0xENDERECO_DO_TOKEN

# decimals() -> 0x...12 = 18
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_call\",\"params\":[{\"to\":\"$ADDR\",\"data\":\"0x313ce567\"},\"latest\"],\"id\":1}"

# totalSupply() -> hex grande (1000000 * 10^18). Converta com: python3 -c "print(int('0x...',16))"
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_call\",\"params\":[{\"to\":\"$ADDR\",\"data\":\"0x18160ddd\"},\"latest\"],\"id\":1}"

# balanceOf(conta): calldata = selector + endereco (sem 0x) preenchido a 32 bytes (64 hex)
CONTA=fe3b557e8fb62b89f4916b721be55ceb828dbd73
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_call\",\"params\":[{\"to\":\"$ADDR\",\"data\":\"0x70a08231000000000000000000000000$CONTA\"},\"latest\"],\"id\":1}"

# name() -> string ABI-encodada: offset(32B) + tamanho(32B) + bytes do texto
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_call\",\"params\":[{\"to\":\"$ADDR\",\"data\":\"0x06fdde03\"},\"latest\"],\"id\":1}"
```

Para decodificar a string do `name()` sem framework (pula offset + tamanho, pega
os bytes e converte de hex para ASCII):

```bash
# cole o "result" hex retornado acima em RES:
RES=0x00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000009426573752043...
echo "${RES#0x}" | cut -c129- | xxd -r -p | tr -d '\0'   # -> Besu Coin
```

> Por isso o Hardhat brilha em leituras com tipos ricos (strings, arrays): ele
> decodifica o ABI automaticamente. O curl entrega o dado cru — ótimo para
> aprender o formato, trabalhoso para o dia a dia.

---

### 6.6 Transferir tokens — `SimpleToken.transfer(dest, valor)` (transação)

**Opção A — Hardhat:**

```js
// no console, com `t` do passo 6.5:
> const dest = "0x627306090abaB3A6e1400e9345bC60c78a8BEf57"
> const tx = await t.transfer(dest, ethers.parseUnits("10", 18)) // 10 tokens
> await tx.wait()
> ethers.formatUnits(await t.balanceOf(dest), 18)                // "10.0"
```

**Opção B — curl:** calldata = selector + destino (32 bytes) + valor (32 bytes):

```bash
ADDR=0xENDERECO_DO_TOKEN
DEST=627306090abaB3A6e1400e9345bC60c78a8BEf57   # sem 0x

RAW=$(node -e "
const { ethers } = require('ethers');
(async () => {
  const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');
  const wallet = new ethers.Wallet('0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63', provider);
  const dest  = '0x$DEST'.toLowerCase();
  const valor = ethers.parseUnits('10', 18);                       // 10 tokens
  const data  = '0xa9059cbb'
    + dest.slice(2).padStart(64, '0')
    + valor.toString(16).padStart(64, '0');
  const tx = await wallet.populateTransaction({ to: '$ADDR', data });
  process.stdout.write(await wallet.signTransaction(tx));
})();
")
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_sendRawTransaction\",\"params\":[\"$RAW\"],\"id\":1}"
echo
```

---

### 6.7 Ver eventos e o recibo de uma transação

Toda escrita bem-sucedida gera um **recibo** (status, gás gasto, logs). Nossos
contratos emitem eventos: `ValueChanged` (SimpleStorage) e `Transfer` (SimpleToken).

**Opção A — Hardhat:**

```js
// recibo de uma tx (tem .status, .gasUsed e .logs ja decodificados)
> const rec = await tx.wait()
> rec.status          // 1 = sucesso, 0 = revertida
> rec.logs.length

// buscar eventos historicos do contrato
> const eventos = await s.queryFilter("ValueChanged")
> eventos.map(e => ({ novoValor: e.args.newValue.toString(), quem: e.args.changedBy }))
```

**Opção B — curl:**

```bash
# recibo pelo hash da tx (o hash e o "result" que o sendRawTransaction devolveu)
HASH=0xHASH_DA_SUA_TX
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_getTransactionReceipt\",\"params\":[\"$HASH\"],\"id\":1}"
# no JSON: "status":"0x1" = sucesso; "logs" traz os eventos; "gasUsed" o gasto.

# buscar logs do evento ValueChanged por topic (topic0 = keccak da assinatura)
ADDR=0xENDERECO_DO_SIMPLESTORAGE
curl -s -X POST http://127.0.0.1:8545 -H "Content-Type: application/json" \
  --data "{\"jsonrpc\":\"2.0\",\"method\":\"eth_getLogs\",\"params\":[{\"address\":\"$ADDR\",\"fromBlock\":\"0x0\",\"toBlock\":\"latest\",\"topics\":[\"0xc53a6612a7428e1fc89cb87169d69d64eaefe94f5b45d43f80f1ad9d7065d2c8\"]}],\"id\":1}"
```

Topics de evento úteis (topic0 = `keccak256` da assinatura):

| Evento | topic0 |
|---|---|
| `ValueChanged(uint256,address)` | `0xc53a6612a7428e1fc89cb87169d69d64eaefe94f5b45d43f80f1ad9d7065d2c8` |
| `Transfer(address,address,uint256)` | `0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef` |

Como os campos são `indexed`, aparecem em `topics[1..]` de cada log (o valor
não-indexado, quando houver, vem em `data`).

## Entendendo a rede QBFT (Proof of Authority)

**QBFT** (*Quorum Byzantine Fault Tolerance*) é o algoritmo de **consenso** que
este projeto usa para a rede Besu local. Consenso é como os nodes concordam
sobre qual é o próximo bloco. QBFT é do tipo **Proof of Authority (PoA)**: em vez
de "quem tem mais poder computacional" (PoW) ou "quem travou mais moeda" (PoS),
quem cria blocos é um **conjunto conhecido e autorizado de validadores**.

### Como funciona

- **Validadores.** Um grupo fixo e identificado de nodes tem permissão para
  propor e validar blocos. Os endereços deles ficam gravados no próprio
  `genesis.json` (no campo `extraData`). Nesta rede há **1 validador** (a chave
  em `besu/qbft/key`) — o mínimo para aprender.
- **Rodízio + votação.** A cada rodada, um validador é o **proponente** do bloco;
  os demais **votam**. O bloco só é selado quando **mais de 2/3** dos validadores
  concordam. Daí o nome *Byzantine Fault Tolerance*: a rede continua correta
  mesmo que até `f` validadores estejam com defeito ou agindo de má-fé, desde que
  o total seja de pelo menos `3f + 1` (ex.: 4 validadores toleram 1 falho).
- **Blocos em intervalo fixo.** O parâmetro `blockperiodseconds` (2s aqui)
  produz um bloco a cada 2 segundos, **mesmo sem transações**. É o que faz o
  `eth_blockNumber` avançar sozinho e o deploy nunca travar.
- **Finalidade imediata.** Uma vez que um bloco é selado por QBFT, ele é
  **definitivo** — não há reorganização de cadeia (*reorg*) nem "confirmações"
  probabilísticas como no Bitcoin/PoW.

### Por que QBFT em vez de PoW (o antigo `--network=dev`)?

| | PoW (dev mode antigo) | QBFT (agora) |
|---|---|---|
| Quem produz blocos | minerador resolve hash | validador autorizado |
| Custo/energia | alto (mineração) | baixíssimo |
| Finalidade | probabilística (pode dar reorg) | imediata e definitiva |
| Blocos vazios | não mina sem trabalho | sela a cada `blockperiodseconds` |
| Suporte no Besu atual | **removido** (25.12+) | **recomendado** p/ redes privadas |

Como o PoW foi removido do Besu, o `--network=dev` deixou de produzir blocos — e
o QBFT (proof-of-authority, feito justamente para redes privadas/permissionadas)
é o substituto natural. Os arquivos e o passo a passo para regenerá-los estão em
[`besu/README.md`](besu/README.md). Para uma rede QBFT "de verdade", com
**múltiplos** validadores, veja a
[documentação oficial](https://besu.hyperledger.org/private-networks/how-to/configure/consensus/qbft).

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
`chainId` da rede `besu` em `hardhat.config.js` para esse mesmo valor. O genesis
QBFT deste projeto (`besu/qbft/genesis.json`) usa `chainId 1337`.

### `Unknown options: '--miner-enabled', '--miner-coinbase=...'`

Se o container do Besu sai com `code 2` e essa mensagem, é porque o
**Proof-of-Work foi removido** a partir do Besu **25.12** — junto com as flags
`--miner-enabled` e `--miner-coinbase` (o Clique também foi removido em 26.4).
Não as use.

Só que, sem PoW, o `--network=dev` **não produz mais blocos** (ao contrário do
que acontecia nas versões antigas). Por isso este projeto **não usa mais o modo
dev**: ele sobe uma rede **QBFT** (Proof of Authority) de 1 validador, que sela
os blocos sozinha a cada 2s. Toda a configuração está em `besu/qbft/` e o
`docker-compose.yml` aponta para ela via `--genesis-file` — veja
`besu/README.md`.

> ⚠️ Em um Besu pós-merge, `eth_mining` **sempre** retorna `false` (não existe
> mais mineração PoW), mesmo com os blocos sendo produzidos normalmente pelo
> QBFT. Ou seja, `eth_mining: false` **não** indica problema — confie no
> `eth_blockNumber` avançando.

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

**Correção (já aplicada neste projeto):** trocamos a dev network PoW por uma
rede **QBFT** (proof-of-authority), que sela blocos sozinha, sem cliente de
consenso externo e sem PoW. Os arquivos ficam em `besu/qbft/` (`genesis.json` +
`key` do validador) e o `docker-compose.yml` sobe o node com
`--genesis-file=/config/genesis.json`. Depois disso, `eth_blockNumber` passa a
avançar (~1 bloco a cada 2s) e o deploy conclui normalmente. Detalhes e como
regenerar o genesis: `besu/README.md`.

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

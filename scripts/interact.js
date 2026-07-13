// Script de INTERACAO com um SimpleStorage ja implantado.
//
// Como rodar (passe o endereco do contrato na variavel CONTRACT):
//   CONTRACT=0xSEU_ENDERECO npx hardhat run scripts/interact.js --network besu
//
// Se a variavel CONTRACT nao for definida, o script usa automaticamente o
// endereco salvo em deployments/<rede>.json pelo ultimo deploy.
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  // PASSO 1 - Descobre o endereco do contrato.
  // Preferencia: variavel de ambiente CONTRACT; senao, o arquivo de deployment.
  let address = process.env.CONTRACT;
  if (!address) {
    const deploymentFile = path.join(
      __dirname,
      "..",
      "deployments",
      `${hre.network.name}.json`
    );
    if (fs.existsSync(deploymentFile)) {
      address = JSON.parse(fs.readFileSync(deploymentFile, "utf8")).SimpleStorage;
    }
  }
  if (!address) {
    throw new Error(
      "Nenhum endereco de SimpleStorage encontrado. " +
        `Rode o deploy primeiro (npm run deploy:${hre.network.name}) ` +
        "ou defina a variavel CONTRACT. Ex: CONTRACT=0x... npm run interact:besu"
    );
  }
  console.log("Contrato ........:", address);

  // PASSO 2 - Conecta-se ao contrato ja existente (usa o ABI do SimpleStorage).
  const simpleStorage = await hre.ethers.getContractAt("SimpleStorage", address);

  // PASSO 3 - LEITURA (call): nao custa gas, nao cria transacao.
  const atual = await simpleStorage.get();
  console.log("Valor atual:", atual.toString());

  // PASSO 4 - ESCRITA (transacao): altera o estado da chain e precisa ser minerada.
  const novoValor = 42;
  const tx = await simpleStorage.set(novoValor);
  console.log("Transacao enviada, hash:", tx.hash);
  await tx.wait(); // aguarda a confirmacao (mineracao do bloco)

  // PASSO 5 - Le novamente para comprovar a mudanca.
  const depois = await simpleStorage.get();
  console.log("Novo valor :", depois.toString());
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

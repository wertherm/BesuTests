// Script de INTERACAO com um SimpleStorage ja implantado.
//
// Como rodar (passe o endereco do contrato na variavel CONTRACT):
//   CONTRACT=0xSEU_ENDERECO npx hardhat run scripts/interact.js --network besu
const hre = require("hardhat");

async function main() {
  // PASSO 1 - Le o endereco do contrato a partir da variavel de ambiente.
  const address = process.env.CONTRACT;
  if (!address) {
    throw new Error(
      "Defina a variavel CONTRACT com o endereco do SimpleStorage. " +
        "Ex: CONTRACT=0x... npx hardhat run scripts/interact.js --network besu"
    );
  }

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

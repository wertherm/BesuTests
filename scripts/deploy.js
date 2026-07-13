// Script de DEPLOY (publicacao) dos contratos na rede escolhida.
//
// Como rodar:
//   - No Besu:        npx hardhat run scripts/deploy.js --network besu
//   - No node local:  npx hardhat run scripts/deploy.js --network localhost
//
// O Hardhat injeta o objeto `hre` (Hardhat Runtime Environment), que contem o `ethers`.
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  // PASSO 1 - Descobre a conta que vai ASSINAR e PAGAR o deploy.
  // E a primeira conta configurada para a rede escolhida (em besu = a conta dev).
  const [deployer] = await hre.ethers.getSigners();
  console.log("Rede ............:", hre.network.name);
  console.log("Conta deployer ..:", deployer.address);

  // PASSO 2 - Confere o saldo da conta (na moeda nativa da chain).
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Saldo ...........:", hre.ethers.formatEther(balance), "ETH\n");

  // PASSO 3 - Deploy do SimpleStorage.
  // getContractFactory carrega o ABI + bytecode compilados em artifacts/.
  const SimpleStorage = await hre.ethers.getContractFactory("SimpleStorage");
  const simpleStorage = await SimpleStorage.deploy(); // envia a transacao de criacao
  await simpleStorage.waitForDeployment();            // aguarda ser minerado/confirmado
  const storageAddr = await simpleStorage.getAddress();
  console.log("SimpleStorage implantado em:", storageAddr);

  // PASSO 4 - Deploy do SimpleToken, passando os argumentos do constructor.
  const SimpleToken = await hre.ethers.getContractFactory("SimpleToken");
  const token = await SimpleToken.deploy("Besu Coin", "BESU", 1000000n);
  await token.waitForDeployment();
  const tokenAddr = await token.getAddress();
  console.log("SimpleToken  implantado em:", tokenAddr);

  // PASSO 5 - Salva os enderecos implantados em deployments/<rede>.json.
  // Assim o interact.js consegue descobrir o contrato sozinho, sem precisar
  // que voce copie e cole o endereco na variavel CONTRACT.
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(deploymentsDir, { recursive: true });
  const deploymentFile = path.join(deploymentsDir, `${hre.network.name}.json`);
  fs.writeFileSync(
    deploymentFile,
    JSON.stringify({ SimpleStorage: storageAddr, SimpleToken: tokenAddr }, null, 2)
  );
  console.log("\nEnderecos salvos em:", path.relative(process.cwd(), deploymentFile));

  // PASSO 6 - Dica para o proximo passo (interacao).
  console.log("\nProximo passo - interagir com o SimpleStorage:");
  console.log(`  npm run interact:besu`);
  console.log(`  (ou, para um endereco especifico: CONTRACT=${storageAddr} npm run interact:besu)`);
}

// Padrao recomendado de tratamento de erro para scripts assincronos.
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

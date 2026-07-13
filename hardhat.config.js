// Configuracao central do Hardhat: versao do Solidity + redes disponiveis.
// O toolbox traz junto: ethers.js v6, Chai (asserts de teste), Mocha, etc.
require("@nomicfoundation/hardhat-toolbox");
// Carrega variaveis do arquivo .env para process.env (ex: CONTRACT=0x...).
require("dotenv").config();

// Chave privada da conta "dev" embutida no modo --network=dev do Besu.
// ATENCAO: e uma chave PUBLICA, so para testes locais. NUNCA use em producao.
// Essa conta ja vem pre-financiada com fundos no Besu dev mode.
//   Endereco: 0xfe3b557e8fb62b89f4916b721be55ceb828dbd73
const BESU_DEV_PRIVATE_KEY =
  "0x8f2a55949038a9610f50fb23b5883af3b4ecb3c3bb792cbcefbd1542c692be63";

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  // Versao do compilador Solidity (precisa ser compativel com o pragma dos contratos).
  solidity: "0.8.24",

  networks: {
    // 1) Rede EM MEMORIA do Hardhat. E o alvo padrao de `npx hardhat test`.
    //    Nao precisa de NENHUM node externo rodando.
    hardhat: {},

    // 2) Node local do Hardhat, iniciado com `npx hardhat node` (porta 8545).
    localhost: {
      url: "http://127.0.0.1:8545",
    },

    // 3) Hyperledger Besu (modo dev). Aponta para o RPC HTTP do seu node Besu.
    //    O besu --network=dev desta versao usa chainId 1337 e gas gratis.
    besu: {
      url: "http://127.0.0.1:8545",
      chainId: 1337,
      gasPrice: 0, // dev mode aceita transacoes com gas zero (combine com --min-gas-price=0)
      accounts: [BESU_DEV_PRIVATE_KEY],
    },
  },
};

// Testes do SimpleStorage.
// IMPORTANTE: rodam na rede EM MEMORIA do Hardhat -> NAO precisam do Besu ligado.
// E a forma mais rapida de validar a logica ANTES de implantar no Besu de verdade.
const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SimpleStorage", function () {
  // Funcao auxiliar: implanta um contrato novo para cada teste (estado limpo).
  async function deploy() {
    const SimpleStorage = await ethers.getContractFactory("SimpleStorage");
    const contrato = await SimpleStorage.deploy();
    await contrato.waitForDeployment();
    return contrato;
  }

  it("comeca com o valor zero", async function () {
    const c = await deploy();
    expect(await c.get()).to.equal(0n); // valores numericos do ethers v6 sao BigInt
  });

  it("armazena e devolve um valor", async function () {
    const c = await deploy();
    await (await c.set(123)).wait(); // envia a tx e espera confirmacao
    expect(await c.get()).to.equal(123n);
  });

  it("emite o evento ValueChanged ao escrever", async function () {
    const [signer] = await ethers.getSigners();
    const c = await deploy();
    await expect(c.set(7))
      .to.emit(c, "ValueChanged")
      .withArgs(7, signer.address);
  });
});

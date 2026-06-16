// Testes do SimpleToken (rodam na rede em memoria do Hardhat).
const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("SimpleToken", function () {
  async function deploy() {
    const Token = await ethers.getContractFactory("SimpleToken");
    const token = await Token.deploy("Besu Coin", "BESU", 1000n); // 1000 tokens
    await token.waitForDeployment();
    return token;
  }

  it("da todo o supply inicial para o criador", async function () {
    const [owner] = await ethers.getSigners();
    const token = await deploy();
    const total = await token.totalSupply();
    expect(await token.balanceOf(owner.address)).to.equal(total);
  });

  it("transfere tokens entre contas", async function () {
    const [, alice] = await ethers.getSigners();
    const token = await deploy();
    const valor = ethers.parseUnits("100", 18); // 100 tokens em unidades minimas
    await (await token.transfer(alice.address, valor)).wait();
    expect(await token.balanceOf(alice.address)).to.equal(valor);
  });

  it("reverte quando nao ha saldo suficiente", async function () {
    const [owner, alice] = await ethers.getSigners();
    const token = await deploy();
    // alice tem saldo 0; tentar enviar 1 deve reverter com a mensagem do require.
    await expect(
      token.connect(alice).transfer(owner.address, 1)
    ).to.be.revertedWith("Saldo insuficiente");
  });
});

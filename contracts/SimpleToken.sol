// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title SimpleToken
/// @notice Um token fungivel MINIMO, no estilo ERC-20 simplificado.
/// @dev Demonstra conceitos novos em relacao ao SimpleStorage:
///      - mapping (tabela chave -> valor) para guardar saldos
///      - constructor (roda UMA unica vez, no deploy)
///      - require (valida condicoes e reverte a transacao se falhar)
///      - msg.sender (endereco que chamou a funcao)
contract SimpleToken {
    // --- Metadados publicos do token ---
    string public name;          // ex: "Besu Coin"
    string public symbol;        // ex: "BESU"
    uint8  public decimals = 18; // casas decimais (padrao de mercado = 18)
    uint256 public totalSupply;  // quantidade total de tokens em circulacao

    // mapping = tabela chave->valor. Aqui mapeamos: endereco da conta -> saldo dela.
    // "public" gera o getter balanceOf(endereco).
    mapping(address => uint256) public balanceOf;

    // Evento padrao de transferencia (mesma assinatura usada no ERC-20 real).
    event Transfer(address indexed from, address indexed to, uint256 value);

    // PASSO 1 - constructor.
    // Executa apenas no momento do DEPLOY. Aqui definimos o token e damos
    // todo o supply inicial para quem fez o deploy (msg.sender).
    constructor(string memory _name, string memory _symbol, uint256 _initialSupply) {
        name = _name;
        symbol = _symbol;
        // Ajusta o supply pelas casas decimais: 1 token = 10**18 unidades minimas.
        totalSupply = _initialSupply * (10 ** uint256(decimals));
        balanceOf[msg.sender] = totalSupply;             // criador recebe tudo
        emit Transfer(address(0), msg.sender, totalSupply); // "mint" a partir do endereco zero
    }

    // PASSO 2 - transferencia de tokens.
    // require() valida pre-condicoes; se a condicao for falsa, a transacao reverte
    // (desfaz tudo) e mostra a mensagem de erro.
    function transfer(address _to, uint256 _amount) public returns (bool) {
        require(_to != address(0), "Destino invalido");
        require(balanceOf[msg.sender] >= _amount, "Saldo insuficiente");

        balanceOf[msg.sender] -= _amount; // debita do remetente
        balanceOf[_to]        += _amount; // credita no destinatario

        emit Transfer(msg.sender, _to, _amount);
        return true;
    }
}

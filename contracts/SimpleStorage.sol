// SPDX-License-Identifier: MIT
// ^ Identificador de licenca exigido pelo compilador (evita um warning na compilacao).

// Define a versao do compilador Solidity aceita.
// "^0.8.24" significa: 0.8.24 ou qualquer versao 0.8.x mais nova (mas nao 0.9.x).
pragma solidity ^0.8.24;

/// @title SimpleStorage
/// @notice O contrato mais basico possivel: guarda um numero e permite ler/escrever.
/// @dev Serve para entender 3 conceitos centrais:
///      1) variavel de estado (dado que vive PERMANENTEMENTE na blockchain)
///      2) funcao de ESCRITA -> gera uma TRANSACAO (custa gas, altera a chain)
///      3) funcao de LEITURA  -> e uma CALL (nao custa gas, nao cria transacao)
contract SimpleStorage {
    // PASSO 1 - Variavel de estado.
    // Fica gravada no armazenamento (storage) do contrato, na blockchain.
    // O modificador "public" cria AUTOMATICAMENTE um getter chamado storedValue().
    uint256 public storedValue;

    // PASSO 2 - Evento.
    // Eventos gravam logs na blockchain. Aplicacoes (front-ends/DApps) "escutam"
    // esses logs para reagir a mudancas. "indexed" permite filtrar/buscar por esse campo.
    event ValueChanged(uint256 indexed newValue, address indexed changedBy);

    // PASSO 3 - Funcao de ESCRITA.
    // Altera o estado -> precisa ser enviada como TRANSACAO e custa gas.
    function set(uint256 _value) public {
        storedValue = _value;                  // grava o novo valor no storage
        emit ValueChanged(_value, msg.sender); // dispara o evento; msg.sender = quem chamou
    }

    // PASSO 4 - Funcao de LEITURA.
    // "view" garante que a funcao NAO altera o estado -> e executada como CALL (sem gas).
    function get() public view returns (uint256) {
        return storedValue;
    }
}

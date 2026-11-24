"""Validação de documentos brasileiros (RNF-BE-27): um único validador reutilizável.

Os documentos são armazenados **somente com dígitos**; a máscara é responsabilidade do
frontend e, se vier, é removida antes da validação (``remover_mascara``).
"""

from meunegocio360_core.shared.dominio import TipoPessoa

_PESOS_CNPJ_1 = (5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2)
_PESOS_CNPJ_2 = (6, *_PESOS_CNPJ_1)
_PESOS_CPF_1 = tuple(range(10, 1, -1))
_PESOS_CPF_2 = tuple(range(11, 1, -1))

# Separadores de máscara aceitos por ``remover_mascara`` (ex.: ``529.982.247-25``).
_SEPARADORES = str.maketrans("", "", ".-/ ")


def _digito_verificador(base: str, pesos: tuple[int, ...]) -> int:
    resto = sum(int(digito) * peso for digito, peso in zip(base, pesos, strict=True)) % 11
    return 0 if resto < 2 else 11 - resto


def somente_digitos(valor: str, tamanho: int) -> bool:
    """``True`` se ``valor`` tem exatamente ``tamanho`` dígitos ASCII (0-9)."""
    return len(valor) == tamanho and valor.isascii() and valor.isdigit()


def remover_mascara(valor: str) -> str:
    """Remove os separadores de máscara (ponto, hífen, barra e espaço); o resto fica como está,
    para que letras ou outros símbolos continuem tornando o documento inválido."""
    return valor.translate(_SEPARADORES)


def cpf_valido(cpf: str) -> bool:
    """CPF com 11 dígitos e dígitos verificadores corretos; sequências repetidas são rejeitadas."""
    if not somente_digitos(cpf, 11) or len(set(cpf)) == 1:
        return False
    primeiro = _digito_verificador(cpf[:9], _PESOS_CPF_1)
    segundo = _digito_verificador(cpf[:9] + str(primeiro), _PESOS_CPF_2)
    return cpf[9:] == f"{primeiro}{segundo}"


def cnpj_valido(cnpj: str) -> bool:
    """CNPJ com 14 dígitos e dígitos verificadores corretos.

    Sequências de um único dígito repetido (``00000000000000``, ``11111111111111``...) passam
    no cálculo dos verificadores, mas não são CNPJs válidos e são rejeitadas.
    """
    if not somente_digitos(cnpj, 14) or len(set(cnpj)) == 1:
        return False
    primeiro = _digito_verificador(cnpj[:12], _PESOS_CNPJ_1)
    segundo = _digito_verificador(cnpj[:12] + str(primeiro), _PESOS_CNPJ_2)
    return cnpj[12:] == f"{primeiro}{segundo}"


def normalizar_documento(valor: str, tipo: TipoPessoa | None) -> str:
    """Documento de pessoa física ou jurídica só com dígitos, validado conforme o tipo.

    Remove a máscara e confere tamanho e dígitos verificadores; lança ``ValueError`` com a
    mensagem para o usuário. Sem tipo (inválido ou ausente), devolve o valor sem a máscara: o
    erro já é apontado no campo do tipo.
    """
    documento = remover_mascara(valor.strip())
    if tipo is TipoPessoa.FISICA:
        if not somente_digitos(documento, 11):
            raise ValueError("pessoa física exige CPF com 11 dígitos")
        if not cpf_valido(documento):
            raise ValueError("deve ser um CPF válido")
    elif tipo is TipoPessoa.JURIDICA:
        if not somente_digitos(documento, 14):
            raise ValueError("pessoa jurídica exige CNPJ com 14 dígitos")
        if not cnpj_valido(documento):
            raise ValueError("deve ser um CNPJ válido")
    return documento

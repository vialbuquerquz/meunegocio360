import { Suspense, useEffect, useRef, useState } from 'react'
import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import Container from 'react-bootstrap/Container'
import Dropdown from 'react-bootstrap/Dropdown'
import Nav from 'react-bootstrap/Nav'
import Navbar from 'react-bootstrap/Navbar'
import Spinner from 'react-bootstrap/Spinner'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import logoBranca from '../assets/logo-meunegocio360-branca.png'
import { useAuth } from '../features/auth/index.js'
import { useEmpresa } from '../features/empresa/index.js'
import { rotuloDoPerfil } from '../shared/lib/accessProfiles.js'
import { AppFooter } from '../shared/ui/AppFooter.jsx'
import { IconePesquisa } from '../shared/ui/IconePesquisa.jsx'
import { itensDeNavegacao } from './navigation.js'

/**
 * Botão Sair (RF-FE-006, "Sair"): desabilitado e com "Saindo…" enquanto a sessão
 * é encerrada (RNF-FE-25). A ref impede uma segunda chamada no duplo clique,
 * antes mesmo de o React aplicar o `disabled`.
 */
function BotaoSair({ className }) {
  const { sair } = useAuth()
  const [saindo, setSaindo] = useState(false)
  const emAndamento = useRef(false)

  function encerrar() {
    if (emAndamento.current) return
    emAndamento.current = true
    setSaindo(true)
    sair()
  }

  return (
    <Button
      type="button"
      variant="outline-dark"
      className={className}
      onClick={encerrar}
      disabled={saindo}
    >
      {saindo ? 'Saindo…' : 'Sair'}
    </Button>
  )
}

/** Mensagem de sucesso enviada pela navegação (ex.: "Empresa cadastrada com sucesso."). */
function MensagemDeNavegacao() {
  const location = useLocation()
  const [fechadaEm, setFechadaEm] = useState(null)
  const mensagem = location.state?.mensagemSucesso

  if (!mensagem || fechadaEm === location.key) return null

  return (
    <Container className="pt-3">
      <Alert
        variant="success"
        role="status"
        dismissible
        closeLabel="Fechar mensagem"
        onClose={() => setFechadaEm(location.key)}
        transition={false}
        className="mb-0"
      >
        {mensagem}
      </Alert>
    </Container>
  )
}

function CarregandoPagina() {
  return (
    <div className="d-flex justify-content-center py-5" role="status">
      <Spinner animation="border" aria-hidden="true" />
      <span className="visually-hidden">Carregando…</span>
    </div>
  )
}

/**
 * Dado da conta com rótulo VISÍVEL ("Usuário:", "Perfil:", "Empresa:"). Sem o
 * rótulo, o usuário do seed chamado "Administrador" com o perfil ADMIN
 * ("Administrador") aparecia como duas linhas iguais e sem sentido.
 */
function DadoDaConta({ rotulo, children }) {
  return (
    <>
      {rotulo}: <span className="fw-semibold">{children}</span>
    </>
  )
}

/** Marca: link para "/" com nome acessível; o logo é decorativo (alt=""). */
function Marca({ ref, className }) {
  return (
    <Navbar.Brand
      as={Link}
      to="/"
      ref={ref}
      aria-label="MeuNegocio360 — início"
      className={`py-0 ${className}`}
    >
      <img
        src={logoBranca}
        alt=""
        className="mn-navbar-logo"
        width="558"
        height="112"
      />
    </Navbar.Brand>
  )
}

/**
 * Indica se a barra está expandida (breakpoint `lg`, lido do tema em
 * `--bs-breakpoint-lg`, sem valor fixo no componente).
 */
function consultaBarraExpandida() {
  const largura = getComputedStyle(document.documentElement)
    .getPropertyValue('--bs-breakpoint-lg')
    .trim()
  return largura ? window.matchMedia(`(min-width: ${largura})`) : null
}

/**
 * Após navegar para OUTRO caminho, rola ao topo e leva o foco ao `main`, para
 * que leitores de tela anunciem a nova tela (RF-FE-006, "Estrutura da página",
 * item 3). Mudança só de query string (busca, filtros, RNF-FE-27) e a primeira
 * carga não movem foco nem rolagem.
 */
function useFocoNaTrocaDeRota(pathname, mainRef) {
  const ultimoCaminho = useRef(pathname)

  useEffect(() => {
    if (ultimoCaminho.current === pathname) return
    ultimoCaminho.current = pathname
    window.scrollTo(0, 0)
    mainRef.current?.focus({ preventScroll: true })
  }, [pathname, mainRef])
}

/**
 * Layout da área autenticada (RF-FE-006, que refina o RF-FE-002): skip link,
 * barra de navegação por perfil, um único `main` e o rodapé ao fim da janela.
 *
 * - Tela larga (lg+): marca, itens, nome da empresa e menu da conta (Dropdown).
 * - Tela estreita: hambúrguer, marca centralizada e ícone de pesquisa apenas
 *   visual; o painel traz os itens e o bloco da conta.
 * - A variante oculta usa `d-none`, ficando fora da árvore de acessibilidade.
 */
export default function AppLayout() {
  const { usuario } = useAuth()
  const { estado, nomeExibicao } = useEmpresa()
  const { pathname } = useLocation()
  const [menuAberto, setMenuAberto] = useState(false)
  const [caminhoDoMenu, setCaminhoDoMenu] = useState(pathname)

  const headerRef = useRef(null)
  const toggleRef = useRef(null)
  const mainRef = useRef(null)
  const marcaEstreitaRef = useRef(null)
  const marcaLargaRef = useRef(null)

  // Mudança de rota fecha o painel (ajuste de estado durante a renderização).
  if (caminhoDoMenu !== pathname) {
    setCaminhoDoMenu(pathname)
    setMenuAberto(false)
  }

  useFocoNaTrocaDeRota(pathname, mainRef)

  // Ao ampliar a janela até `lg`, o painel é redefinido (sem estado preso).
  useEffect(() => {
    const consulta = consultaBarraExpandida()
    if (!consulta) return undefined
    const tratar = (evento) => {
      if (evento.matches) setMenuAberto(false)
    }
    consulta.addEventListener('change', tratar)
    return () => consulta.removeEventListener('change', tratar)
  }, [])

  // Toque fora do painel o fecha.
  useEffect(() => {
    if (!menuAberto) return undefined
    const tratar = (evento) => {
      if (!headerRef.current?.contains(evento.target)) setMenuAberto(false)
    }
    document.addEventListener('pointerdown', tratar)
    return () => document.removeEventListener('pointerdown', tratar)
  }, [menuAberto])

  function aoTeclar(evento) {
    if (evento.key === 'Escape' && menuAberto) {
      setMenuAberto(false)
      toggleRef.current?.focus()
    }
  }

  function focarMarcaVisivel() {
    const marca = [marcaEstreitaRef.current, marcaLargaRef.current].find(
      (elemento) => elemento?.offsetParent,
    )
    marca?.focus({ preventScroll: true })
  }

  const itens = itensDeNavegacao(usuario?.perfil, estado === 'ativa')
  const nome = usuario?.nome ?? ''
  const primeiroNome = nome.split(' ')[0]
  const perfil = rotuloDoPerfil(usuario?.perfil)

  return (
    <div className="d-flex flex-column min-vh-100">
      <a
        href="#conteudo-principal"
        className="visually-hidden-focusable mn-skip-link"
        onClick={(evento) => {
          evento.preventDefault()
          mainRef.current?.focus()
        }}
      >
        Ir para o conteúdo principal
      </a>

      <header ref={headerRef} onKeyDown={aoTeclar}>
        <Navbar
          aria-label="Navegação principal"
          bg="primary"
          expand="lg"
          className="mn-navbar"
          expanded={menuAberto}
          onToggle={setMenuAberto}
          collapseOnSelect
        >
          <Container>
            {/* Tela estreita: hambúrguer | marca | ícone de pesquisa. */}
            <div className="mn-navbar-lado d-flex d-lg-none">
              <Navbar.Toggle
                ref={toggleRef}
                aria-controls="menu-principal"
                aria-expanded={menuAberto}
                label="Menu de navegação"
              />
            </div>
            <Marca ref={marcaEstreitaRef} className="d-lg-none mx-0" />
            <div className="mn-navbar-lado d-flex d-lg-none justify-content-end">
              {/* Apenas visual nesta versão: não recebe foco nem é anunciado. */}
              <span className="mn-navbar-icone" aria-hidden="true">
                <IconePesquisa />
              </span>
            </div>

            {/* Tela larga: a marca abre a barra. */}
            <Marca ref={marcaLargaRef} className="d-none d-lg-block me-lg-4" />

            <Navbar.Collapse id="menu-principal">
              {itens.length > 0 && (
                <Nav as="ul" className="me-auto">
                  {itens.map((item) => (
                    <Nav.Item as="li" key={item.para}>
                      <Nav.Link
                        as={NavLink}
                        to={item.para}
                        end={item.para === '/'}
                        eventKey={item.para}
                      >
                        {item.rotulo}
                      </Nav.Link>
                    </Nav.Item>
                  ))}
                </Nav>
              )}

              {/* Tela larga: empresa e menu da conta. */}
              <div className="d-none d-lg-flex align-items-center gap-3 ms-auto">
                {nomeExibicao && (
                  <span className="mn-navbar-empresa text-truncate fw-semibold">
                    <span className="visually-hidden">Empresa: </span>
                    {nomeExibicao}
                  </span>
                )}
                <Dropdown align="end" autoClose="outside">
                  <Dropdown.Toggle
                    id="menu-conta"
                    variant="outline-dark"
                    aria-label={`Menu da conta de ${nome}`}
                  >
                    {primeiroNome}
                  </Dropdown.Toggle>
                  <Dropdown.Menu className="mn-conta-menu">
                    <Dropdown.ItemText className="text-break">
                      <DadoDaConta rotulo="Usuário">{nome}</DadoDaConta>
                    </Dropdown.ItemText>
                    <Dropdown.ItemText>
                      <DadoDaConta rotulo="Perfil">{perfil}</DadoDaConta>
                    </Dropdown.ItemText>
                    {nomeExibicao && (
                      <Dropdown.ItemText className="text-break">
                        <DadoDaConta rotulo="Empresa">
                          {nomeExibicao}
                        </DadoDaConta>
                      </Dropdown.ItemText>
                    )}
                    <Dropdown.Divider />
                    <div className="px-3 py-1">
                      <BotaoSair className="w-100" />
                    </div>
                  </Dropdown.Menu>
                </Dropdown>
              </div>

              {/* Tela estreita: bloco da conta, sem Dropdown aninhado. */}
              <div className="d-lg-none pb-3">
                <hr className="my-2" />
                {nomeExibicao && (
                  <p className="mb-1 text-break">
                    <DadoDaConta rotulo="Empresa">{nomeExibicao}</DadoDaConta>
                  </p>
                )}
                <p className="mb-1 text-break">
                  <DadoDaConta rotulo="Usuário">{nome}</DadoDaConta>
                </p>
                <p className="mb-2">
                  <DadoDaConta rotulo="Perfil">{perfil}</DadoDaConta>
                </p>
                <BotaoSair className="w-100" />
              </div>
            </Navbar.Collapse>
          </Container>
        </Navbar>
      </header>

      <main
        id="conteudo-principal"
        ref={mainRef}
        tabIndex={-1}
        className="flex-grow-1 mn-main"
      >
        <MensagemDeNavegacao />
        <Suspense fallback={<CarregandoPagina />}>
          <Outlet />
        </Suspense>
      </main>

      <AppFooter focarAposTopo={focarMarcaVisivel} />
    </div>
  )
}

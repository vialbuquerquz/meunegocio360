import { Suspense, useState } from 'react'
import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import Collapse from 'react-bootstrap/Collapse'
import Container from 'react-bootstrap/Container'
import Form from 'react-bootstrap/Form'
import Nav from 'react-bootstrap/Nav'
import Navbar from 'react-bootstrap/Navbar'
import Spinner from 'react-bootstrap/Spinner'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import logoBranca from '../assets/logo-meunegocio360-branca.png'
import { useAuth } from '../features/auth/index.js'
import { useEmpresa } from '../features/empresa/index.js'
import { IconePesquisa } from '../shared/ui/IconePesquisa.jsx'
import { itensDoPerfil } from './menu.js'

function BotaoSair() {
  const { sair } = useAuth()
  const [saindo, setSaindo] = useState(false)

  return (
    <Button
      type="button"
      variant="outline-dark"
      onClick={() => {
        setSaindo(true)
        sair()
      }}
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
 * Layout da área autenticada (RF-FE-002, "Layout da aplicação"): barra de
 * navegação Laranja com texto Preto (RNF-FE-07 a 09; RNF-FE.md 2.2), logo da
 * marca, menu por perfil (RNF-FE-16), nome da empresa, usuário e Sair.
 *
 * - Telas grandes (lg+): logo à esquerda dos itens do menu.
 * - Telas pequenas: logo à esquerda, menu (hambúrguer) e pesquisa ao centro e
 *   Sair à direita. A pesquisa é apenas visual nesta versão.
 */
export function AppLayout() {
  const { usuario } = useAuth()
  const { nomeExibicao } = useEmpresa()
  const [menuAberto, setMenuAberto] = useState(false)
  const [pesquisaAberta, setPesquisaAberta] = useState(false)
  const itens = itensDoPerfil(usuario?.perfil)

  function alternarMenu(aberto) {
    setMenuAberto(aberto)
    if (aberto) setPesquisaAberta(false)
  }

  function alternarPesquisa() {
    setPesquisaAberta((aberta) => !aberta)
    setMenuAberto(false)
  }

  return (
    <>
      <header>
        <Navbar
          bg="primary"
          expand="lg"
          className="mn-navbar"
          expanded={menuAberto}
          onToggle={alternarMenu}
          collapseOnSelect
        >
          <Container>
            <div className="mn-navbar-lado d-flex align-items-center">
              <Navbar.Brand as={Link} to="/" className="py-0 me-0 me-lg-4">
                <img
                  src={logoBranca}
                  alt="MeuNegocio360 – página inicial"
                  className="mn-navbar-logo"
                  width="558"
                  height="112"
                />
              </Navbar.Brand>
            </div>

            <div className="d-flex d-lg-none align-items-center gap-2">
              <Navbar.Toggle
                aria-controls="menu-principal"
                label="Abrir menu de navegação"
              />
              <Button
                type="button"
                variant="outline-dark"
                className="mn-navbar-icone d-flex align-items-center justify-content-center"
                aria-label="Pesquisar"
                aria-expanded={pesquisaAberta}
                aria-controls="pesquisa-mobile"
                onClick={alternarPesquisa}
              >
                <IconePesquisa />
              </Button>
            </div>

            <div className="mn-navbar-lado d-flex d-lg-none justify-content-end">
              <BotaoSair />
            </div>

            <Navbar.Collapse id="menu-principal">
              <Nav as="ul" className="me-auto" aria-label="Menu principal">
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

              <div className="d-flex flex-column flex-lg-row align-items-lg-center gap-1 gap-lg-3 py-2 py-lg-0">
                {nomeExibicao && (
                  <span className="fw-semibold text-break">
                    <span className="visually-hidden">Empresa: </span>
                    {nomeExibicao}
                  </span>
                )}
                <span className="text-break">
                  <span className="visually-hidden">Usuário: </span>
                  {usuario?.nome}
                </span>
                <div className="d-none d-lg-block">
                  <BotaoSair />
                </div>
              </div>
            </Navbar.Collapse>

            <Collapse in={pesquisaAberta}>
              <div id="pesquisa-mobile" className="w-100 d-lg-none">
                <Form
                  role="search"
                  className="py-2"
                  onSubmit={(e) => e.preventDefault()}
                >
                  <Form.Label htmlFor="pesquisa-campo">Pesquisar</Form.Label>
                  <Form.Control
                    id="pesquisa-campo"
                    type="search"
                    autoComplete="off"
                    aria-describedby="pesquisa-ajuda"
                  />
                  <Form.Text id="pesquisa-ajuda" className="text-body">
                    A pesquisa estará disponível em breve.
                  </Form.Text>
                </Form>
              </div>
            </Collapse>
          </Container>
        </Navbar>
      </header>

      <MensagemDeNavegacao />

      <Suspense fallback={<CarregandoPagina />}>
        <Outlet />
      </Suspense>
    </>
  )
}

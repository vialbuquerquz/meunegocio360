import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Outlet, Route, Routes } from 'react-router'
import {
  AuthProvider,
  GuardaInicializacao,
  LoginPage,
  RequireAuth,
  RequireRole,
  SomenteAnonimo,
} from '../features/auth/index.js'
import {
  CadastroEmpresaPage,
  EmpresaPage,
  EmpresaProvider,
  GuardaEmpresa,
  RequireEmpresa,
} from '../features/empresa/index.js'
import {
  ClienteSelectDemoPage,
  EditarClientePage,
  ListaClientesPage,
  NovoClientePage,
  PERFIS_CLIENTES,
} from '../features/clientes/index.js'
import {
  CategoriasPage,
  EditarItemPage,
  ItemSelectDemoPage,
  ListaCatalogoPage,
  NovoItemPage,
  PERFIS_CATALOGO,
} from '../features/catalogo/index.js'
import {
  EditarFornecedorPage,
  FornecedorSelectDemoPage,
  ListaFornecedoresPage,
  NovoFornecedorPage,
  PERFIS_FORNECEDORES,
} from '../features/fornecedores/index.js'
import { HomePage } from '../features/home/index.js'
import {
  ListaVendasPage,
  NovaVendaPage,
  PERFIS_VENDAS,
  VendaPage,
} from '../features/vendas/index.js'
import { ApiError } from '../shared/lib/http.js'
import { ACCESS_PROFILES } from '../shared/lib/accessProfiles.js'
import TelaCarregando from '../shared/ui/TelaCarregando.jsx'

// Layout e página 404 carregados sob demanda (RNF-FE-05; RF-FE-006, item 6).
const AppLayout = lazy(() => import('./AppLayout.jsx'))
const PaginaNaoEncontrada = lazy(
  () => import('../shared/ui/PaginaNaoEncontrada.jsx'),
)

const SOMENTE_ADMIN = [ACCESS_PROFILES.ADMIN]

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Erros 4xx não melhoram com nova tentativa; o 401 já é tratado no cliente HTTP.
      retry: (tentativas, erro) =>
        !(
          erro instanceof ApiError &&
          erro.status >= 400 &&
          erro.status < 500
        ) && tentativas < 2,
    },
  },
})

/**
 * Área autenticada (RF-FE-002): sessão (RequireAuth) → empresa resolvida uma vez
 * (EmpresaProvider + GuardaEmpresa) → layout com a barra de navegação.
 */
function AreaAutenticada() {
  return (
    <RequireAuth>
      <EmpresaProvider>
        <GuardaEmpresa>
          <AppLayout />
        </GuardaEmpresa>
      </EmpresaProvider>
    </RequireAuth>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <GuardaInicializacao>
            <Suspense fallback={<TelaCarregando />}>
              <Routes>
                <Route
                  path="/login"
                  element={
                    <SomenteAnonimo>
                      <LoginPage />
                    </SomenteAnonimo>
                  }
                />
                <Route element={<AreaAutenticada />}>
                  <Route
                    path="/empresa/cadastro"
                    element={
                      <RequireRole perfis={SOMENTE_ADMIN}>
                        <CadastroEmpresaPage />
                      </RequireRole>
                    }
                  />
                  <Route path="/empresa" element={<EmpresaPage />} />
                  {/* Rotas de negócio: exigem empresa ativa (RequireEmpresa). */}
                  <Route element={<RequireEmpresa />}>
                    <Route path="/" element={<HomePage />} />
                    {/* Vendas (RF-FE-007): ADMIN e OPERADOR_COMERCIAL. */}
                    <Route
                      element={
                        <RequireRole perfis={PERFIS_VENDAS}>
                          <Outlet />
                        </RequireRole>
                      }
                    >
                      <Route path="/vendas" element={<ListaVendasPage />} />
                      <Route path="/vendas/nova" element={<NovaVendaPage />} />
                      <Route path="/vendas/:id" element={<VendaPage />} />
                    </Route>
                    {/* Clientes (RF-FE-003): ADMIN e OPERADOR_COMERCIAL. */}
                    <Route
                      element={
                        <RequireRole perfis={PERFIS_CLIENTES}>
                          <Outlet />
                        </RequireRole>
                      }
                    >
                      <Route path="/clientes" element={<ListaClientesPage />} />
                      <Route
                        path="/clientes/novo"
                        element={<NovoClientePage />}
                      />
                      <Route
                        path="/clientes/:id"
                        element={<EditarClientePage />}
                      />
                      {/* Rota de apoio do ClienteSelect: só em desenvolvimento. */}
                      {ClienteSelectDemoPage && (
                        <Route
                          path="/dev/cliente-select"
                          element={<ClienteSelectDemoPage />}
                        />
                      )}
                    </Route>
                    {/* Fornecedores (RF-FE-004): ADMIN e OPERADOR_FINANCEIRO. */}
                    <Route
                      element={
                        <RequireRole perfis={PERFIS_FORNECEDORES}>
                          <Outlet />
                        </RequireRole>
                      }
                    >
                      <Route
                        path="/fornecedores"
                        element={<ListaFornecedoresPage />}
                      />
                      <Route
                        path="/fornecedores/novo"
                        element={<NovoFornecedorPage />}
                      />
                      <Route
                        path="/fornecedores/:id"
                        element={<EditarFornecedorPage />}
                      />
                      {/* Rota de apoio do FornecedorSelect: só em desenvolvimento. */}
                      {FornecedorSelectDemoPage && (
                        <Route
                          path="/dev/fornecedor-select"
                          element={<FornecedorSelectDemoPage />}
                        />
                      )}
                    </Route>
                    {/* Catálogo (RF-FE-005): ADMIN e OPERADOR_COMERCIAL. */}
                    <Route
                      element={
                        <RequireRole perfis={PERFIS_CATALOGO}>
                          <Outlet />
                        </RequireRole>
                      }
                    >
                      <Route path="/catalogo" element={<ListaCatalogoPage />} />
                      <Route path="/catalogo/novo" element={<NovoItemPage />} />
                      <Route
                        path="/catalogo/categorias"
                        element={<CategoriasPage />}
                      />
                      <Route
                        path="/catalogo/:id"
                        element={<EditarItemPage />}
                      />
                      {/* Rota de apoio do ItemCatalogoSelect: só em desenvolvimento. */}
                      {ItemSelectDemoPage && (
                        <Route
                          path="/dev/item-select"
                          element={<ItemSelectDemoPage />}
                        />
                      )}
                    </Route>
                  </Route>
                </Route>
                <Route path="*" element={<PaginaNaoEncontrada />} />
              </Routes>
            </Suspense>
          </GuardaInicializacao>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}

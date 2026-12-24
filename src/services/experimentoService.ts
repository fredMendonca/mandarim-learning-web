import api from '@/lib/axios'

// ─── Tipos (espelham ExperimentoDtos no backend) ────────────────────────────

export type FaseExperimento =
  | 'PREPARACAO'
  | 'PRE'
  | 'ESTUDO'
  | 'POS'
  | 'INTERVALO'
  | 'RETENCAO'
  | 'ENCERRADO'

export interface ExperimentoResumo {
  id: number
  nome: string
  fase: FaseExperimento
  proximaFase: FaseExperimento | null
  palavrasPorLista: number
  diasEstudo: number
  diasRetencao: number
  semente: number
  criadoEm: string
  faseAlteradaEm: string | null
}

export interface ExperimentoItem {
  conteudoId: number
  hanzi: string
  pinyin: string
  traducao: string
  lista: 'X' | 'Y'
  ordem: number
  par: number
}

export interface ExperimentoParticipante {
  id: number
  codigo: string
  usuarioId: string
  nome: string
  email: string
  listaAdaptativa: 'X' | 'Y'
  sequencia: string
  totalItensTeste: number
  respondidosPre: number
  respondidosPos: number
  respondidosRetencao: number
  estudosAdaptativa: number
  estudosControle: number
  diasComEstudo: number
  ultimoEstudo: string | null
}

export interface ExperimentoDetalhe {
  experimento: ExperimentoResumo
  itens: ExperimentoItem[]
  participantes: ExperimentoParticipante[]
}

export interface LinhaResultado {
  codigo: string
  listaAdaptativa: string
  preAdaptativa: number | null
  posAdaptativa: number | null
  retencaoAdaptativa: number | null
  preControle: number | null
  posControle: number | null
  retencaoControle: number | null
}

export interface Comparacao {
  medida: string
  descricao: string
  n: number
  mediaAdaptativa: number
  mediaControle: number
  teste: {
    n: number
    mediaDiferenca: number
    desvioPadrao: number | null
    dz: number | null
    pBilateral: number
    combinacoes: number
  }
}

export interface ExperimentoAnalise {
  experimento: ExperimentoResumo
  participantes: LinhaResultado[]
  comparacoes: Comparacao[]
  observacao: string
}

export interface CriarExperimentoForm {
  nome: string
  palavrasPorLista: number
  diasEstudo: number
  diasRetencao: number
  usuarioIds: string[]
  semente?: number | null
}

export interface MeuExperimento {
  participando: boolean
  experimentoId: number | null
  nome: string | null
  fase: FaseExperimento | null
  codigo: string | null
  testeTotal: number
  testeRestantes: number
  bloco1RestantesHoje: number
  bloco2RestantesHoje: number
  mensagem: string | null
}

export interface ItemTeste {
  conteudoId: number
  hanzi: string
  pinyin: string
  indice: number
  total: number
}

export interface ItemEstudo {
  conteudoId: number
  hanzi: string
  pinyin: string
  bloco: number
  restantesHoje: number
}

export interface FeedbackEstudo {
  correta: boolean
  traducao: string
  pinyin: string
  restantesHoje: number
}

export interface RespostaExperimento {
  conteudoId: number
  resposta: string
  tempoSegundos: number
}

export const FASE_LABEL: Record<FaseExperimento, string> = {
  PREPARACAO: 'Preparação',
  PRE: 'Pré-teste',
  ESTUDO: 'Estudo',
  POS: 'Pós-teste',
  INTERVALO: 'Intervalo de retenção',
  RETENCAO: 'Teste de retenção',
  ENCERRADO: 'Encerrado',
}

/** Mensagem de erro do backend (ErrorResponse.mensagem) com fallback do interceptor. */
export function mensagemErro(e: unknown, padrao = 'Erro inesperado.'): string {
  const err = e as { message?: string; original?: { response?: { data?: { mensagem?: string } } } }
  return err?.original?.response?.data?.mensagem ?? err?.message ?? padrao
}

async function baixarCsv(url: string, nomePadrao: string): Promise<void> {
  const res = await api.get(url, { responseType: 'blob' })
  const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8' })
  const href = window.URL.createObjectURL(blob)
  const disposition: string = res.headers?.['content-disposition'] ?? ''
  const match = disposition.match(/filename="?([^"]+)"?/)
  const link = document.createElement('a')
  link.href = href
  link.download = match?.[1] ?? nomePadrao
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(href)
}

// ─── Administração ──────────────────────────────────────────────────────────

const ADMIN = '/admin/experimentos'

export const experimentoAdminService = {
  listar: () => api.get<ExperimentoResumo[]>(ADMIN).then((r) => r.data),

  criar: (form: CriarExperimentoForm) => api.post<ExperimentoDetalhe>(ADMIN, form).then((r) => r.data),

  detalhe: (id: number) => api.get<ExperimentoDetalhe>(`${ADMIN}/${id}`).then((r) => r.data),

  avancarFase: (id: number, forcar = false) =>
    api.post<ExperimentoResumo>(`${ADMIN}/${id}/avancar-fase`, null, { params: { forcar } }).then((r) => r.data),

  analise: (id: number) => api.get<ExperimentoAnalise>(`${ADMIN}/${id}/analise`).then((r) => r.data),

  exportarTestes: (id: number) => baixarCsv(`${ADMIN}/${id}/exportar/testes`, `experimento-${id}-testes.csv`),

  exportarEstudos: (id: number) => baixarCsv(`${ADMIN}/${id}/exportar/estudos`, `experimento-${id}-estudos.csv`),
}

// ─── Participante ───────────────────────────────────────────────────────────

const PART = '/experimento'

export const experimentoService = {
  meu: () => api.get<MeuExperimento>(`${PART}/meu`).then((r) => r.data),

  /** null quando o teste da fase foi concluído (HTTP 204). */
  proximoTeste: () =>
    api.get<ItemTeste>(`${PART}/teste/proximo`).then((r) => (r.status === 204 ? null : r.data)),

  responderTeste: (req: RespostaExperimento) =>
    api.post<{ restantes: number }>(`${PART}/teste/responder`, req).then((r) => r.data),

  /** null quando a sessão do dia no bloco terminou (HTTP 204). */
  proximoEstudo: (bloco: 1 | 2) =>
    api.get<ItemEstudo>(`${PART}/estudo/${bloco}/proximo`).then((r) => (r.status === 204 ? null : r.data)),

  responderEstudo: (bloco: 1 | 2, req: RespostaExperimento) =>
    api.post<FeedbackEstudo>(`${PART}/estudo/${bloco}/responder`, req).then((r) => r.data),
}

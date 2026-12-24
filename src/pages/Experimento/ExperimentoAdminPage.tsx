import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { FlaskConical, Download, ChevronRight, RefreshCcw } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Alert } from '@/components/ui/Alert'
import { Input } from '@/components/ui/Input'
import { Loading } from '@/components/ui/Loading'
import { OuvirChines } from '@/components/ui/OuvirChines'
import { useAuth } from '@/context/AuthContext'
import { usuarioService } from '@/services/usuarioService'
import {
  experimentoAdminService,
  FASE_LABEL,
  mensagemErro,
  type ExperimentoAnalise,
  type ExperimentoDetalhe,
  type ExperimentoResumo,
} from '@/services/experimentoService'
import type { Usuario } from '@/types'

const fmt = (v: number | null | undefined, casas = 1) =>
  v === null || v === undefined ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: casas, minimumFractionDigits: casas })

export function ExperimentoAdminPage() {
  const [lista, setLista] = useState<ExperimentoResumo[]>([])
  const [selecionado, setSelecionado] = useState<number | null>(null)
  const [detalhe, setDetalhe] = useState<ExperimentoDetalhe | null>(null)
  const [analise, setAnalise] = useState<ExperimentoAnalise | null>(null)
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [avancando, setAvancando] = useState(false)
  const [mostrarListas, setMostrarListas] = useState(false)

  const carregarLista = useCallback(async () => {
    setErro(null)
    try {
      const l = await experimentoAdminService.listar()
      setLista(l)
      setSelecionado((atual) => atual ?? l[0]?.id ?? null)
    } catch (e) {
      setErro(mensagemErro(e))
    } finally {
      setLoading(false)
    }
  }, [])

  const carregarDetalhe = useCallback(async (id: number) => {
    setErro(null)
    try {
      const [d, a] = await Promise.all([experimentoAdminService.detalhe(id), experimentoAdminService.analise(id)])
      setDetalhe(d)
      setAnalise(a)
    } catch (e) {
      setErro(mensagemErro(e))
    }
  }, [])

  useEffect(() => {
    carregarLista()
  }, [carregarLista])

  useEffect(() => {
    if (selecionado !== null) carregarDetalhe(selecionado)
  }, [selecionado, carregarDetalhe])

  const emAndamento = lista.some((e) => e.fase !== 'ENCERRADO')

  async function avancar() {
    if (!detalhe?.experimento.proximaFase) return
    const exp = detalhe.experimento
    const prox = exp.proximaFase!
    if (!window.confirm(`Abrir a fase "${FASE_LABEL[prox]}"? Esta ação não pode ser desfeita.`)) return
    setAvancando(true)
    setErro(null)
    try {
      await experimentoAdminService.avancarFase(exp.id)
      setOk(`Fase "${FASE_LABEL[prox]}" aberta.`)
    } catch (e) {
      const msg = mensagemErro(e)
      if (msg.includes('Confirme') && window.confirm(`${msg}\n\nAvançar mesmo assim?`)) {
        try {
          await experimentoAdminService.avancarFase(exp.id, true)
          setOk(`Fase "${FASE_LABEL[prox]}" aberta (com testes incompletos).`)
        } catch (e2) {
          setErro(mensagemErro(e2))
        }
      } else {
        setErro(msg)
      }
    } finally {
      setAvancando(false)
      await carregarLista()
      await carregarDetalhe(exp.id)
    }
  }

  if (loading) return <Loading fullPage />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Experimento crossover"
        subtitle="Cada participante estuda uma lista no modo adaptativo e outra no modo controle; ambas medidas pelo mesmo teste."
      />

      {erro && <Alert type="error" message={erro} onClose={() => setErro(null)} />}
      {ok && <Alert type="success" message={ok} onClose={() => setOk(null)} />}

      {!emAndamento && (
        <CriarExperimento
          onCriado={async (id) => {
            setOk('Experimento criado. Listas sorteadas e participantes contrabalanceados.')
            await carregarLista()
            setSelecionado(id)
          }}
        />
      )}

      {lista.length > 1 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Experimentos">
          {lista.map((e) => (
            <Button
              key={e.id}
              size="sm"
              variant={e.id === selecionado ? 'primary' : 'outline'}
              onClick={() => setSelecionado(e.id)}
            >
              #{e.id} {e.nome}
            </Button>
          ))}
        </div>
      )}

      {detalhe && (
        <>
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">
                  #{detalhe.experimento.id} {detalhe.experimento.nome}
                </h2>
                <p className="text-sm text-slate-500">
                  {detalhe.experimento.palavrasPorLista} palavras por lista · {detalhe.experimento.diasEstudo} dias de
                  estudo · retenção após {detalhe.experimento.diasRetencao} dias · semente {detalhe.experimento.semente}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={detalhe.experimento.fase === 'ENCERRADO' ? 'default' : 'info'}>
                  {FASE_LABEL[detalhe.experimento.fase]}
                </Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<RefreshCcw size={14} />}
                  onClick={() => carregarDetalhe(detalhe.experimento.id)}
                >
                  Atualizar
                </Button>
                {detalhe.experimento.proximaFase && (
                  <Button size="sm" loading={avancando} icon={<ChevronRight size={14} />} onClick={avancar}>
                    Abrir: {FASE_LABEL[detalhe.experimento.proximaFase]}
                  </Button>
                )}
              </div>
            </div>
            {detalhe.experimento.faseAlteradaEm && (
              <p className="mt-2 text-xs text-slate-400">
                Fase alterada em {new Date(detalhe.experimento.faseAlteradaEm).toLocaleString('pt-BR')}
              </p>
            )}
          </Card>

          <Card className="p-5 overflow-x-auto">
            <h3 className="font-semibold text-slate-800 mb-3">Participantes e progresso</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200">
                  <th scope="col" className="py-2 pr-3">Código</th>
                  <th scope="col" className="py-2 pr-3">Nome</th>
                  <th scope="col" className="py-2 pr-3">Sequência</th>
                  <th scope="col" className="py-2 pr-3">Pré</th>
                  <th scope="col" className="py-2 pr-3">Pós</th>
                  <th scope="col" className="py-2 pr-3">Retenção</th>
                  <th scope="col" className="py-2 pr-3">Estudos A / C</th>
                  <th scope="col" className="py-2 pr-3">Dias c/ estudo</th>
                  <th scope="col" className="py-2">Último estudo</th>
                </tr>
              </thead>
              <tbody>
                {detalhe.participantes.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 font-medium">{p.codigo}</td>
                    <td className="py-2 pr-3">{p.nome}</td>
                    <td className="py-2 pr-3">{p.sequencia}</td>
                    <td className="py-2 pr-3">{p.respondidosPre}/{p.totalItensTeste}</td>
                    <td className="py-2 pr-3">{p.respondidosPos}/{p.totalItensTeste}</td>
                    <td className="py-2 pr-3">{p.respondidosRetencao}/{p.totalItensTeste}</td>
                    <td className="py-2 pr-3">{p.estudosAdaptativa} / {p.estudosControle}</td>
                    <td className="py-2 pr-3">{p.diasComEstudo}</td>
                    <td className="py-2">{p.ultimoEstudo ? new Date(p.ultimoEstudo).toLocaleString('pt-BR') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {analise && (
            <Card className="p-5 overflow-x-auto space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-800">Resultados (% de acerto por condição)</h3>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<Download size={14} />}
                    onClick={() => experimentoAdminService.exportarTestes(detalhe.experimento.id).catch((e) => setErro(mensagemErro(e)))}
                  >
                    CSV testes
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<Download size={14} />}
                    onClick={() => experimentoAdminService.exportarEstudos(detalhe.experimento.id).catch((e) => setErro(mensagemErro(e)))}
                  >
                    CSV estudos
                  </Button>
                </div>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-200">
                    <th scope="col" className="py-2 pr-3">Código</th>
                    <th scope="col" className="py-2 pr-3">Pré A</th>
                    <th scope="col" className="py-2 pr-3">Pós A</th>
                    <th scope="col" className="py-2 pr-3">Ret. A</th>
                    <th scope="col" className="py-2 pr-3">Pré C</th>
                    <th scope="col" className="py-2 pr-3">Pós C</th>
                    <th scope="col" className="py-2">Ret. C</th>
                  </tr>
                </thead>
                <tbody>
                  {analise.participantes.map((l) => (
                    <tr key={l.codigo} className="border-b border-slate-100">
                      <td className="py-2 pr-3 font-medium">{l.codigo}</td>
                      <td className="py-2 pr-3">{fmt(l.preAdaptativa)}</td>
                      <td className="py-2 pr-3">{fmt(l.posAdaptativa)}</td>
                      <td className="py-2 pr-3">{fmt(l.retencaoAdaptativa)}</td>
                      <td className="py-2 pr-3">{fmt(l.preControle)}</td>
                      <td className="py-2 pr-3">{fmt(l.posControle)}</td>
                      <td className="py-2">{fmt(l.retencaoControle)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-xs text-slate-500">A = adaptativa; C = controle. “—” = teste ainda incompleto.</p>

              {analise.comparacoes.length > 0 ? (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-slate-200">
                      <th scope="col" className="py-2 pr-3">Medida</th>
                      <th scope="col" className="py-2 pr-3">n</th>
                      <th scope="col" className="py-2 pr-3">Média A</th>
                      <th scope="col" className="py-2 pr-3">Média C</th>
                      <th scope="col" className="py-2 pr-3">Diferença</th>
                      <th scope="col" className="py-2 pr-3">d_z</th>
                      <th scope="col" className="py-2">p (exato)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analise.comparacoes.map((c) => (
                      <tr key={c.medida} className="border-b border-slate-100">
                        <td className="py-2 pr-3">{c.descricao}</td>
                        <td className="py-2 pr-3">{c.n}</td>
                        <td className="py-2 pr-3">{fmt(c.mediaAdaptativa)}</td>
                        <td className="py-2 pr-3">{fmt(c.mediaControle)}</td>
                        <td className="py-2 pr-3">{fmt(c.teste.mediaDiferenca)}</td>
                        <td className="py-2 pr-3">{fmt(c.teste.dz, 2)}</td>
                        <td className="py-2">{fmt(c.teste.pBilateral, 3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-sm text-slate-500">As comparações aparecem quando houver testes completos.</p>
              )}
              <p className="text-xs text-slate-500">{analise.observacao}</p>
            </Card>
          )}

          <Card className="p-5 overflow-x-auto">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-semibold text-slate-800">Listas sorteadas</h3>
              <Button
                size="sm"
                variant="outline"
                aria-expanded={mostrarListas}
                onClick={() => {
                  if (mostrarListas || window.confirm('As listas contêm as palavras e as traduções do teste. Se você também é participante, só abra após concluir seus testes. Mostrar?')) {
                    setMostrarListas((v) => !v)
                  }
                }}
              >
                {mostrarListas ? 'Ocultar listas' : 'Mostrar listas'}
              </Button>
            </div>
            {!mostrarListas && (
              <p className="text-sm text-slate-500">Listas ocultas para não expor as respostas do teste.</p>
            )}
            {mostrarListas && <div className="grid gap-6 md:grid-cols-2">
              {(['X', 'Y'] as const).map((l) => (
                <table key={l} className="w-full text-sm">
                  <caption className="text-left font-medium text-slate-700 mb-1">Lista {l}</caption>
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-slate-200">
                      <th scope="col" className="py-1 pr-2">#</th>
                      <th scope="col" className="py-1 pr-2">Hanzi</th>
                      <th scope="col" className="py-1 pr-2">Pinyin</th>
                      <th scope="col" className="py-1 pr-2">Tradução</th>
                      <th scope="col" className="py-1">Par</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detalhe.itens
                      .filter((i) => i.lista === l)
                      .map((i) => (
                        <tr key={i.conteudoId} className="border-b border-slate-100">
                          <td className="py-1 pr-2">{i.ordem}</td>
                          <td className="py-1 pr-2" lang="zh">
                            {i.hanzi} <OuvirChines texto={i.hanzi} size="sm" />
                          </td>
                          <td className="py-1 pr-2">{i.pinyin}</td>
                          <td className="py-1 pr-2">{i.traducao}</td>
                          <td className="py-1">{i.par}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              ))}
            </div>}
          </Card>
        </>
      )}

      {!detalhe && lista.length === 0 && (
        <p className="text-sm text-slate-500 flex items-center gap-2">
          <FlaskConical size={16} /> Nenhum experimento criado ainda.
        </p>
      )}
    </div>
  )
}

// ─── Formulário de criação ──────────────────────────────────────────────────

function CriarExperimento({ onCriado }: { onCriado: (id: number) => void }) {
  const { user } = useAuth()
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set())
  const [nome, setNome] = useState('Experimento crossover')
  const [palavras, setPalavras] = useState(20)
  const [dias, setDias] = useState(10)
  const [retencao, setRetencao] = useState(7)
  const [semente, setSemente] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    usuarioService
      .listar()
      .then((l) => setUsuarios(l.filter((u) => u.ativo && u.id !== user?.id)))
      .catch((e) => setErro(mensagemErro(e)))
  }, [user?.id])

  const ordenados = useMemo(() => [...usuarios].sort((a, b) => a.nome.localeCompare(b.nome)), [usuarios])

  function alternar(id: string) {
    setSelecionados((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  async function criar(e: FormEvent) {
    e.preventDefault()
    if (selecionados.size < 2) {
      setErro('Selecione ao menos 2 participantes.')
      return
    }
    if (selecionados.size % 2 !== 0 && !window.confirm('Número ímpar de participantes: as sequências ficarão desbalanceadas em 1. Continuar?')) {
      return
    }
    setSalvando(true)
    setErro(null)
    try {
      const d = await experimentoAdminService.criar({
        nome,
        palavrasPorLista: palavras,
        diasEstudo: dias,
        diasRetencao: retencao,
        usuarioIds: [...selecionados],
        semente: semente.trim() ? Number(semente) : null,
      })
      onCriado(d.experimento.id)
    } catch (e2) {
      setErro(mensagemErro(e2))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Card className="p-5">
      <form onSubmit={criar} className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-800">Novo experimento</h2>
        {erro && <Alert type="error" message={erro} />}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Input id="exp-nome" label="Nome" value={nome} onChange={(e) => setNome(e.target.value)} required maxLength={120} />
          </div>
          <Input id="exp-palavras" label="Palavras por lista" type="number" min={5} max={50} value={palavras}
            onChange={(e) => setPalavras(Number(e.target.value))} required />
          <Input id="exp-dias" label="Dias de estudo" type="number" min={1} value={dias}
            onChange={(e) => setDias(Number(e.target.value))} required />
          <Input id="exp-retencao" label="Dias até a retenção" type="number" min={1} value={retencao}
            onChange={(e) => setRetencao(Number(e.target.value))} required />
        </div>
        <Input id="exp-semente" label="Semente (opcional)" value={semente} inputMode="numeric"
          onChange={(e) => setSemente(e.target.value.replace(/[^0-9]/g, ''))}
          helperText="Em branco: gerada automaticamente e registrada para reprodutibilidade." />

        <fieldset>
          <legend className="text-sm font-medium text-slate-700 mb-2">
            Participantes ({selecionados.size} selecionados)
          </legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ordenados.map((u) => (
              <label key={u.id} className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={selecionados.has(u.id)} onChange={() => alternar(u.id)} />
                {u.nome} <span className="text-xs text-slate-400">{u.email}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <p className="text-xs text-slate-500">
          Ao criar, o sistema sorteia {2 * palavras} palavras que nenhum usuário viu antes, forma pares semelhantes
          (nível HSK, dificuldade e número de caracteres), divide-os entre as listas X e Y e alterna a lista adaptativa
          entre os participantes.
        </p>
        <div className="flex justify-end">
          <Button type="submit" loading={salvando} icon={<FlaskConical size={15} />}>
            Criar e sortear
          </Button>
        </div>
      </form>
    </Card>
  )
}

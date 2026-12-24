import { useCallback, useEffect, useRef, useState } from 'react'
import { FlaskConical, CheckCircle2, XCircle, ChevronRight, ArrowLeft, ClipboardCheck } from 'lucide-react'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Alert } from '@/components/ui/Alert'
import { Loading } from '@/components/ui/Loading'
import { EmptyState } from '@/components/ui/EmptyState'
import { OuvirChines } from '@/components/ui/OuvirChines'
import {
  experimentoService,
  FASE_LABEL,
  mensagemErro,
  type FeedbackEstudo,
  type ItemEstudo,
  type ItemTeste,
  type MeuExperimento,
} from '@/services/experimentoService'
import clsx from 'clsx'

/**
 * Tela do participante. Mostra apenas o que a fase atual permite:
 * - PRE / POS / RETENCAO: teste com as palavras das duas listas, sem correção;
 * - ESTUDO: dois blocos (rótulos neutros "Bloco 1" e "Bloco 2"), com feedback.
 */
export function ExperimentoPage() {
  const [meu, setMeu] = useState<MeuExperimento | null>(null)
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [blocoAtivo, setBlocoAtivo] = useState<1 | 2 | null>(null)

  const carregar = useCallback(async () => {
    setLoading(true)
    setErro(null)
    try {
      setMeu(await experimentoService.meu())
    } catch (e) {
      setErro(mensagemErro(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    carregar()
  }, [carregar])

  if (loading) return <Loading fullPage />
  if (erro) return <Alert type="error" message={erro} />
  if (!meu?.participando || !meu.fase) {
    return (
      <EmptyState
        icon={<FlaskConical size={40} />}
        title="Você não participa de um experimento em andamento"
        description="Quando o pesquisador incluir você em um experimento, as atividades aparecerão aqui."
      />
    )
  }

  const emTeste = ['PRE', 'POS', 'RETENCAO'].includes(meu.fase) && meu.testeRestantes > 0

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader
        title="Experimento"
        subtitle={`Participante ${meu.codigo} · Etapa: ${FASE_LABEL[meu.fase]}`}
      />

      {meu.mensagem && <Alert type="info" message={meu.mensagem} className="mb-5" />}

      {emTeste && <TesteView total={meu.testeTotal} onConcluir={carregar} />}

      {meu.fase === 'ESTUDO' && blocoAtivo === null && (
        <div className="grid gap-4 sm:grid-cols-2">
          {([1, 2] as const).map((b) => {
            const restantes = b === 1 ? meu.bloco1RestantesHoje : meu.bloco2RestantesHoje
            return (
              <Card key={b} className="p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-slate-800">Bloco {b}</h2>
                  {restantes > 0 ? (
                    <Badge variant="info">{restantes} palavra(s) hoje</Badge>
                  ) : (
                    <Badge variant="success">Concluído hoje</Badge>
                  )}
                </div>
                <Button disabled={restantes === 0} onClick={() => setBlocoAtivo(b)}>
                  {restantes > 0 ? 'Estudar' : 'Nada pendente hoje'}
                </Button>
              </Card>
            )
          })}
          <p className="sm:col-span-2 text-xs text-slate-500">
            Faça os dois blocos todos os dias. Sugestão de hoje: comece pelo Bloco{' '}
            {new Date().getDate() % 2 === 0 ? 1 : 2}. Não estude estas palavras em outros
            aplicativos, cadernos ou materiais durante o experimento.
          </p>
        </div>
      )}

      {meu.fase === 'ESTUDO' && blocoAtivo !== null && (
        <EstudoView
          bloco={blocoAtivo}
          onVoltar={() => {
            setBlocoAtivo(null)
            carregar()
          }}
        />
      )}
    </div>
  )
}

// ─── Teste (sem feedback) ───────────────────────────────────────────────────

function TesteView({ total, onConcluir }: { total: number; onConcluir: () => void }) {
  const [item, setItem] = useState<ItemTeste | null>(null)
  const [resposta, setResposta] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const inicio = useRef(Date.now())
  const inputRef = useRef<HTMLInputElement>(null)

  const proximo = useCallback(async () => {
    setErro(null)
    try {
      const next = await experimentoService.proximoTeste()
      if (!next) {
        onConcluir()
        return
      }
      setItem(next)
      setResposta('')
      inicio.current = Date.now()
      setTimeout(() => inputRef.current?.focus(), 0)
    } catch (e) {
      setErro(mensagemErro(e))
    }
  }, [onConcluir])

  useEffect(() => {
    proximo()
  }, [proximo])

  async function enviar(texto: string) {
    if (!item || enviando) return
    setEnviando(true)
    try {
      await experimentoService.responderTeste({
        conteudoId: item.conteudoId,
        resposta: texto,
        tempoSegundos: Math.round((Date.now() - inicio.current) / 1000),
      })
      await proximo()
    } catch (e) {
      setErro(mensagemErro(e))
    } finally {
      setEnviando(false)
    }
  }

  if (erro) return <Alert type="error" message={erro} />
  if (!item) return <Loading />

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <span className="flex items-center gap-2 text-sm font-medium text-slate-600">
          <ClipboardCheck size={16} /> Teste
        </span>
        <span className="text-sm text-slate-500" aria-live="polite">
          {item.indice} de {total}
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-slate-100 mb-6" aria-hidden="true">
        <div
          className="h-1.5 rounded-full bg-primary-500 transition-all"
          style={{ width: `${((item.indice - 1) / total) * 100}%` }}
        />
      </div>

      <div className="text-center mb-6">
        <p className="text-6xl font-bold text-slate-800" lang="zh">{item.hanzi}</p>
        <OuvirChines texto={item.hanzi} size="lg" className="mt-2" />
        {item.pinyin && <p className="mt-2 text-lg text-slate-500">{item.pinyin}</p>}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          enviar(resposta)
        }}
        className="flex flex-col gap-3"
      >
        <label htmlFor="resposta-teste" className="text-sm font-medium text-slate-700">
          Tradução em português
        </label>
        <input
          id="resposta-teste"
          ref={inputRef}
          value={resposta}
          onChange={(e) => setResposta(e.target.value)}
          autoComplete="off"
          maxLength={500}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
        <div className="flex gap-2 justify-end">
          <Button type="button" variant="outline" disabled={enviando} onClick={() => enviar('')}>
            Não sei
          </Button>
          <Button type="submit" loading={enviando} disabled={!resposta.trim()}>
            Confirmar
          </Button>
        </div>
        <p className="text-xs text-slate-400">
          Não há correção durante o teste. Cada palavra é respondida uma única vez.
        </p>
      </form>
    </Card>
  )
}

// ─── Estudo (com feedback) ──────────────────────────────────────────────────

function EstudoView({ bloco, onVoltar }: { bloco: 1 | 2; onVoltar: () => void }) {
  const [item, setItem] = useState<ItemEstudo | null>(null)
  const [fim, setFim] = useState(false)
  const [resposta, setResposta] = useState('')
  const [feedback, setFeedback] = useState<FeedbackEstudo | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const inicio = useRef(Date.now())
  const inputRef = useRef<HTMLInputElement>(null)

  const proximo = useCallback(async () => {
    setErro(null)
    setFeedback(null)
    try {
      const next = await experimentoService.proximoEstudo(bloco)
      if (!next) {
        setFim(true)
        return
      }
      setItem(next)
      setResposta('')
      inicio.current = Date.now()
      setTimeout(() => inputRef.current?.focus(), 0)
    } catch (e) {
      setErro(mensagemErro(e))
    }
  }, [bloco])

  useEffect(() => {
    proximo()
  }, [proximo])

  async function enviar(texto: string) {
    if (!item || enviando) return
    setEnviando(true)
    try {
      setFeedback(
        await experimentoService.responderEstudo(bloco, {
          conteudoId: item.conteudoId,
          resposta: texto,
          tempoSegundos: Math.round((Date.now() - inicio.current) / 1000),
        }),
      )
    } catch (e) {
      setErro(mensagemErro(e))
    } finally {
      setEnviando(false)
    }
  }

  const voltar = (
    <Button variant="ghost" size="sm" icon={<ArrowLeft size={14} />} onClick={onVoltar}>
      Voltar aos blocos
    </Button>
  )

  if (erro) return <div className="space-y-3"><Alert type="error" message={erro} />{voltar}</div>
  if (fim) {
    return (
      <Card className="p-6 text-center space-y-3">
        <CheckCircle2 size={36} className="mx-auto text-green-500" />
        <p className="font-medium text-slate-700">Bloco {bloco} concluído por hoje.</p>
        {voltar}
      </Card>
    )
  }
  if (!item) return <Loading />

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-6">
        {voltar}
        <span className="text-sm text-slate-500" aria-live="polite">
          Bloco {bloco} · {feedback ? feedback.restantesHoje : item.restantesHoje} restante(s) hoje
        </span>
      </div>

      <div className="text-center mb-6">
        <p className="text-6xl font-bold text-slate-800" lang="zh">{item.hanzi}</p>
        <OuvirChines texto={item.hanzi} size="lg" className="mt-2" />
        {item.pinyin && <p className="mt-2 text-lg text-slate-500">{item.pinyin}</p>}
      </div>

      {!feedback ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            enviar(resposta)
          }}
          className="flex flex-col gap-3"
        >
          <label htmlFor="resposta-estudo" className="text-sm font-medium text-slate-700">
            Tradução em português
          </label>
          <input
            id="resposta-estudo"
            ref={inputRef}
            value={resposta}
            onChange={(e) => setResposta(e.target.value)}
            autoComplete="off"
            maxLength={500}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="outline" disabled={enviando} onClick={() => enviar('')}>
              Não sei
            </Button>
            <Button type="submit" loading={enviando} disabled={!resposta.trim()}>
              Responder
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-4">
          <div
            role="status"
            className={clsx(
              'flex items-start gap-3 rounded-lg border p-4',
              feedback.correta ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200',
            )}
          >
            {feedback.correta ? (
              <CheckCircle2 size={20} className="text-green-500 shrink-0" />
            ) : (
              <XCircle size={20} className="text-red-500 shrink-0" />
            )}
            <div>
              <p className="font-medium text-slate-800">{feedback.correta ? 'Correto' : 'Incorreto'}</p>
              <p className="text-sm text-slate-600">
                Tradução: <strong>{feedback.traducao}</strong>
                {feedback.pinyin ? ` (${feedback.pinyin})` : ''}
              </p>
            </div>
          </div>
          <Button onClick={proximo} icon={<ChevronRight size={15} />} className="self-end" autoFocus>
            Próxima
          </Button>
        </div>
      )}
    </Card>
  )
}

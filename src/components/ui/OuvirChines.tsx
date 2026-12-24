import { useEffect, useState, type MouseEvent } from 'react'
import { Volume2 } from 'lucide-react'
import clsx from 'clsx'

/**
 * Botão "ouvir" para textos em chinês. Usa a síntese de fala do navegador
 * (Web Speech API) com voz em mandarim. No Chrome, a voz preferida é a
 * "Google 普通话"; no Edge, as vozes Microsoft em zh-CN.
 * Não renderiza nada se o texto não tiver caracteres chineses.
 */

const TEM_CHINES = /[\u3400-\u9fff\uf900-\ufaff]/

const suportado = typeof window !== 'undefined' && 'speechSynthesis' in window

function vozMandarim(): SpeechSynthesisVoice | null {
  if (!suportado) return null
  const vozes = window.speechSynthesis.getVoices()
  const continente = vozes.filter((v) => /^(zh|cmn)[-_](CN|Hans)/i.test(v.lang))
  const qualquerMandarim = vozes.filter(
    (v) => /^(zh|cmn)/i.test(v.lang) && !/HK|yue/i.test(v.lang), // exclui cantonês
  )
  const candidatas = continente.length ? continente : qualquerMandarim
  return (
    candidatas.find((v) => /google/i.test(v.name)) ??
    candidatas.find((v) => /natural|online/i.test(v.name)) ??
    candidatas[0] ??
    null
  )
}

function useVozMandarim() {
  const [voz, setVoz] = useState<SpeechSynthesisVoice | null>(() => vozMandarim())
  const [carregou, setCarregou] = useState(() => suportado && window.speechSynthesis.getVoices().length > 0)

  useEffect(() => {
    if (!suportado) return
    const atualizar = () => {
      setVoz(vozMandarim())
      setCarregou(window.speechSynthesis.getVoices().length > 0)
    }
    window.speechSynthesis.addEventListener('voiceschanged', atualizar)
    atualizar()
    return () => window.speechSynthesis.removeEventListener('voiceschanged', atualizar)
  }, [])

  return { voz, carregou }
}

interface OuvirChinesProps {
  texto?: string | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const tamanhos = { sm: 14, md: 18, lg: 24 }

export function OuvirChines({ texto, size = 'md', className }: OuvirChinesProps) {
  const { voz, carregou } = useVozMandarim()
  const [falando, setFalando] = useState(false)

  if (!texto || !TEM_CHINES.test(texto)) return null

  const indisponivel = !suportado || (carregou && !voz)
  const titulo = indisponivel
    ? 'Voz em chinês indisponível neste navegador. Use o Chrome ou o Edge, ou instale a voz "Chinês (simplificado)" no Windows.'
    : 'Ouvir pronúncia em chinês'

  function falar(e: MouseEvent) {
    e.preventDefault()
    e.stopPropagation() // não aciona o clique da linha/cartão onde o botão está
    if (indisponivel) return
    const synth = window.speechSynthesis
    synth.cancel()
    // Lê só os trechos em chinês (ex.: "Qual a tradução de 你好?" → "你好").
    const trechos = texto!.match(/[\u3400-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef]+/g) ?? []
    const fala = new SpeechSynthesisUtterance(trechos.join('，'))
    fala.lang = voz?.lang ?? 'zh-CN'
    if (voz) fala.voice = voz
    fala.rate = 0.8
    fala.onstart = () => setFalando(true)
    fala.onend = () => setFalando(false)
    fala.onerror = () => setFalando(false)
    synth.speak(fala)
  }

  return (
    <button
      type="button"
      onClick={falar}
      disabled={indisponivel}
      title={titulo}
      aria-label={titulo}
      className={clsx(
        'inline-flex items-center justify-center rounded-full p-1.5 align-middle transition-colors',
        'text-primary-600 hover:bg-primary-50 focus:outline-none focus:ring-2 focus:ring-primary-500',
        'disabled:opacity-40 disabled:cursor-not-allowed',
        falando && 'bg-primary-50',
        className,
      )}
    >
      <Volume2 size={tamanhos[size]} className={clsx(falando && 'animate-pulse')} />
    </button>
  )
}

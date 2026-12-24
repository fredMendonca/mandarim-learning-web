import { useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { experimentoService, type MeuExperimento } from '@/services/experimentoService'

/**
 * Indica se o aluno logado participa de um experimento em andamento.
 * Enquanto participa, quiz, revisões e recomendações ficam ocultos para que
 * a exposição às palavras aconteça só no módulo do experimento.
 */
export function useMeuExperimento() {
  const { user, isAluno } = useAuth()
  const [meu, setMeu] = useState<MeuExperimento | null>(null)
  const [carregado, setCarregado] = useState(false)

  useEffect(() => {
    let ativo = true
    if (!user || !isAluno) {
      setMeu(null)
      setCarregado(true)
      return
    }
    setCarregado(false)
    experimentoService
      .meu()
      .then((m) => ativo && setMeu(m))
      .catch(() => ativo && setMeu(null))
      .finally(() => ativo && setCarregado(true))
    return () => {
      ativo = false
    }
  }, [user, isAluno])

  const participando = !!meu?.participando && meu.fase !== 'ENCERRADO'
  return { meu, participando, carregado }
}

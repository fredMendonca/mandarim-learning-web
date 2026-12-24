import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { Loading } from '@/components/ui/Loading'
import { useMeuExperimento } from '@/hooks/useMeuExperimento'

/**
 * Redireciona participantes de experimento em andamento para /experimento.
 * Evita que estudem as palavras das listas por outros caminhos do app
 * (quiz, revisões, recomendações), o que contaminaria as condições.
 */
export function ForaDoExperimento({ children }: { children: ReactNode }) {
  const { participando, carregado } = useMeuExperimento()
  if (!carregado) return <Loading fullPage />
  if (participando) return <Navigate to="/experimento" replace />
  return <>{children}</>
}

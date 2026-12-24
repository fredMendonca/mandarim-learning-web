import api from '@/lib/axios'

const BASE = '/admin/exportacao'

export const exportacaoService = {
  /**
   * Baixa o CSV único de validação da priorização (todos os usuários).
   * Dispara o download no navegador.
   */
  validacaoPriorizacao: async (): Promise<void> => {
    const res = await api.get(`${BASE}/validacao-priorizacao`, {
      responseType: 'blob',
    })

    const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8' })
    const url = window.URL.createObjectURL(blob)

    // Tenta extrair o nome do arquivo do header Content-Disposition
    const disposition: string = res.headers?.['content-disposition'] ?? ''
    const match = disposition.match(/filename="?([^"]+)"?/)
    const fileName = match?.[1] ?? `validacao-priorizacao-${new Date().toISOString().slice(0, 10)}.csv`

    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  },
}

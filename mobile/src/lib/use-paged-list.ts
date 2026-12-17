import { useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import type { Pagination } from '@/lib/api'

export const PAGE_SIZE = 50

const messageOf = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback

/**
 * Loads a server-paginated list page by page. The first page reloads (debounced)
 * whenever `fetchPage` changes, such as a new search or filter, and each time the
 * screen regains focus. Responses from superseded searches are ignored, so a
 * slow earlier request cannot overwrite newer results.
 */
export function usePagedList<T extends { id: string }>(fetchPage: (page: number) => Promise<Pagination<T>>, fallbackError: string) {
  const [items, setItems] = useState<T[]>([])
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [moreError, setMoreError] = useState('')
  const generation = useRef(0)

  const reload = useCallback(async () => {
    const current = ++generation.current
    setLoading(true)
    try {
      const result = await fetchPage(1)
      if (current !== generation.current) return
      setItems(result.items); setPage(1); setPages(result.pagination.pages); setError(''); setMoreError('')
    } catch (e) {
      if (current === generation.current) setError(messageOf(e, fallbackError))
    } finally {
      if (current === generation.current) setLoading(false)
    }
  }, [fetchPage, fallbackError])

  const loadMore = useCallback(async () => {
    if (loadingMore || page >= pages) return
    const current = generation.current
    setLoadingMore(true); setMoreError('')
    try {
      const result = await fetchPage(page + 1)
      if (current !== generation.current) return
      // Rows created since page 1 shift offsets; skip any already shown.
      setItems(shown => { const seen = new Set(shown.map(x => x.id)); return [...shown, ...result.items.filter(x => !seen.has(x.id))] })
      setPage(page + 1); setPages(result.pagination.pages)
    } catch (e) {
      if (current === generation.current) setMoreError(messageOf(e, fallbackError))
    } finally { setLoadingMore(false) }
  }, [fetchPage, fallbackError, loadingMore, page, pages])

  useFocusEffect(useCallback(() => {
    const timer = setTimeout(reload, 250)
    return () => clearTimeout(timer)
  }, [reload]))

  return { items, loading, error, loadingMore, moreError, hasMore: page < pages, loadMore, reload }
}

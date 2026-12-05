import { useLayoutEffect, useRef } from 'react'

export function usePageMotion(page) {
  const ref = useRef(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element?.animate) return

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const reduced = preference.matches
    const animation = element.animate(
      [{ opacity: reduced ? 0.94 : 0.8 }, { opacity: 1 }],
      { duration: reduced ? 80 : 180, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    )
    const cancel = () => animation.cancel()

    preference.addEventListener('change', cancel)
    return () => {
      preference.removeEventListener('change', cancel)
      cancel()
    }
  }, [page])

  return ref
}

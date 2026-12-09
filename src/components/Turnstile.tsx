'use client'

import Script from 'next/script'
import { useEffect, useRef } from 'react'

type TurnstileApi = {
  render: (el: HTMLElement, options: { sitekey: string; theme?: string }) => string
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

type Props = {
  siteKey: string
  /** Change this after each submission: tokens are single-use, so the widget must issue a new one. */
  resetKey?: unknown
}

/**
 * Cloudflare Turnstile widget. Adds a hidden `cf-turnstile-response` input to
 * the surrounding form, which the server action checks with verifyTurnstile.
 */
export default function Turnstile({ siteKey, resetKey }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)

  function render() {
    if (!window.turnstile || !containerRef.current || widgetIdRef.current) return
    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: siteKey,
      theme: 'light',
    })
  }

  useEffect(() => {
    if (widgetIdRef.current) window.turnstile?.reset(widgetIdRef.current)
  }, [resetKey])

  useEffect(
    () => () => {
      if (widgetIdRef.current) window.turnstile?.remove(widgetIdRef.current)
      widgetIdRef.current = null
    },
    [],
  )

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={render}
      />
      <div ref={containerRef} className="min-h-[65px]" />
    </>
  )
}

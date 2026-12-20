import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import { Fragment, useEffect } from 'react'
import { applySettings, loadSettings, THEME_SCRIPT } from '@/shared/lib/settings'
import { SiteHeader } from '@/shared/components/SiteHeader'
import appCss from '../styles.css?url'
import { useLang } from '@/shared/i18n'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'le-chess',
      },
    ],
    links: [
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  useEffect(() => applySettings(loadSettings()), [])
  const lang = useLang()

  return (
    // suppressHydrationWarning: THEME_SCRIPT menambah atribut data-* sebelum React mengambil alih.
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <HeadContent />
      </head>
      <body className="pb-[calc(96px+env(safe-area-inset-bottom))] text-ink dock:pb-[calc(80px+env(safe-area-inset-bottom))] desk:pb-0 desk:ml-[180px]">
        {/* key: teks dibaca saat render, jadi ganti bahasa memasang ulang halaman. */}
        <Fragment key={lang}>
          <SiteHeader />
          {children}
        </Fragment>
        <TanStackDevtools
          config={{
            position: 'middle-right',
            triggerHidden: true, // tombol mengambang menutupi footer ponsel
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}

import Image from 'next/image'
import type { ReactNode } from 'react'

export default function ReviewRankingHero({
  locale,
  title,
  children,
}: {
  locale: string
  title: string
  children?: ReactNode
}) {
  return (
    <section
      className="border-y border-white/10 bg-cover bg-center"
      style={{
        backgroundImage:
          "linear-gradient(100deg,#111211f5 4%,#11121190 67%,#11121122),linear-gradient(0deg,#11121198,transparent),url('/leaderboard-hero.png')",
      }}
    >
      <div className="mx-auto max-w-5xl px-5 py-9 md:px-10 md:py-14">
        <div
          translate="no"
          className="flex items-center gap-3 text-[10px] font-semibold tracking-[.19em] text-stone-300 md:text-xs"
        >
          <Image src="/ultimate-logo-transparent-weiss.png" alt="" width={38} height={38} />
          ULTIMATE HIKING LEAGUE
        </div>
        <h1
          lang={locale}
          className="mt-4 max-w-3xl text-balance text-[clamp(1.35rem,6.6vw,3rem)] leading-tight font-bold tracking-tight text-white [overflow-wrap:break-word]"
        >
          {title}
        </h1>
        {children && <div className="mt-5">{children}</div>}
      </div>
    </section>
  )
}

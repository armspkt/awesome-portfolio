export default function Nav() {
  return (
    <nav aria-label="Portfolio" className="fixed inset-x-0 top-0 z-10">
      <div className="mx-auto flex h-[70px] max-w-[980px] items-center justify-end pr-[max(4vw,env(safe-area-inset-right))] min-[768px]:pr-[max(22px,env(safe-area-inset-right))]">
        <a
          href="/static/supakorn-thongtra.pdf"
          target="_blank"
          rel="noopener"
          aria-label="Open résumé PDF in a new tab"
          className="mr-2.5 rounded-full p-2 text-white hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-white"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-[35px]">
            <path d="M19 12v7H5v-7H3v7c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-7h-2ZM13 12.17l2.59-2.58L17 11l-5 5-5-5 1.41-1.41L11 12.17V3h2v9.17Z" />
          </svg>
        </a>
      </div>
    </nav>
  )
}

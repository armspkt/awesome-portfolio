import Nav from '../components/common/Nav'
import { pageMetadata } from './site'

export const metadata = pageMetadata('/')

export default function Home() {
  return (
    <>
      <Nav />
      <main className="flex min-h-svh flex-col items-center justify-center bg-[linear-gradient(45deg,#2196f3_30%,#21cbf3_90%)] py-16">
        <div className="m-4 rounded-sm bg-white">
          <h1 className="bg-[linear-gradient(90deg,#12c2e9,#c471ed,#f64f59)] bg-clip-text px-2 py-1 text-center text-[2rem] text-transparent">
            Supakorn <span className="font-thin">Thongtra</span>
          </h1>
        </div>
        <p className="whitespace-nowrap text-[2rem] leading-normal text-white min-[768px]:text-5xl min-[768px]:leading-normal">
          <span className="type-message">I'm developer.</span>
        </p>
        <img
          src="/static/armmm-400.webp"
          srcSet="/static/armmm-400.webp 400w, /static/armmm-800.webp 800w"
          sizes="(max-width: 416px) calc(100vw - 16px), 400px"
          width={400}
          height={400}
          alt="Supakorn Thongtra"
          fetchPriority="high"
          className="h-auto w-[400px] max-w-[calc(100vw-16px)]"
        />
      </main>
    </>
  )
}

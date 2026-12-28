import Nav from '../../components/common/Nav'
import { pageMetadata } from '../site'

export const metadata = pageMetadata('/about')

export default function About() {
  return (
    <>
      <Nav />
      <main className="flex h-[200vh] items-center justify-center bg-[linear-gradient(45deg,#fe6b8b_30%,#ff8e53_90%)] text-[5rem] text-white">
        <h1>About</h1>
      </main>
    </>
  )
}

import Nav from '../../components/common/Nav'
import TurnstileDemo from './TurnstileDemo'
import { pageMetadata } from '../site'

export const metadata = pageMetadata('/skill')

export default function Skill() {
  return (
    <>
      <Nav />
      <main className="flex min-h-svh items-center justify-center bg-[linear-gradient(45deg,#ff8e53_30%,#fe6b8b_90%)] py-16 text-white">
        <TurnstileDemo />
      </main>
    </>
  )
}

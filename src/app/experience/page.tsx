
import { pageMetadata } from '../site'

export const metadata = pageMetadata('/experience')

export default function Experience() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-[linear-gradient(45deg,#21cbf3_30%,#2196f3_90%)] text-white">
      <div className="relative w-[250px] after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:bg-[linear-gradient(90deg,#ff1b69,#ff0,#2196f3,#9c27b0,#ff1b69)] focus-within:after:scale-x-100 motion-safe:after:transition-transform">
        <input
          id="name"
          type="text"
          placeholder=" "
          className="peer w-full border-b-2 border-white bg-transparent pt-2.5 pb-1 tracking-widest focus:border-blue-900 focus:outline-none"
        />
        <label
          htmlFor="name"
          className="pointer-events-none absolute top-2.5 left-0 -translate-y-4 text-xs tracking-widest uppercase peer-placeholder-shown:translate-y-0 peer-placeholder-shown:text-base peer-focus:-translate-y-4 peer-focus:text-xs peer-focus:text-blue-900 motion-safe:transition-[translate,color,font-size]"
        >
          Name
        </label>
      </div>
    </main>
  )
}

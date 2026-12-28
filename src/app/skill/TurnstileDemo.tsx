'use client'

import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { useRef } from 'react'

export default function TurnstileDemo() {
  const widget = useRef<TurnstileInstance>(null)

  return (
    <div className="w-full max-w-[300px] space-y-2">
      <Turnstile
        ref={widget}
        siteKey="0x4AAAAAAACZiactAHstXUv2"
        options={{ action: 'login' }}
        className="min-h-[65px]"
      />
      <div className="flex flex-col items-start gap-1 [&>button]:cursor-pointer [&>button]:rounded-sm [&>button]:px-1 [&>button:hover]:bg-black/20">
        <button type="button" onClick={() => alert(widget.current?.getResponse())}>
          Get response
        </button>
        <button type="button" onClick={() => widget.current?.reset()}>
          Reset widget
        </button>
        <button type="button" onClick={() => widget.current?.remove()}>
          Remove widget
        </button>
        <button type="button" onClick={() => widget.current?.render()}>
          Render widget
        </button>
      </div>
    </div>
  )
}

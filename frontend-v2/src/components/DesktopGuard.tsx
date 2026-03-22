import React, { useEffect, useState } from 'react'

interface DesktopGuardProps {
  children: React.ReactNode
}

export default function DesktopGuard({ children }: DesktopGuardProps) {
  const [isDesktop, setIsDesktop] = useState(true)

  useEffect(() => {
    const check = () => setIsDesktop(window.innerWidth >= 1024)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  if (!isDesktop) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-k-bg text-k-text p-8 text-center">
        <div className="text-k-red text-4xl mb-4">⬡</div>
        <h1 className="text-xl font-bold mb-2">Desktop Only</h1>
        <p className="text-k-muted text-sm max-w-xs">
          Kinetic AI is optimized for desktop screens (1024px+). Please open on a larger display.
        </p>
      </div>
    )
  }

  return <>{children}</>
}

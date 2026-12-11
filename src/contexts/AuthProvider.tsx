'use client'

import { SessionProvider } from 'next-auth/react'

interface AuthProviderProps {
  children: React.ReactNode
}

export default function AuthProvider({ children }: AuthProviderProps) {
  return (
    <SessionProvider 
      basePath="/api/auth"
      // 열린 탭마다 이 간격으로 세션을 다시 받는다 — 5분이던 것을 30분으로(서버 전송량, 2026-12-09)
      refetchInterval={30 * 60}
      refetchOnWindowFocus={false}
    >
      {children}
    </SessionProvider>
  )
}
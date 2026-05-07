import { withAuth } from 'next-auth/middleware'
import { NextResponse } from 'next/server'

export default withAuth(
  function middleware(req) {
    const { token } = req.nextauth
    const { pathname } = req.nextUrl

    // Redirect admin to dashboard if not admin
    if (pathname.startsWith('/admin') && token?.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/dashboard', req.url))
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const { pathname } = req.nextUrl
        // These routes require authentication
        const protectedRoutes = ['/dashboard', '/weight', '/goals', '/community', '/profile', '/admin']
        if (protectedRoutes.some((r) => pathname.startsWith(r))) {
          return !!token
        }
        return true
      },
    },
    pages: {
      signIn: '/login',
    },
  }
)

export const config = {
  matcher: ['/dashboard/:path*', '/weight/:path*', '/goals/:path*', '/community/:path*', '/profile/:path*', '/admin/:path*'],
}

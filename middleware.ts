import { clerkClient, clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

export default clerkMiddleware(async (auth, request) => {
  const { pathname } = request.nextUrl;
  const isStudentDashboard = pathname.startsWith('/dashboard/student');
  const isMentorDashboard = pathname.startsWith('/dashboard/mentor');
  const isAdminRoute = pathname.startsWith('/admin');
  const isProtectedRoute =
    isStudentDashboard ||
    isMentorDashboard ||
    isAdminRoute ||
    pathname.startsWith('/book') ||
    pathname.startsWith('/room');

  if (!isProtectedRoute) return;

  const { userId, sessionClaims } = await auth();
  if (!userId) {
    const signInUrl = new URL('/login', request.url);
    signInUrl.searchParams.set('redirect_url', request.url);
    return NextResponse.redirect(signInUrl);
  }

  const role = sessionClaims.metadata?.role;
  if (role !== 'mentor') {
    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    if (!user.firstName?.trim() || !user.lastName?.trim()) {
      return NextResponse.redirect(new URL('/profile/complete', request.url));
    }
  }

  if (isStudentDashboard || isMentorDashboard) {
    if (role !== 'student' && role !== 'mentor') {
      return NextResponse.redirect(new URL('/signup/role', request.url));
    }

    if (isStudentDashboard && role === 'mentor') {
      return NextResponse.redirect(new URL('/dashboard/mentor', request.url));
    }

    if (isMentorDashboard && role === 'student') {
      return NextResponse.redirect(new URL('/dashboard/student', request.url));
    }
  }

  if (isAdminRoute && sessionClaims.metadata?.role !== 'admin') {
    return NextResponse.redirect(new URL('/', request.url));
  }
});

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};

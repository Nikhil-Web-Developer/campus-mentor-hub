import { clerkClient, clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

export default clerkMiddleware(async (auth, request) => {
  const { pathname } = request.nextUrl;
  const isStudentDashboard = pathname.startsWith('/dashboard/student');
  const isMentorDashboard = pathname.startsWith('/dashboard/mentor');
  const isProtectedRoute =
    isStudentDashboard ||
    isMentorDashboard ||
    pathname.startsWith('/book') ||
    pathname.startsWith('/room');

  if (!isProtectedRoute) return;

  const { userId } = auth();
  if (!userId) {
    const signInUrl = new URL('/login', request.url);
    signInUrl.searchParams.set('redirect_url', request.url);
    return NextResponse.redirect(signInUrl);
  }

  if (isStudentDashboard || isMentorDashboard) {
    const client = await clerkClient();
    const user = await client.users.getUser(userId);
    const role = user.publicMetadata.role;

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
});

export const config = {
  matcher: [
    '/dashboard/student/:path*',
    '/dashboard/mentor/:path*',
    '/book/:path*',
    '/room/:path*',
  ],
};

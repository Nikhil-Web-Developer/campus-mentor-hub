import './globals.css';
import '@livekit/components-styles';
import type { Metadata } from 'next';
import { Inter, Sora } from 'next/font/google';
import { ClerkProvider } from '@clerk/nextjs';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const sora = Sora({ subsets: ['latin'], variable: '--font-display' });

export const metadata: Metadata = {
  title: 'Office Hours — 1-on-1 College Mentorship',
  description:
    'Find experienced mentors, book private sessions, collaborate on code and grow your career with 1-on-1 college mentorship.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${sora.variable}`}>
      <body className="font-sans">
        <ClerkProvider
          signInUrl="/login"
          signUpUrl="/signup/role"
          signInFallbackRedirectUrl="/auth/redirect"
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}

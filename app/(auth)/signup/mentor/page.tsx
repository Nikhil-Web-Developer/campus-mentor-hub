import { SignUp } from '@clerk/nextjs';

export default function MentorSignupPage() {
  return (
    <SignUp
      routing="hash"
      signInUrl="/login"
      fallbackRedirectUrl="/signup/complete?role=mentor"
    />
  );
}

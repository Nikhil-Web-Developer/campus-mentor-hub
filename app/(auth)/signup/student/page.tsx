import { SignUp } from '@clerk/nextjs';

export default function StudentSignupPage() {
  return (
    <SignUp
      routing="hash"
      signInUrl="/login"
      fallbackRedirectUrl="/signup/complete?role=student"
    />
  );
}

import { SignUp } from '@clerk/nextjs';

export default function MentorSignupPage() {
  return (
    <SignUp
      routing="hash"
      signInUrl="/login"
      afterSignUpUrl="/signup/complete?role=mentor"
    />
  );
}

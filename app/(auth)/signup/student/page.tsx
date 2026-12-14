import { SignUp } from '@clerk/nextjs';

export default function StudentSignupPage() {
  return (
    <SignUp
      routing="hash"
      signInUrl="/login"
      afterSignUpUrl="/signup/complete?role=student"
    />
  );
}

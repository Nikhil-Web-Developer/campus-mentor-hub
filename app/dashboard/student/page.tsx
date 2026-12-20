import { StudentDashboardContent } from '@/components/student-dashboard-content';
import { getApprovedMentors } from '@/lib/supabase/mentors';

export default async function StudentDashboardPage() {
  const { mentors, error } = await getApprovedMentors();

  return <StudentDashboardContent mentors={mentors} mentorError={error} />;
}

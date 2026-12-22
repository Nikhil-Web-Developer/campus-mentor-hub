import 'server-only';

import type { MentorAvailabilitySlot } from '@/lib/mentor-application-schema';

interface MentorApplicationSummary {
  fullName: string;
  company: string;
  role: string;
  skills: string[];
  bio: string;
  yearsExperience: number;
  availability: MentorAvailabilitySlot[];
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function formatAvailability(slots: MentorAvailabilitySlot[]): string {
  if (slots.length === 0) return 'Not provided';
  return slots
    .map(({ day_of_week, slot_time }) => `${DAYS[day_of_week]} ${slot_time}`)
    .join(', ');
}

export async function sendMentorApplicationAdminNotification(
  application: MentorApplicationSummary
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const adminEmail = process.env.ADMIN_EMAIL;
  const fromEmail = process.env.RESEND_FROM_EMAIL;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  const missing = [
    !apiKey && 'RESEND_API_KEY',
    !adminEmail && 'ADMIN_EMAIL',
    !fromEmail && 'RESEND_FROM_EMAIL',
    !appUrl && 'NEXT_PUBLIC_APP_URL',
  ].filter((value): value is string => Boolean(value));

  if (missing.length > 0) {
    console.warn(
      `Mentor application was saved, but its admin email was skipped. Configure: ${missing.join(', ')}.`
    );
    return;
  }
  if (!apiKey || !adminEmail || !fromEmail || !appUrl) return;

  let reviewUrl: string;
  try {
    const baseUrl = new URL(appUrl);
    if (baseUrl.protocol !== 'https:' && baseUrl.protocol !== 'http:') {
      throw new Error('Unsupported app URL protocol.');
    }
    reviewUrl = `${baseUrl.toString().replace(/\/+$/, '')}/admin`;
  } catch {
    console.warn(
      'Mentor application was saved, but its admin email was skipped because NEXT_PUBLIC_APP_URL is invalid.'
    );
    return;
  }

  const text = [
    'A mentor application has been submitted.',
    '',
    `Name: ${application.fullName}`,
    `Company: ${application.company}`,
    `Role: ${application.role}`,
    `Skills: ${application.skills.join(', ')}`,
    `Experience: ${application.yearsExperience} years`,
    `Availability: ${formatAvailability(application.availability)}`,
    '',
    'Bio:',
    application.bio,
    '',
    `Review application: ${reviewUrl}`,
  ].join('\n');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [adminEmail],
        subject: `New mentor application: ${application.fullName}`,
        text,
      }),
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      console.error(
        'Mentor application was saved, but Resend could not deliver the admin notification.',
        { status: response.status }
      );
    }
  } catch {
    console.error(
      'Mentor application was saved, but the Resend admin notification request failed.'
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

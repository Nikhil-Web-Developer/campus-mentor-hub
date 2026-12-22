import { z } from 'zod';

const linkedinUrl = z
  .string()
  .trim()
  .url('Enter a valid LinkedIn URL.')
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' &&
        (url.hostname === 'linkedin.com' || url.hostname.endsWith('.linkedin.com'));
    } catch {
      return false;
    }
  }, 'Use an https://linkedin.com URL.');

const optionalHttpsUrl = z.union([
  z.literal(''),
  z.string().trim().url('Enter a valid URL.').refine((value) => {
    try {
      return new URL(value).protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL must use https.'),
]);

const optionalEmail = z.union([
  z.literal(''),
  z.string().trim().email('Enter a valid work email address.'),
]);

const requiredText = (label: string, max: number) =>
  z.string().trim().min(1, `${label} is required.`).max(max, `${label} is too long.`);

const textDraft = (max: number) => z.string().trim().max(max, `Must be ${max} characters or fewer.`);
const optionalPositiveNumber = z.union([
  z.literal(''),
  z.coerce.number().int('Must be a whole number.').min(0, 'Must be zero or greater.').max(80, 'Must be 80 or less.'),
]);

const skillsSchema = z.array(z.string().trim().min(1)).max(30);
const languageSchema = z.array(z.string().trim().min(1)).max(20);
const availabilitySlotSchema = z.object({
  day_of_week: z.number().int().min(0).max(6),
  slot_time: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, 'Choose a valid time.'),
});

function validateAvailabilitySlots(
  slots: Array<{ day_of_week: number; slot_time: string }>,
  context: z.RefinementCtx
) {
  const seen = new Set<string>();
  slots.forEach((slot, index) => {
    const key = `${slot.day_of_week}:${slot.slot_time}`;
    if (seen.has(key)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index],
        message: 'Availability slots cannot be duplicated.',
      });
    }
    seen.add(key);
  });
}

const availabilitySchema = z
  .array(availabilitySlotSchema)
  .max(56)
  .superRefine(validateAvailabilitySlots);
const requiredAvailabilitySchema = z
  .array(availabilitySlotSchema)
  .min(1, 'Select at least one weekly availability slot.')
  .max(56)
  .superRefine(validateAvailabilitySlots);

export const mentorApplicationDraftSchema = z.object({
  full_name: textDraft(160),
  headline: textDraft(160),
  bio: textDraft(5000),
  company: textDraft(160),
  job_title: textDraft(160),
  skills: skillsSchema,
  hourly_rate: z.union([
    z.literal(''),
    z.coerce.number().min(1, 'Hourly rate must be at least 1.').max(10000, 'Hourly rate is too high.'),
  ]),
  timezone: textDraft(100),
  languages: languageSchema,
  linkedin_url: z.union([z.literal(''), linkedinUrl]),
  github_url: optionalHttpsUrl,
  portfolio_url: optionalHttpsUrl,
  years_experience: optionalPositiveNumber,
  education: textDraft(2000),
  work_email: optionalEmail,
  why_mentor: textDraft(5000),
  availability: availabilitySchema,
});

export const mentorApplicationSubmitSchema = z.object({
  full_name: requiredText('Name', 160),
  headline: requiredText('Headline', 160),
  bio: z.string().trim().min(80, 'Bio must be at least 80 characters.').max(5000, 'Bio is too long.'),
  company: requiredText('Company', 160),
  job_title: requiredText('Job title', 160),
  skills: skillsSchema.min(1, 'Add at least one skill.'),
  hourly_rate: z.coerce.number().min(1, 'Hourly rate must be at least 1.').max(10000, 'Hourly rate is too high.'),
  timezone: requiredText('Time zone', 100),
  languages: languageSchema.min(1, 'Add at least one language.'),
  linkedin_url: linkedinUrl,
  github_url: optionalHttpsUrl,
  portfolio_url: optionalHttpsUrl,
  years_experience: z.preprocess(
    (value) => value === '' ? undefined : value,
    z.coerce.number().int('Enter a whole number of years.').min(0).max(80)
  ),
  education: requiredText('Education', 2000),
  work_email: z.string().trim().email('Enter a valid work email address.'),
  why_mentor: requiredText('Why you want to mentor', 5000),
  availability: requiredAvailabilitySchema,
});

export interface MentorAvailabilitySlot {
  day_of_week: number;
  slot_time: string;
}

export interface MentorApplicationFormValues {
  full_name: string;
  headline: string;
  bio: string;
  company: string;
  job_title: string;
  skills: string[];
  hourly_rate: string;
  timezone: string;
  languages: string[];
  linkedin_url: string;
  github_url: string;
  portfolio_url: string;
  years_experience: string;
  education: string;
  work_email: string;
  why_mentor: string;
  availability: MentorAvailabilitySlot[];
}

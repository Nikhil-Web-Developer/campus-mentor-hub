import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const IMAGE_TYPES = new Map([
  ['image/jpeg', { extension: 'jpg', signature: (bytes: Uint8Array) =>
    bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff }],
  ['image/png', { extension: 'png', signature: (bytes: Uint8Array) =>
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a }],
  ['image/webp', { extension: 'webp', signature: (bytes: Uint8Array) =>
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP' }],
]);

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const { userId, sessionClaims } = await auth();
  if (!userId) return errorResponse('Sign in to upload a profile photo.', 401);
  if (sessionClaims?.metadata?.role !== 'mentor') {
    return errorResponse('Only mentors can upload a mentor profile photo.', 403);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse('Choose a JPG, PNG, or WebP image to upload.', 400);
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return errorResponse('Choose an image file to upload.', 400);
  }
  if (file.size === 0) return errorResponse('The selected image is empty.', 400);
  if (file.size > MAX_AVATAR_SIZE) {
    return errorResponse('The image must be 5 MB or smaller.', 413);
  }

  const imageType = IMAGE_TYPES.get(file.type);
  if (!imageType) {
    return errorResponse('Only JPG, PNG, and WebP images are supported.', 415);
  }

  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!imageType.signature(signature)) {
    return errorResponse('The file contents do not match a supported image format.', 415);
  }

  const supabase = createSupabaseServerClient();
  const objectName = `${userId}/avatar.${imageType.extension}`;
  const { error: uploadError } = await supabase.storage
    .from('mentor-avatars')
    .upload(objectName, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: true,
    });

  if (uploadError) {
    console.error('Could not upload mentor avatar to Supabase Storage:', uploadError.message);
    return errorResponse(`Could not upload your photo: ${uploadError.message}`, 500);
  }

  const { data } = supabase.storage.from('mentor-avatars').getPublicUrl(objectName);
  const avatarUrl = `${data.publicUrl}?v=${Date.now()}`;
  const { data: updatedProfiles, error: profileError } = await supabase
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('user_id', userId)
    .select('user_id');

  if (profileError) {
    console.error('Could not save mentor avatar URL to the profile:', profileError.message);
    return errorResponse(`Photo uploaded, but the profile URL could not be saved: ${profileError.message}`, 500);
  }
  if (!updatedProfiles || updatedProfiles.length === 0) {
    return errorResponse('Photo uploaded, but the mentor profile could not be found.', 404);
  }

  return NextResponse.json({ avatarUrl });
}

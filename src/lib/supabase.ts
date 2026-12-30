import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() || '';
const supabasePublicKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  '';

export const isSupabaseConfigured =
  /^https?:\/\//i.test(supabaseUrl) && supabasePublicKey.length > 20;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublicKey, {
      auth: {
        storage: Platform.OS === 'web' && typeof window === 'undefined' ? undefined : AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: Platform.OS === 'web',
      },
    })
  : null;

// Keep tokens fresh while the app is foregrounded on native platforms
if (supabase && Platform.OS !== 'web') {
  const client = supabase;
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      void client.auth.startAutoRefresh();
    } else {
      void client.auth.stopAutoRefresh();
    }
  });
}

/**
 * Uploads a local image URI (from expo-image-picker) to Supabase Storage.
 * Returns the public URL (for member-photos) or storage path (for member-ids).
 */
export async function uploadMemberAsset(
  bucket: 'member-photos' | 'member-ids',
  fileName: string,
  localUri: string
): Promise<string | null> {
  if (!supabase || !localUri) return localUri || null;
  if (localUri.startsWith('http')) return localUri;

  try {
    const response = await fetch(localUri);
    const arrayBuffer = await response.arrayBuffer();
    const { error } = await supabase.storage.from(bucket).upload(fileName, arrayBuffer, {
      contentType: 'image/jpeg',
      upsert: true,
    });
    if (error) {
      console.warn(`Storage upload failed (${bucket}):`, error.message);
      return localUri;
    }
    if (bucket === 'member-photos') {
      const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
      return data.publicUrl;
    }
    return fileName;
  } catch (err) {
    console.warn('Asset upload error:', err);
    return localUri;
  }
}

/**
 * Resolves a member ID proof path stored in the private `member-ids` bucket
 * into a temporary signed URL valid for 1 hour. Local URIs are returned as-is.
 */
export async function getMemberIdSignedUrl(
  pathOrUri: string | null | undefined,
  expiresInSeconds = 3600
): Promise<string | null> {
  if (!pathOrUri) return null;
  if (/^(https?|file|content|data|blob):/i.test(pathOrUri)) {
    return pathOrUri;
  }
  if (!supabase) return null;
  const { data, error } = await supabase.storage
    .from('member-ids')
    .createSignedUrl(pathOrUri, expiresInSeconds);
  if (error || !data?.signedUrl) {
    console.warn('Failed to create signed URL for member ID:', error?.message);
    return null;
  }
  return data.signedUrl;
}

import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { newId } from '@/lib/db/ids';

export type PhotoResult = { uri: string } | { error: 'permission' | 'failed' } | null;

const avatarsDir = () => new Directory(Paths.document, 'avatars');

/**
 * Lets the user pick or take a profile photo. It is cropped square, resized to 256 px JPEG and
 * copied into the app's documents folder (the picker's cache copy can be cleared by the OS).
 * Returns null when the user cancels.
 */
export async function pickProfilePhoto(source: 'library' | 'camera'): Promise<PhotoResult> {
  try {
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return { error: 'permission' };
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 };
    const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets?.[0]) return null;

    const rendered = await ImageManipulator.manipulate(result.assets[0].uri).resize({ width: 256, height: 256 }).renderAsync();
    const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });

    const dir = avatarsDir();
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    const dest = new File(dir, `${newId()}.jpg`);
    await new File(saved.uri).move(dest);
    return { uri: dest.uri };
  } catch {
    return { error: 'failed' };
  }
}

/** Removes an old profile photo file (when the user switches photo or back to a built-in avatar). */
export function deleteProfilePhoto(uri: string | null | undefined) {
  if (!uri) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {}
}

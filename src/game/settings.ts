import { BloodSetting, CameraViewMode, VisualSettings } from './types';

const VISUAL_SETTINGS_KEY = 'stick_strike_visual_settings';
const FPS_DEFAULT_MIGRATED_KEY = 'stick_strike_fps_default_v1';

export const DEFAULT_VISUAL_SETTINGS: VisualSettings = {
  blood: 'normal',
  ragdolls: true,
  cameraView: 'first_person',
};

const VALID_BLOOD: ReadonlySet<BloodSetting> = new Set([
  'off',
  'low',
  'normal',
  'high',
]);

const VALID_CAMERA: ReadonlySet<CameraViewMode> = new Set([
  'first_person',
  'tactical',
  'action',
]);

export function loadVisualSettings(): VisualSettings {
  try {
    const raw = localStorage.getItem(VISUAL_SETTINGS_KEY);
    if (!raw) {
      localStorage.setItem(FPS_DEFAULT_MIGRATED_KEY, '1');
      return { ...DEFAULT_VISUAL_SETTINGS };
    }
    const parsed = JSON.parse(raw) as Partial<VisualSettings>;
    const blood: BloodSetting =
      parsed.blood && VALID_BLOOD.has(parsed.blood)
        ? parsed.blood
        : DEFAULT_VISUAL_SETTINGS.blood;
    const ragdolls =
      typeof parsed.ragdolls === 'boolean'
        ? parsed.ragdolls
        : DEFAULT_VISUAL_SETTINGS.ragdolls;

    const alreadyMigrated = localStorage.getItem(FPS_DEFAULT_MIGRATED_KEY) === '1';
    let cameraView: CameraViewMode =
      parsed.cameraView && VALID_CAMERA.has(parsed.cameraView)
        ? parsed.cameraView
        : DEFAULT_VISUAL_SETTINGS.cameraView ?? 'first_person';

    if (!alreadyMigrated) {
      localStorage.setItem(FPS_DEFAULT_MIGRATED_KEY, '1');
      cameraView = 'first_person';
      saveVisualSettings({ blood, ragdolls, cameraView });
    }
    return { blood, ragdolls, cameraView };
  } catch {
    return { ...DEFAULT_VISUAL_SETTINGS };
  }
}

export function saveVisualSettings(settings: VisualSettings): void {
  try {
    localStorage.setItem(VISUAL_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

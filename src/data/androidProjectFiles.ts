import { ANDROID_BUILD_FILES } from './androidBuildFiles';
import { ANDROID_CORE_KOTLIN_FILES } from './androidCoreKotlinFiles';
import { ANDROID_UI_KOTLIN_FILES } from './androidUiKotlinFiles';
import { AndroidFileCategory, AndroidProjectFile } from '../types/leavingCheck';

export const ANDROID_PROJECT_FILES: AndroidProjectFile[] = [
  ...ANDROID_BUILD_FILES,
  ...ANDROID_CORE_KOTLIN_FILES,
  ...ANDROID_UI_KOTLIN_FILES,
];

export const ANDROID_FILE_CATEGORIES: AndroidFileCategory[] = [
  'APK-CI-Pipeline',
  'Homescreen-Widget',
  'Gradle & Build',
  'Manifest & Ressourcen',
  'Daten & Persistenz',
  'NFC & WLAN',
  'ViewModel & UI',
];

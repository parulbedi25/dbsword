import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dbsword.app',
  appName: 'DB Sword',
  webDir: '.',
  server: { androidScheme: 'https' },
  plugins: {
    SplashScreen: { launchShowDuration: 800, backgroundColor: '#0f172a' },
  },
};

export default config;

import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.billscanner.pricetracker',
  appName: 'Bill Scanner and Price Tracker',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;

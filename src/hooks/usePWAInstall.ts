git clone https://github.com/isbuldinkirill253-ai/Strikezone-v2
cd Strikezone-v2
npm install --legacy-peer-deps
npm install --legacy-peer-deps @capacitor/core @capacitor/cli @capacitor/android
npm run build
npx cap init "Strike Ops" "com.strikeops.defusal" --web-dir=dist
npx cap add android
npx cap sync android
npx cap open android

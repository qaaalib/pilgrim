# Pilgrim Tracker - Deployment Guide

## Current Setup

### Preview URLs (Development)
- **Web Admin**: https://hajj-tracker-3.preview.emergentagent.com
- **API**: https://hajj-tracker-3.preview.emergentagent.com/api
- **Mobile**: Scan QR code in Expo Go app

### Demo Credentials
- **Admin**: admin@pilgrim.com / admin123
- **Scanner**: scanner@pilgrim.com / scanner123

---

## Cloud OCR for MRZ Scanning ✅

The app uses **OCR.space Cloud API** for passport MRZ scanning - no local installation required!

### How it works:
1. User takes photo of passport MRZ zone
2. Image is sent to OCR.space cloud API
3. Text is extracted and parsed
4. Pilgrim data is auto-filled

### OCR.space Features:
- ✅ **Free tier**: 25,000 requests/month
- ✅ **No installation**: Pure API-based
- ✅ **Works everywhere**: Cloud deployment compatible
- ✅ **Fast**: 1-3 seconds per image
- ✅ **Accurate**: OCR Engine 2 optimized for typed text

### To upgrade for higher volume:
1. Get API key from https://ocr.space/ocrapi
2. Set `OCR_SPACE_API_KEY` in backend/.env
3. Free tier: 25k/month, Pro: 1M+/month

---

## Deployment Strategy

### Phase 1: Deploy Backend + Web Admin (Emergent)
1. Click **Deploy** button in Emergent
2. Your domain will be configured automatically
3. Backend API and Web Admin will be accessible on your domain

### Phase 2: Mobile Testing (Expo Go)
- Continue testing on Expo Go
- Mobile app automatically connects to deployed backend
- Test all features: scanning, offline sync, batch mode

### Phase 3: App Store Release (When Ready)
- Build with EAS (Expo Application Services)
- Submit to Apple App Store and Google Play

---

## Environment Configuration

### Backend Environment Variables
```env
MONGO_URL=mongodb://localhost:27017        # Auto-configured by Emergent
DB_NAME=pilgrim_tracker                     # Database name
JWT_SECRET=your-secret-key                  # Change in production!
CORS_ORIGINS=*                              # Allowed origins
OCR_SPACE_API_KEY=helloworld               # Free key, upgrade for production
```

### For Mobile App (Expo Go)
Update `EXPO_PUBLIC_BACKEND_URL` in frontend/.env to point to your deployed domain:
```
EXPO_PUBLIC_BACKEND_URL=https://your-domain.com
```

---

## After Deployment Checklist

### Backend
- [ ] Verify API health: `https://your-domain.com/api/`
- [ ] Test authentication: Login as admin
- [ ] Verify database connection: Check dashboard stats
- [ ] Test MRZ OCR: Upload passport image

### Web Admin
- [ ] Login works
- [ ] Dashboard shows correct stats
- [ ] Can create/edit pilgrims
- [ ] MRZ passport scanning works
- [ ] Can export scan events to CSV

### Mobile App (Expo Go)
- [ ] Update backend URL in .env
- [ ] Rebuild app (`expo start --clear`)
- [ ] Test QR scanning with vibration/beep
- [ ] Test offline mode
- [ ] Verify sync when back online

---

## Future: EAS Build (When Ready for App Stores)

### Prerequisites
- Expo account (free): https://expo.dev
- Apple Developer account ($99/year) for iOS
- Google Play Developer account ($25 one-time) for Android

### Build Commands
```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Configure builds
eas build:configure

# Build for testing (internal distribution)
eas build --profile preview --platform all

# Build for app stores
eas build --profile production --platform all

# Submit to stores
eas submit --platform ios
eas submit --platform android
```

---

## App Store Requirements

### iOS App Store
- App icons (1024x1024)
- Screenshots for various devices
- Privacy policy URL
- App description

### Google Play Store
- Feature graphic (1024x500)
- Screenshots for phone/tablet
- Privacy policy URL
- App description
- Content rating questionnaire

---

## Support

For deployment issues, contact Emergent support or check documentation.

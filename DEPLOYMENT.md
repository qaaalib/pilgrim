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

### For Deployed Backend
The backend will use these environment variables (auto-configured by Emergent):
- `MONGO_URL` - MongoDB connection string
- `JWT_SECRET` - Auto-generated secure key
- `DB_NAME` - Database name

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

### Web Admin
- [ ] Login works
- [ ] Dashboard shows correct stats
- [ ] Can create/edit pilgrims
- [ ] Can export scan events to CSV

### Mobile App (Expo Go)
- [ ] Update backend URL in .env
- [ ] Rebuild app (`expo start --clear`)
- [ ] Test QR scanning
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

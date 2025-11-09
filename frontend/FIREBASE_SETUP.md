# Firebase Setup Guide

This project uses Firebase Authentication and Firestore for user management and data persistence.

## Setup Steps

1. **Create a Firebase Project**
   - Go to [Firebase Console](https://console.firebase.google.com/)
   - Click "Add project" and follow the setup wizard
   - Enable Google Analytics (optional)

2. **Enable Authentication**
   - In Firebase Console, go to **Authentication** > **Sign-in method**
   - Enable **Email/Password** provider
   - Click "Save"

3. **Create Firestore Database**
   - Go to **Firestore Database** in Firebase Console
   - Click "Create database"
   - Start in **test mode** (for development) or **production mode** (for production)
   - Choose a location for your database

4. **Get Your Firebase Config**
   - Go to **Project Settings** (gear icon) > **General**
   - Scroll down to "Your apps" section
   - Click the web icon (`</>`) to add a web app
   - Register your app and copy the config values

5. **Set Up Environment Variables**
   - Copy `.env.example` to `.env` in the `frontend` directory
   - Replace the placeholder values with your actual Firebase config:
     ```env
     VITE_FIREBASE_API_KEY=your-actual-api-key
     VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
     VITE_FIREBASE_PROJECT_ID=your-project-id
     VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
     VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
     VITE_FIREBASE_APP_ID=your-app-id
     ```

6. **Set Up Firestore Security Rules (Important!)**
   - Go to **Firestore Database** > **Rules**
   - For development, you can use:
     ```javascript
     rules_version = '2';
     service cloud.firestore {
       match /databases/{database}/documents {
         match /users/{userId} {
           allow read, write: if request.auth != null && request.auth.uid == userId;
         }
       }
     }
     ```
   - For production, implement more restrictive rules based on your needs

7. **Test the Setup**
   - Run `npm run dev` in the frontend directory
   - Try signing up a new user
   - Check Firebase Console to verify the user was created
   - Check Firestore to see if user preferences were saved

## Firestore Data Structure

The app creates a `users` collection with documents structured like this:

```typescript
{
  userType: "student" | "employee" | "teacher" | "other",
  hasDisability: boolean,
  disabilities: string[],
  onboardingComplete: boolean,
  email: string,
  displayName: string,
  createdAt: string (ISO date)
}
```

## Troubleshooting

- **"Firebase: Error (auth/configuration-not-found)"**: Make sure your `.env` file exists and has all required variables
- **"Permission denied"**: Check your Firestore security rules
- **"Email already in use"**: The email is already registered. Try logging in instead
- **"Invalid email"**: Make sure the email format is correct


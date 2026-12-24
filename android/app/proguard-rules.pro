# The sign-in library finds its Play Services half by name.
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** { *; }

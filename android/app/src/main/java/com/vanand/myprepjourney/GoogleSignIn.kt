package com.vanand.myprepjourney

import android.app.Activity
import android.util.Log
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.FirebaseException
import com.google.firebase.FirebaseNetworkException
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import kotlinx.coroutines.tasks.await

/** Exactly one is set. [code] is one of the website's sign-in error codes. */
data class SignInResult(val idToken: String? = null, val code: String? = null)

/** Shows Android's account picker, then signs in the widgets. The page signs in with the same token. */
suspend fun signInWithGoogle(activity: Activity): SignInResult = try {
    val option = GetSignInWithGoogleOption.Builder(activity.getString(R.string.default_web_client_id)).build()
    val request = GetCredentialRequest.Builder().addCredentialOption(option).build()
    val credential = CredentialManager.create(activity).getCredential(activity, request).credential
    val idToken = GoogleIdTokenCredential.createFrom(credential.data).idToken
    FirebaseAuth.getInstance().signInWithCredential(GoogleAuthProvider.getCredential(idToken, null)).await()
    SignInResult(idToken = idToken)
} catch (e: GetCredentialCancellationException) {
    SignInResult(code = "auth/user-cancelled")
} catch (e: GetCredentialException) {
    // Usually the app's signing key is missing in the Firebase project settings.
    Log.w("SignIn", "The account picker failed: ${e.type}", e)
    SignInResult(code = "auth/internal-error")
} catch (e: FirebaseNetworkException) {
    SignInResult(code = "auth/network-request-failed")
} catch (e: FirebaseException) {
    Log.w("SignIn", "Firebase refused the sign-in", e)
    SignInResult(code = "auth/internal-error")
}

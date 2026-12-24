package com.vanand.myprepjourney

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.net.toUri
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.updatePadding
import androidx.lifecycle.lifecycleScope
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.time.Duration

/** Shows the website, so every feature is the same here. */
class MainActivity : ComponentActivity() {
    private lateinit var root: View
    private lateinit var web: WebView
    private lateinit var problem: View
    private var failed = false

    /** Closes a full-screen part of the page. Off when there is none, so back leaves the app. */
    private val back = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() = web.goBack()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        root = findViewById(R.id.root)
        web = findViewById(R.id.web)
        problem = findViewById(R.id.problem)

        // Keeps the page clear of the status bar, the navigation bar and the keyboard.
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val space = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime(),
            )
            view.updatePadding(space.left, space.top, space.right, space.bottom)
            WindowInsetsCompat.CONSUMED
        }
        val night = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        showTheme(dark = night == Configuration.UI_MODE_NIGHT_YES)

        findViewById<View>(R.id.retry).setOnClickListener {
            failed = false
            web.reload()
        }
        RefreshWorker.refreshRegularly(this)
        onBackPressedDispatcher.addCallback(this, back)

        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            showProblem(R.string.old_webview)
            return
        }
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.webViewClient = Client()
        // Only this address can reach the app, and only its own pages, not frames in them.
        WebViewCompat.addWebMessageListener(web, "AndroidApp", setOf(BuildConfig.SITE)) { _, message, _, mainFrame, reply ->
            if (mainFrame) message.data?.let { onMessage(JSONObject(it), reply) }
        }
        web.loadUrl(BuildConfig.SITE)
    }

    private fun onMessage(message: JSONObject, reply: JavaScriptReplyProxy) {
        when (message.optString("type")) {
            "signIn" -> lifecycleScope.launch {
                val result = signInWithGoogle(this@MainActivity)
                reply.postMessage(JSONObject().put("idToken", result.idToken).put("code", result.code).toString())
                if (result.idToken != null) RefreshWorker.refreshNow(this@MainActivity)
            }
            "signedOut" -> {
                FirebaseAuth.getInstance().signOut()
                RefreshWorker.refreshNow(this)
            }
            "theme" -> showTheme(message.optBoolean("dark"))
        }
    }

    /** The page has its own light and dark switch, so this follows the page, not the phone. */
    private fun showTheme(dark: Boolean) {
        root.setBackgroundColor(if (dark) 0xFF0F1513.toInt() else 0xFFF3F6F4.toInt())
        WindowCompat.getInsetsController(window, root).run {
            isAppearanceLightStatusBars = !dark
            isAppearanceLightNavigationBars = !dark
        }
    }

    private fun showProblem(text: Int) {
        findViewById<TextView>(R.id.problem_text).setText(text)
        problem.visibility = View.VISIBLE
    }

    override fun onStop() {
        super.onStop()
        RefreshWorker.refreshNow(this, wait = Duration.ofSeconds(2))
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    private inner class Client : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (request.url.host == BuildConfig.SITE.toUri().host) return false
            openOutside(request.url)
            return true
        }

        private fun openOutside(url: Uri) {
            try {
                startActivity(Intent(Intent.ACTION_VIEW, url))
            } catch (_: ActivityNotFoundException) {
                // Nothing on this phone opens such a link.
            }
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (!request.isForMainFrame) return
            failed = true
            showProblem(R.string.no_connection)
        }

        override fun doUpdateVisitedHistory(view: WebView, url: String, isReload: Boolean) {
            back.isEnabled = view.canGoBack()
        }

        override fun onPageFinished(view: WebView, url: String) {
            if (!failed) problem.visibility = View.GONE
        }

        /** Android closed the page to free memory. Everything in it is saved, so start again. */
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            recreate()
            return true
        }
    }
}

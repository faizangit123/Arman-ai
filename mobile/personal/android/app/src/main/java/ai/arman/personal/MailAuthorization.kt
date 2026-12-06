package ai.arman.personal

import android.accounts.Account
import android.accounts.AccountManager
import android.app.Activity
import android.content.Intent
import android.net.Uri
import com.facebook.react.bridge.*
import com.google.android.gms.auth.api.identity.AuthorizationRequest as GoogleRequest
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.Scope
import net.openid.appauth.*

/** Only provider-owned activities collect credentials. Neither client uses a secret. */
class MailAuthorization(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
    override fun getName() = "ArmanMail"
    override fun getConstants(): Map<String,Any> = mapOf("outlookConfigured" to BuildConfig.OUTLOOK_MOBILE_CLIENT_ID.isNotEmpty())
    private val googleScopes = listOf("gmail.readonly", "gmail.send").map { Scope("https://www.googleapis.com/auth/" + it) }
    private val config = AuthorizationServiceConfiguration(
        Uri.parse("https://login.microsoftonline.com/common/oauth2/v2.0/authorize"),
        Uri.parse("https://login.microsoftonline.com/common/oauth2/v2.0/token"))
    private val redirect = Uri.parse("ai.arman.personal.mail:/oauth2redirect")
    private val service by lazy { AuthorizationService(ctx) }
    private var pending: Promise? = null
    private var request: AuthorizationRequest? = null
    private val listener = object : BaseActivityEventListener() {
        override fun onActivityResult(activity: Activity, code: Int, result: Int, data: Intent?) {
            if (code !in 8310..8312 || pending == null) return
            if (result != Activity.RESULT_OK || data == null) { fail("Mailbox connection cancelled."); return }
            try {
                when (code) {
                    8310 -> google(activity, requireNotNull(data.getStringExtra(AccountManager.KEY_ACCOUNT_NAME)))
                    8311 -> googleToken(Identity.getAuthorizationClient(activity).getAuthorizationResultFromIntent(data).accessToken)
                    8312 -> {
                        val response = requireNotNull(AuthorizationResponse.fromIntent(data))
                        require(request != null && response.state == request?.state && response.authorizationCode != null)
                        service.performTokenRequest(response.createTokenExchangeRequest()) { token, _ ->
                            if (token?.accessToken == null || token.refreshToken == null) fail("Microsoft did not grant offline mailbox access.")
                            else complete(grant(token))
                        }
                    }
                }
            } catch (_: Exception) { fail("Could not verify the mailbox authorization. Try connecting again.") }
        }
    }
    init { ctx.addActivityEventListener(listener) }
    private fun complete(value: Any) { val p=pending; pending=null; request=null; p?.resolve(value) }
    private fun fail(reason: String) { val p=pending; pending=null; request=null; p?.reject("MAIL_AUTH",reason) }
    private fun grant(token: TokenResponse) = Arguments.createMap().apply {
        putString("access",token.accessToken); putString("refresh",token.refreshToken)
        putDouble("expires",(token.accessTokenExpirationTime ?: 0L).toDouble())
    }
    private fun googleToken(token: String?) {
        if (token.isNullOrEmpty()) fail("Google did not grant mailbox access.")
        else complete(Arguments.createMap().apply { putString("access",token) })
    }
    private fun google(activity: Activity?, address: String, interactive:Boolean=true) {
        val req=GoogleRequest.builder().setAccount(Account(address,"com.google")).setRequestedScopes(googleScopes).build()
        Identity.getAuthorizationClient(activity ?: ctx).authorize(req).addOnSuccessListener { response ->
            try {
                if(response.hasResolution() && !interactive){fail("Reconnect this Gmail account in Connections.");return@addOnSuccessListener}
                if (response.hasResolution()) requireNotNull(activity).startIntentSenderForResult(
                    requireNotNull(response.pendingIntent).intentSender,8311,null,0,0,0)
                else googleToken(response.accessToken)
            } catch (_: Exception) { fail("Could not open Google consent.") }
        }.addOnFailureListener { fail("Google authorization failed. Check Play services and the app’s registered Android OAuth client.") }
    }
    @ReactMethod fun authorize(provider: String, address: String, interactive:Boolean, p: Promise) {
        UiThreadUtil.runOnUiThread {
            val activity=ctx.currentActivity
            val silentGoogle=provider=="google" && address.isNotEmpty() && !interactive
            if ((!silentGoogle && activity==null) || pending!=null) { p.reject("MAIL_BUSY","Finish the current mailbox sign-in and try again."); return@runOnUiThread }
            pending=p
            try {
                when (provider) {
                    "google" -> if (address.isNotEmpty()) google(activity,address,interactive) else requireNotNull(activity).startActivityForResult(
                        AccountManager.newChooseAccountIntent(null,null,arrayOf("com.google"),null,null,null,null),8310)
                    "outlook" -> {
                        val client=BuildConfig.OUTLOOK_MOBILE_CLIENT_ID
                        require(client.isNotEmpty())
                        val auth=AuthorizationRequest.Builder(config,client,ResponseTypeValues.CODE,redirect)
                            .setScope("offline_access User.Read Mail.ReadWrite Mail.Send").setPrompt("select_account").build()
                        request=auth
                        requireNotNull(activity).startActivityForResult(service.getAuthorizationRequestIntent(auth),8312)
                    }
                    else -> fail("Unknown mail provider.")
                }
            } catch (_: Exception) { fail("Mail sign-in is unavailable. Check the registered provider and browser.") }
        }
    }
    @ReactMethod fun refreshOutlook(refresh: String,p: Promise) {
        try {
            require(refresh.isNotEmpty() && BuildConfig.OUTLOOK_MOBILE_CLIENT_ID.isNotEmpty())
            val req=TokenRequest.Builder(config,BuildConfig.OUTLOOK_MOBILE_CLIENT_ID)
                .setGrantType(GrantTypeValues.REFRESH_TOKEN).setRefreshToken(refresh).build()
            service.performTokenRequest(req) { token, _ ->
                if (token?.accessToken == null) p.reject("MAIL_AUTH","Reconnect this Outlook account in Connections.")
                else p.resolve(grant(token))
            }
        } catch (_: Exception) { p.reject("MAIL_AUTH","Reconnect this Outlook account in Connections.") }
    }
    override fun invalidate() {
        ctx.removeActivityEventListener(listener)
        if(pending!=null)fail("The mailbox sign-in was interrupted.")
        service.dispose()
        super.invalidate()
    }
}

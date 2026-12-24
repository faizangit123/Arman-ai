package ai.arman.personal

import android.os.Build
import android.os.Bundle
import android.content.Intent

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

import expo.modules.ReactActivityDelegateWrapper

class MainActivity : ReactActivity() {
  private var compact = false
  private fun aim(e:android.view.MotionEvent) {
    val root=window.decorView
    if(root.width==0 || root.height==0)return
    when(e.actionMasked){
      android.view.MotionEvent.ACTION_DOWN,android.view.MotionEvent.ACTION_MOVE,android.view.MotionEvent.ACTION_HOVER_MOVE ->
        TouchGaze.aim(e.x/root.width*2-1,e.y/root.height*2-1)
      android.view.MotionEvent.ACTION_CANCEL,android.view.MotionEvent.ACTION_UP,android.view.MotionEvent.ACTION_HOVER_EXIT -> TouchGaze.release()
    }
  }
  override fun dispatchTouchEvent(event:android.view.MotionEvent):Boolean{
    aim(event)
    return super.dispatchTouchEvent(event)
  }
  override fun dispatchGenericMotionEvent(event:android.view.MotionEvent):Boolean{
    if(event.isFromSource(android.view.InputDevice.SOURCE_CLASS_POINTER))aim(event)
    return super.dispatchGenericMotionEvent(event)
  }

  override fun onNewIntent(intent: Intent) {
    setIntent(intent)
    super.onNewIntent(intent)
    if(compact != (intent.getBooleanExtra("floating-panel",false) && FloatingControl.running())) {
      VoiceLifecycle.stop?.invoke("window")
      recreate()
    }
  }

  override fun onConfigurationChanged(newConfig: android.content.res.Configuration) {
    super.onConfigurationChanged(newConfig)
    if (compact) sizePanel()
  }

  private fun sizePanel() {
    val dm = resources.displayMetrics
    val bounds = if (Build.VERSION.SDK_INT >= 30) windowManager.currentWindowMetrics.bounds else null
    val width = bounds?.width() ?: dm.widthPixels
    val height = bounds?.height() ?: dm.heightPixels
    val targetWidth = minOf((width * .94).toInt(), (620 * dm.density).toInt())
    val targetHeight = (height * (if (height < 480 * dm.density) .94 else .78)).toInt()
    window.setLayout(targetWidth.coerceAtLeast(1), targetHeight.coerceAtLeast(1))
    window.setGravity(android.view.Gravity.CENTER)
  }

  // Expansion is a foreground resize. Recreating the React root would stop
  // the microphone, interrupt the current answer and lose transient reviews.
  fun expandPanel(): Boolean {
    if (!compact || !FloatingControl.running() || isFinishing || isDestroyed || !hasWindowFocus()) return false
    val fill = android.view.WindowManager.LayoutParams.MATCH_PARENT
    window.setLayout(fill, fill)
    compact = false
    intent.removeExtra("floating-panel")
    intent.putExtra("resume-conversation", true)
    window.decorView.requestApplyInsets()
    return true
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    // Set the theme to AppTheme BEFORE onCreate to support
    // coloring the background, status bar, and navigation bar.
    // This is required for expo-splash-screen.
    compact = intent.getBooleanExtra("floating-panel",false) && FloatingControl.running()
    setTheme(if(compact) R.style.ArmanPanel else R.style.AppTheme)
    super.onCreate(null)
    if(compact){
      sizePanel()
      setFinishOnTouchOutside(false)
    }
    // Edge-to-edge Android windows can keep their full height while the IME overlays
    // the content. Apply only the overlap that adjustResize has not already removed.
    val content = findViewById<android.view.View>(android.R.id.content)
    val frame = android.graphics.Rect()
    val position = IntArray(2)
    content.viewTreeObserver.addOnGlobalLayoutListener {
      content.getWindowVisibleDisplayFrame(frame)
      content.getLocationOnScreen(position)
      val insets = androidx.core.view.ViewCompat.getRootWindowInsets(content)
      val ime = androidx.core.view.WindowInsetsCompat.Type.ime()
      var visibleBottom = frame.bottom
      if (Build.VERSION.SDK_INT >= 30 && insets?.isVisible(ime) == true) {
        visibleBottom = minOf(visibleBottom, windowManager.currentWindowMetrics.bounds.bottom - insets.getInsets(ime).bottom)
      }
      // A transient empty display frame during folding or window
      // migration isn't a keyboard covering the entire conversation.
      if (frame.isEmpty || content.height <= 0 || visibleBottom <= position[1]) {
        if (content.paddingBottom != 0) content.setPadding(0, 0, 0, 0)
        return@addOnGlobalLayoutListener
      }
      val overlap = (position[1] + content.height - visibleBottom).coerceIn(0, content.height)
      val padding = if (insets?.isVisible(ime) == true || overlap > 100 * resources.displayMetrics.density) overlap else 0
      if (content.paddingBottom != padding) content.setPadding(0, 0, 0, padding)
    }
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "main"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate {
    return ReactActivityDelegateWrapper(
          this,
          BuildConfig.IS_NEW_ARCHITECTURE_ENABLED,
          object : DefaultReactActivityDelegate(
              this,
              mainComponentName,
              fabricEnabled
          ){})
  }

  /**
    * Align the back button behavior with Android S
    * where moving root activities to background instead of finishing activities.
    * @see <a href="https://developer.android.com/reference/android/app/Activity#onBackPressed()">onBackPressed</a>
    */
  override fun invokeDefaultOnBackPressed() {
      if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.R) {
          if (!moveTaskToBack(false)) {
              // For non-root activities, use the default implementation to finish them.
              super.invokeDefaultOnBackPressed()
          }
          return
      }

      // Use the default back button implementation on Android S
      // because it's doing more than [Activity.moveTaskToBack] in fact.
      super.invokeDefaultOnBackPressed()
  }
}

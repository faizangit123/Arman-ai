package ai.arman.personal

/** No Android objects or stored message text in the outcome. Only the active
 * process owns consent. A new process can report uncertainty but cannot send. */
internal class OneReply(private val elapsed: () -> Long, private val wall: () -> Long) {
    data class Target(val app: String, val thread: String, val name: String)
    data class Review(val target: Target, val body: String, val key: String)
    data class Incoming(
        val target: Target, val posted: Long, val sent: Long,
        val direct: Boolean, val text: String, val priority: Boolean
    )
    enum class Outcome(val detail: String) {
        OFF("Automatic reply is off."),
        EXPIRED("The automatic reply expired."),
        REVIEW("Automatic reply stopped. Review the latest message in WhatsApp."),
        UNKNOWN("I couldn't confirm the reply. Check the chat. I won't retry."),
        SUBMITTED("Submitted the reply to WhatsApp through its notification. Delivery is unconfirmed.")
    }
    private var proposed: Review? = null
    private var armed: Review? = null
    private var started = 0L
    private var since = 0L
    private var outcome: Outcome? = null

    fun cancel() {
        proposed = null
        armed = null
        outcome = Outcome.OFF
    }

    fun expire() {
        val age = elapsed() - started
        if (age !in 0L until 60_000L) proposed = null
        if (armed != null && age !in 0L until 900_000L) {
            armed = null
            outcome = Outcome.EXPIRED
        }
    }

    fun status(previous: Outcome?, privateScreen: Boolean): String {
        expire()
        val rule = armed ?: return (outcome ?: previous ?: Outcome.OFF).detail
        if (privateScreen) return "Unlock your phone to review the automatic reply."
        val remaining = ((900_000L - (elapsed() - started) + 59_999L) / 60_000L).coerceIn(1,15)
        return "One reply is on for ${rule.target.name} for up to $remaining more minutes."
    }

    fun requireAvailable() {
        expire()
        check(armed == null) { "Stop the current automatic reply first." }
    }

    fun review(rule: Review) {
        requireAvailable()
        require(rule.body.isNotBlank() && rule.body.length <= 500)
        require(rule.target.thread.isNotBlank() && rule.target.name.isNotBlank())
        proposed = rule
        started = elapsed()
    }

    fun enable(recheck: (Review) -> Boolean): Review {
        requireAvailable()
        val rule = checkNotNull(proposed) { "Ask for a new automatic reply first." }
        proposed = null
        check(recheck(rule) && elapsed() - started in 0L until 60_000L) {
            "That conversation changed or the review expired. Review again."
        }
        armed = rule
        started = elapsed()
        since = wall()
        return rule
    }

    fun isArmed() = armed != null

    // Run inside MailPreview's listener lock. Consume before crossing the
    // notification boundary, including on a lost acknowledgement or exception.
    fun receive(event: Incoming, safe: (Review) -> Boolean, persist: (Outcome) -> Boolean,
                submit: (Review) -> Unit): Outcome? {
        expire()
        val rule = armed ?: return null
        if (event.target.app != rule.target.app || event.target.thread != rule.target.thread ||
            event.posted <= since || event.sent <= since) return null
        armed = null
        val risk = event.target != rule.target || !event.direct || event.text.isBlank() ||
            event.priority || event.sent > wall() + 60_000L || sensitive.containsMatchIn(event.text)
        outcome = Outcome.REVIEW
        if (risk || !runCatching { safe(rule) }.getOrDefault(false)) return outcome
        if (!runCatching { persist(Outcome.UNKNOWN) }.getOrDefault(false)) return outcome
        outcome = Outcome.UNKNOWN
        if (elapsed() - started !in 0L until 900_000L ||
            !runCatching { safe(rule) }.getOrDefault(false)) {
            outcome = Outcome.REVIEW
        } else if (runCatching { submit(rule) }.isSuccess) {
            outcome = Outcome.SUBMITTED
        }
        runCatching { persist(checkNotNull(outcome)) }
        return outcome
    }

    private val sensitive = Regex(
        """\b(?:urgent|emergency|help|asap|otp|passcode|password|pin|verification code|bank|pay|payment|money|transfer|refund|loan|stop|cancel|jaldi|madad|paise)\b|जरूरी|ज़रूरी|तुरंत|मदद|पैसे|भुगतान|पासवर्ड|ओटीपी|[?？]""",
        RegexOption.IGNORE_CASE
    )
}

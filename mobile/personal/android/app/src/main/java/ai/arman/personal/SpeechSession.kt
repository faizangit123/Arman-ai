package ai.arman.personal

import java.util.concurrent.atomic.AtomicLong

/** Stop may arrive on the bridge before an older main-thread play
 * request even starts. A resumed Activity must not revive that request. */
internal class SpeechSession {
    private val generation = AtomicLong()
    fun ticket() = generation.get()
    fun cancel() { generation.incrementAndGet() }
    fun current(ticket: Long) = ticket == generation.get()

    // Main-thread only. A late timeout must not take the callback of a
    // new preflight, even if both were started by the same React turn.
    class Probe(val ticket:Long, val complete:(Boolean)->Unit)
    private var waiting:Probe?=null
    fun probing()=waiting!=null
    fun begin(probe:Probe):Boolean {
        if(waiting!=null || !current(probe.ticket))return false
        waiting=probe
        return true
    }
    fun settle(available:Boolean, expected:Probe?=null):Boolean {
        val pending=waiting?:return false
        if(expected!=null && expected!==pending)return false
        waiting=null
        pending.complete(available && current(pending.ticket))
        return true
    }
    fun retire():Boolean {
        val pending=waiting?:return false
        return !current(pending.ticket) && settle(false,pending)
    }

    // Native engines report UTF-16 offsets. Never publish a torn
    // surrogate, repeated position or an out-of-range word boundary.
    fun advances(ticket: Long, text: String, previous: Int, start: Int, end: Int): Boolean {
        if (!current(ticket) || start < 0 || start >= end || end <= previous || end > text.length) return false
        fun split(at: Int) = at in 1 until text.length &&
            text[at-1].isHighSurrogate() && text[at].isLowSurrogate()
        return !split(start) && !split(end)
    }
}

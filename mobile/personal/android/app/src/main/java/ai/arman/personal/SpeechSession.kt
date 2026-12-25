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

    // A removed sink may already have reconnected when the main
    // thread processes the event. Don't treat that as continuous audio.
    fun outputLost(prior:Pair<Int,Int>, current:Pair<Int,Int>?, removed:Set<Pair<Int,Int>>):Boolean =
        prior!=current || prior in removed

    // Old releases expose attached devices but cannot identify the
    // chosen assistant route. A topology change invalidates playback
    // without treating the inventory as evidence of actual delivery.
    fun uncertainRouteChanged(before:Set<Pair<Int,Int>>?, after:Set<Pair<Int,Int>>?,
                              removed:Set<Pair<Int,Int>>):Boolean =
        before!=after || removed.any { before==null || it in before }

    // Native engines report UTF-16 offsets. Never publish a torn
    // surrogate, repeated position or an out-of-range word boundary.
    fun advances(ticket: Long, text: String, previous: Int, start: Int, end: Int,
                 lastFrame: Int = 0, frame: Int = 0): Boolean {
        if (!current(ticket) || start < 0 || start < previous || start >= end || end > text.length) return false
        // Some engines use zero for every range. Treat that as an
        // unavailable clock, never as evidence of a new audio frame.
        if (frame < 0 || lastFrame < 0 || previous < 0 || frame > 0 && lastFrame > frame) return false
        return boundary(text,start) && boundary(text,end)
    }

    // Preserve source offsets. A decoder boundary is unusable inside
    // a Hindi syllable or a joined emoji. Wait for a later native range
    // instead of estimating that a character was spoken.
    private fun boundary(text:String, at:Int):Boolean {
        if (at == 0 || at == text.length) return true
        if (text[at-1].isHighSurrogate() && text[at].isLowSurrogate()) return false
        val left = Character.codePointBefore(text,at)
        val right = Character.codePointAt(text,at)
        if (left == 0x200D || right == 0x200D || right == 0x200C ||
            left == 0x094D && Character.isLetter(right) || right in 0x1F3FB..0x1F3FF) return false
        // Country flags are pairs of regional indicators. A range
        // ending on a single indicator can announce the wrong place.
        // Count only the uninterrupted run to the left of this offset.
        if (left in 0x1F1E6..0x1F1FF && right in 0x1F1E6..0x1F1FF) {
            var cursor = at
            var count = 0
            while (cursor > 0) {
                val prior = Character.codePointBefore(text, cursor)
                if (prior !in 0x1F1E6..0x1F1FF) break
                cursor -= Character.charCount(prior)
                count++
            }
            if (count % 2 != 0) return false
        }
        // Unicode tag characters also continue an emoji sequence.
        if (right in 0xE0020..0xE007F || left == 13 && right == 10) return false
        return when (Character.getType(right)) {
            Character.NON_SPACING_MARK.toInt(), Character.COMBINING_SPACING_MARK.toInt(),
            Character.ENCLOSING_MARK.toInt() -> false
            else -> true
        }
    }
}

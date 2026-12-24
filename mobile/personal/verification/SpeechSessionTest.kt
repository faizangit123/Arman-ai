package ai.arman.personal

fun main() {
    val session = SpeechSession()
    val stale = session.ticket()
    val text = "A😊 हिंदी"
    check(session.advances(stale,text,0,0,1))
    check(!session.advances(stale,text,1,1,2))
    check(!session.advances(stale,text,1,2,3))
    check(session.advances(stale,text,1,1,3))
    check(!session.advances(stale,text,3,0,1))
    check(!session.advances(stale,text,3,4,text.length+1))
    Thread { session.cancel() }.apply { start(); join() }
    val next = session.ticket()
    check(!session.current(stale))
    check(!session.advances(stale,text,3,4,text.length))
    check(session.advances(next,text,3,4,text.length))
    session.cancel()
    check(!session.current(next))
    println("Speech cancellation, stale ranges and UTF-16 boundary checks passed.")
}

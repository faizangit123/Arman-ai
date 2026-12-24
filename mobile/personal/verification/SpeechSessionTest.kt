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
    val results=mutableListOf<Boolean>()
    val first=SpeechSession.Probe(session.ticket()){results.add(it)}
    check(session.begin(first))
    Thread { session.cancel() }.apply { start(); join() }
    check(session.retire())
    check(!session.begin(first))
    val second=SpeechSession.Probe(session.ticket()){results.add(it)}
    check(session.begin(second))
    check(!session.retire())
    check(!session.settle(false,first))
    check(session.probing())
    check(session.settle(true,second))
    val third=SpeechSession.Probe(session.ticket()){results.add(it)}
    check(session.begin(third))
    check(!session.settle(false,second))
    session.cancel()
    check(session.settle(true))
    check(!session.settle(true,third))
    check(!session.probing() && results==listOf(false,true,false))
    println("Speech cancellation, preflight ownership, stale ranges and UTF-16 boundary checks passed.")
}

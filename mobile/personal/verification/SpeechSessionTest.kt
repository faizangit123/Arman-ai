package ai.arman.personal

fun main() {
    val session = SpeechSession()
    val headphones=8 to 63
    val speaker=2 to 15
    check(session.outputLost(headphones,speaker,emptySet()))
    check(session.outputLost(headphones,null,emptySet()))
    check(session.outputLost(headphones,headphones,setOf(headphones)))
    check(!session.outputLost(headphones,headphones,setOf(speaker)))
    val inventory=setOf(speaker,headphones)
    check(!session.uncertainRouteChanged(inventory,inventory,emptySet()))
    check(session.uncertainRouteChanged(inventory,inventory,setOf(headphones)))
    check(session.uncertainRouteChanged(inventory,setOf(speaker),emptySet()))
    check(session.uncertainRouteChanged(setOf(speaker),inventory,emptySet()))
    check(session.uncertainRouteChanged(inventory,null,emptySet()))
    check(!session.uncertainRouteChanged(null,null,emptySet()))
    val stale = session.ticket()
    val text = "A😊 हिंदी"
    check(session.advances(stale,text,0,0,1))
    check(!session.advances(stale,text,1,1,2))
    check(!session.advances(stale,text,1,2,3))
    check(session.advances(stale,text,1,1,3))
    check(!session.advances(stale,text,3,0,1))
    check(!session.advances(stale,text,3,1,text.length))
    check(!session.advances(stale,text,3,4,text.length,820,770))
    check(session.advances(stale,text,3,4,text.length,820,0))
    check(!session.advances(stale,text,3,4,text.length,820,-1))
    check(!session.advances(stale,text,-1,0,1))
    val flags="🇮🇳🇬🇧"
    check(!session.advances(stale,flags,0,0,2))
    check(session.advances(stale,flags,0,0,4))
    check(!session.advances(stale,flags,4,4,6))
    check(session.advances(stale,flags,4,4,8))
    check(!session.advances(stale,"a\r\nb",0,0,2))
    check(!session.advances(stale,"🏴\uDB40\uDC67\uDB40\uDC7F",0,0,2))
    check(!session.advances(stale,text,3,4,5))
    for (unit in listOf("कृ","क्ष","क्‍ष","é","👨‍🏫","👍🏽")) {
        val phrase = "A " + unit + " B"
        for (i in 3 until unit.length+2) {
            check(!session.advances(stale,phrase,1,2,i))
            check(!session.advances(stale,phrase,1,i,unit.length+2))
        }
        check(session.advances(stale,phrase,1,2,unit.length+2))
    }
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
